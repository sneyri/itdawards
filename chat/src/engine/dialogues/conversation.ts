import type { Character } from '../character.ts';
import type { DialogueLine } from '../models/dialogue.ts';
import type { GameConfig } from '../models/game-config.ts';
import type { HistoryMessage } from '../models/message.ts';
import type { ScenarioRules } from '../models/scenario.ts';
import { getUnavailableReason } from './conditions.ts';
import { applyEffects } from './effects.ts';
import { note, pairKey, roll } from '../state/game-state.ts';
import type { Conversation, GameState } from '../state/game-state.ts';

export class DialogueManager {
    private readonly config: GameConfig;
    private readonly state: GameState;
    private readonly characters: Record<string, Character>;
    private readonly scenario: ScenarioRules;

    constructor(
        config: GameConfig,
        state: GameState,
        characters: Record<string, Character>,
        scenario: ScenarioRules,
    ) {
        this.config = config;
        this.state = state;
        this.characters = characters;
        this.scenario = scenario;
    }

    getConversation(firstId: string, secondId: string) {
        return this.state.pairs[pairKey(firstId, secondId)];
    }

    getDialogue(dialogueId: string) {
        return this.config.nodes[dialogueId] ?? this.state.generated[dialogueId];
    }

    checkConditions(dialogue: DialogueLine, previousDialogue?: DialogueLine) {
        return getUnavailableReason(this.config, this.state, dialogue, this.scenario, previousDialogue);
    }

    getBlockedReason(dialogueId: string) {
        const dialogue = this.getDialogue(dialogueId);
        if (!dialogue) {
            return 'Нет узла';
        }

        const blockedReason = this.checkDialogue(dialogueId, dialogue);
        if (blockedReason) {
            return blockedReason;
        }

        // Здесь проверяем ближайший ответ, чтобы не предложить ветку, из которой сразу некуда идти.
        if (
            dialogue.next.length &&
            !dialogue.next.some((replyId) => {
                const reply = this.getDialogue(replyId);
                return reply && !this.checkDialogue(replyId, reply, dialogue);
            })
        ) {
            return 'Нет доступного продолжения';
        }

        return '';
    }

    getAvailableReplies(replyIds: string[]) {
        return replyIds.filter((replyId) => !this.getBlockedReason(replyId));
    }

    sendMessage(dialogueId: string, visitedReplies: string[] = []) {
        if (this.getBlockedReason(dialogueId)) {
            return false;
        }

        const dialogue = this.getDialogue(dialogueId);
        const sender = this.characters[dialogue.from];
        const recipient = this.characters[dialogue.to];
        const conversationKey = pairKey(sender.id, recipient.id);
        const suspended = this.keepInterruptedTopic(conversationKey, dialogueId);

        applyEffects(this.config, this.state, dialogue, sender, recipient);
        this.scenario.applyMessage?.(this.state, dialogue);
        if (!dialogue.repeat) {
            this.state.used[dialogueId] = true;
        }

        const messageId = ++this.state.seq;
        this.recordMessage(conversationKey, dialogue, messageId);
        this.receiveMessage(conversationKey, dialogue, dialogueId, messageId, suspended, visitedReplies);
        const nextAvailableTick = this.state.tick + 12;
        sender.delayUntil(nextAvailableTick);
        recipient.delayUntil(nextAvailableTick);
        return true;
    }

    sendSocialMessage(kind: string, firstMessage: DialogueLine, replies: DialogueLine[]) {
        const dialogueId = '@' + (this.state.seq + 1);
        const replyIds: string[] = [];
        for (const [index, reply] of replies.entries()) {
            const replyId = dialogueId + '/' + index;
            this.state.generated[replyId] = reply;
            replyIds.push(replyId);
        }

        this.state.generated[dialogueId] = { ...firstMessage, next: replyIds };
        if (!this.sendMessage(dialogueId)) {
            delete this.state.generated[dialogueId];
            for (const replyId of replyIds) {
                delete this.state.generated[replyId];
            }
            return false;
        }

        this.characters[firstMessage.from].remember(firstMessage.to, kind, this.state.tick);
        return true;
    }

    advanceConversations() {
        for (const conversation of Object.values(this.state.pairs)) {
            if (conversation.phase === 'idle' || this.state.tick < conversation.due) {
                continue;
            }

            if (conversation.phase === 'read' && this.getAvailableReplies(conversation.next).length) {
                conversation.phase = 'type';
                conversation.due = this.state.tick + 1;
                continue;
            }

            conversation.phase = 'idle';
            const replyId = this.chooseNpcReply(conversation);
            if (replyId) {
                this.sendMessage(replyId, conversation.trail);
            } else {
                conversation.next = [];
                this.resumeTopic(conversation);
            }
        }
    }

    ignore(peerId: string) {
        const playerId = this.config.player;
        const conversation = this.getConversation(playerId, peerId);
        if (conversation?.to !== playerId || !conversation.next.length) {
            return;
        }

        conversation.next = [];
        conversation.revision = ++this.state.seq;
        this.characters[peerId].remember(playerId, 'пропуск', this.state.tick);
        this.resumeTopic(conversation);
    }

    removeFinishedReplies() {
        const pendingReplies = new Set<string>();
        for (const conversation of Object.values(this.state.pairs)) {
            for (const replyId of conversation.next) {
                pendingReplies.add(replyId);
            }
            for (const topic of conversation.suspended ?? []) {
                for (const replyId of topic.next) {
                    pendingReplies.add(replyId);
                }
            }
        }

        for (const dialogueId of Object.keys(this.state.generated)) {
            if (!pendingReplies.has(dialogueId)) {
                delete this.state.generated[dialogueId];
                delete this.state.used[dialogueId];
            }
        }
    }

    private checkDialogue(dialogueId: string, dialogue: DialogueLine, previous?: DialogueLine) {
        if (!dialogue.repeat && this.state.used[dialogueId]) {
            return 'Уже сказано';
        }
        return this.checkConditions(dialogue, previous);
    }

    private keepInterruptedTopic(conversationKey: string, dialogueId: string) {
        const previous = this.state.pairs[conversationKey];
        const suspended = previous?.suspended ?? [];
        const isPlayerTurn = previous?.to === this.config.player && previous.phase === 'idle';
        const changesTopic = isPlayerTurn && !previous.next.includes(dialogueId);
        if (changesTopic && this.getAvailableReplies(previous.next).length) {
            suspended.push({ next: [...previous.next], theme: previous.theme });
        }
        return suspended;
    }

    private recordMessage(conversationKey: string, dialogue: DialogueLine, messageId: number) {
        const message: HistoryMessage = {
            type: 'message',
            time: this.state.start + this.state.tick * 1000,
            messageId,
            sender: dialogue.from,
            target: dialogue.to,
            text: dialogue.text,
        };
        const contactId = dialogue.effects.contact;
        if (contactId) {
            message.contact = { id: contactId, name: this.config.people[contactId].name };
        }

        const history = (this.state.logs[conversationKey] ??= []);
        history.push(message);
    }

    private receiveMessage(
        conversationKey: string,
        dialogue: DialogueLine,
        dialogueId: string,
        messageId: number,
        suspended: NonNullable<Conversation['suspended']>,
        visitedReplies: string[],
    ) {
        const playerReceives = dialogue.to === this.config.player;
        const involvesPlayer = playerReceives || dialogue.from === this.config.player;
        const conversation: Conversation = {
            from: dialogue.from,
            to: dialogue.to,
            theme: dialogue.theme,
            next: [...dialogue.next],
            revision: messageId,
            suspended,
            trail: involvesPlayer ? [] : [...visitedReplies, dialogueId],
            phase: playerReceives ? 'idle' : 'read',
            due: this.state.tick + 1,
        };

        this.state.pairs[conversationKey] = conversation;
        if (playerReceives && !this.getAvailableReplies(conversation.next).length) {
            this.resumeTopic(conversation);
        }
    }

    private resumeTopic(conversation: Conversation) {
        while (conversation.suspended?.length) {
            const previous = conversation.suspended.pop()!;
            const replies = this.getAvailableReplies(previous.next);
            if (!replies.length) {
                continue;
            }

            conversation.next = replies;
            conversation.theme = previous.theme;
            conversation.from = this.getDialogue(replies[0]).to;
            conversation.to = this.config.player;
            conversation.phase = 'idle';
            conversation.revision = ++this.state.seq;
            return;
        }
    }

    private chooseNpcReply(conversation: Conversation) {
        const available = this.getAvailableReplies(conversation.next);
        let bestReplyId: string | undefined;
        let bestScore = -Infinity;
        for (const replyId of available) {
            if (conversation.trail?.includes(replyId)) {
                continue;
            }

            const score = this.scoreNpcReply(conversation, this.getDialogue(replyId));
            if (score > bestScore) {
                bestScore = score;
                bestReplyId = replyId;
            }
        }

        if (!bestReplyId && conversation.next.some((replyId) => conversation.trail?.includes(replyId))) {
            note(this.state, 'Завершён цикл реплик: ' + conversation.from + ' ↔ ' + conversation.to);
        }
        return bestReplyId;
    }

    private scoreNpcReply(conversation: Conversation, reply: DialogueLine) {
        const character = this.state.actors[conversation.to];
        const relations = character.relations[conversation.from];
        const trustScore = ((reply.effects.trust ?? 0) * relations.trust) / 100;
        const affinityScore = ((reply.effects.affinity ?? 0) * character.mood) / 100;
        let supportScore = 0;
        if (reply.effects.memory === 'поддержка') {
            const patience = this.config.people[conversation.to].traits.patience;
            supportScore = (patience + relations.affinity + character.energy - 120) / 10;
        }

        return (reply.priority ?? 0) + trustScore + affinityScore + supportScore + roll(this.state);
    }
}
