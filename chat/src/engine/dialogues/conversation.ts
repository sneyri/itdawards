import type { Character } from '../character.ts';
import type { DialogueLine } from '../models/dialogue.ts';
import type { GameConfig } from '../models/game-config.ts';
import type { HistoryMessage } from '../models/message.ts';
import type { ScenarioRules } from '../models/scenario.ts';
import { isSharedNpcLine } from './compile.ts';
import { acceptsIntent, behaviorScore, canDiscuss, canUseIntent } from './social-policy.ts';
import { getUnavailableReason } from './conditions.ts';
import { parseMessage } from './message-format.ts';
import type { MessagePart } from './message-format.ts';
import { applyEffects } from './effects.ts';
import { contextFor, note, pairKey, roll } from '../state/game-state.ts';
import type { Conversation, GameState } from '../state/game-state.ts';
export class DialogueManager {
    private readonly config: GameConfig;
    private readonly state: GameState;
    private readonly characters: Record<string, Character>;
    private readonly scenario: ScenarioRules;
    private readonly rootsBySender = new Map<string, [string, DialogueLine][]>();
    private readonly pairNodes = new Map<string, Record<string, DialogueLine>>();
    constructor(
        config: GameConfig,
        state: GameState,
        characters: Record<string, Character>,
        scenario: ScenarioRules,
    ) {
        this.config = config;
        for (const id in config.nodes) {
            const dialogue = config.nodes[id];
            if (!dialogue.root) continue;
            let roots = this.rootsBySender.get(dialogue.from);
            if (!roots) {
                roots = [];
                this.rootsBySender.set(dialogue.from, roots);
            }
            roots.push([id, dialogue]);
        }
        this.state = state;
        this.characters = characters;
        this.scenario = scenario;
        // Старые сохранения уже отмечали входной узел, даже если диалог ещё шёл.
        if (!state.visited) {
            state.visited = {};
            for (const [id, dialogue] of Object.entries(config.nodes)) {
                if (state.used[id]) {
                    (state.visited[pairKey(dialogue.from, dialogue.to)] ??= {})[id] = true;
                }
            }
        }
        if (!state.dialogues) {
            state.dialogues = {};
            for (const [id, dialogue] of Object.entries(config.nodes)) {
                if (dialogue.root && state.used[id]) {
                    const key = pairKey(dialogue.from, dialogue.to);
                    (state.dialogues[key] ??= {})[dialogue.dialogueGroup ?? id] = 'complete';
                }
            }
        }
    }
    getRoots(senderId: string, peers?: readonly string[]): readonly [string, DialogueLine][] {
        const roots = this.rootsBySender.get(senderId) ?? [];
        if (!peers || !this.scenario.buildPairDialogues) return roots;
        return roots.concat(peers.flatMap((peer) =>
            Object.entries(this.getPairNodes(senderId, peer) ?? {}).filter(([, line]) => line.root),
        ));
    }
    private getPairNodes(from: string, to: string) {
        if (!this.scenario.buildPairDialogues || from === to ||
            !Object.hasOwn(this.config.people, from) || !Object.hasOwn(this.config.people, to)) {
            return undefined;
        }
        const key = from + '/' + to;
        let nodes = this.pairNodes.get(key);
        if (!nodes) {
            nodes = this.scenario.buildPairDialogues(from, to);
            this.pairNodes.set(key, nodes);
        }
        return nodes;
    }
    private getAuthoredNode(id: string) {
        if (Object.hasOwn(this.config.nodes, id)) return this.config.nodes[id];
        if (!id.startsWith('incoming/common/')) return undefined;
        const [, , from, to] = id.split('/');
        return this.getPairNodes(from, to)?.[id];
    }
    getConversation(firstId: string, secondId: string) {
        return this.state.pairs[pairKey(firstId, secondId)];
    }
    isStoryActive(conversation: Conversation) {
        const involvesPlayer =
            conversation.from === this.config.player || conversation.to === this.config.player;
        if (!involvesPlayer || !conversation.next.length) {
            return false;
        }
        // В старых сохранениях тип ветки определяем по ожидаемым репликам.
        return this.isAuthoredActive(conversation);
    }

    isAuthoredActive(conversation: Conversation) {
        return !!conversation.next.length && (
            !!conversation.rootId || conversation.next.some((id) => this.getAuthoredNode(id))
        );
    }

    getDialogue(dialogueId: string) {
        return this.getAuthoredNode(dialogueId) ?? this.state.generated[dialogueId];
    }
    checkConditions(dialogue: DialogueLine, previousDialogue?: DialogueLine, previousId?: string) {
        return getUnavailableReason(
            this.config,
            this.state,
            dialogue,
            this.scenario,
            previousDialogue,
            previousId,
        );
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
        const key = pairKey(dialogue.from, dialogue.to);
        const current = this.state.pairs[key];
        if (!canUseIntent(this.state, dialogue, this.config.player, !!current?.next.includes(dialogueId))) {
            return 'Намерение не подходит к состоянию разговора';
        }
        if (dialogue.root && dialogueId !== this.config.opening &&
            !current?.next.includes(dialogueId) &&
            !this.state.actors[dialogue.from].contacts.includes(dialogue.to)) {
            return 'Отправитель не знает контакта';
        }
        if (current && this.isTurnLocked(current) && !current.next.includes(dialogueId)) {
            return 'У пары уже идёт диалог';
        }
        if (dialogue.root && this.state.dialogues?.[key]?.[dialogue.dialogueGroup ?? dialogueId]) {
            return 'Диалог уже начат или пройден';
        }
        if (dialogue.root && isSharedNpcLine(dialogueId)) {
            if ((this.state.socialPause?.[key] ?? 0) > this.state.tick) {
                return 'Разговор завершён, нужна пауза';
            }
        }
        if (dialogue.root && dialogue.socialIntent && isSharedNpcLine(dialogueId)) {
            if (!(dialogue.intent === 'greet' && contextFor(this.state, key).phase === 'closed') &&
                this.state.actors[dialogue.from].memory.some(
                (entry) => entry.peer === dialogue.to && entry.kind === dialogue.socialIntent,
            )) {
                return 'Этот разговор уже был';
            }
            const hasStoryEntry = this.getRoots(this.config.player).some(([id, entry]) =>
                entry.root && !isSharedNpcLine(id) && entry.socialIntent === dialogue.socialIntent &&
                entry.from === this.config.player && pairKey(entry.from, entry.to) === key &&
                !this.getBlockedReason(id),
            );
            if (hasStoryEntry) {
                return 'Для этого намерения доступна сюжетная реплика';
            }
        }
        // Здесь проверяем ближайший ответ, чтобы не предложить ветку, из которой сразу некуда идти.
        if (
            dialogue.next.length &&
            !dialogue.next.some((replyId) => {
                const reply = this.getDialogue(replyId);
                return reply && (!dialogue.intent || (reply.intent && acceptsIntent(dialogue.intent, reply.intent))) &&
                    canDiscuss(this.state, reply, true) &&
                    !this.checkDialogue(replyId, reply, dialogue, dialogueId);
            })
        ) {
            return 'Нет доступного продолжения';
        }
        return '';
    }
    getAvailableReplies(replyIds: string[]) {
        return replyIds.filter((replyId) => !this.getBlockedReason(replyId));
    }
    isTurnLocked(conversation: Conversation) {
        return this.isAuthoredActive(conversation) ||
            contextFor(this.state, pairKey(conversation.from, conversation.to)).phase === 'awaiting';
    }
    sendMessage(dialogueId: string, visitedReplies: string[] = [], prepare = false) {
        if (this.getBlockedReason(dialogueId)) {
            return false;
        }
        const dialogue = this.getDialogue(dialogueId);
        const current = this.getConversation(dialogue.from, dialogue.to);
        if (this.getAuthoredNode(dialogueId) &&
            !dialogue.root && dialogueId !== this.config.opening &&
            !current?.next.includes(dialogueId)) {
            return false;
        }
        if (
            current &&
            (current.phase !== 'idle' ||
                (this.isStoryActive(current) && !current.next.includes(dialogueId)))
        ) {
            return false;
        }
        const sender = this.characters[dialogue.from];
        const recipient = this.characters[dialogue.to];
        const conversationKey = pairKey(sender.id, recipient.id);
        const suspended = this.keepInterruptedTopic(conversationKey, dialogueId);
        if (!dialogue.repeat) {
            this.state.used[dialogueId] = true;
        }
        const parts = parseMessage(dialogue.text);
        if (
            (!parts.length || parts.at(-1)?.type === 'wait') &&
            Object.keys(dialogue.effects).length
        ) {
            parts.push({
                type: 'message',
                text: '',
            });
        }
        const rootId = this.getAuthoredNode(dialogueId) && dialogue.root &&
            !dialogue.repeat
            ? dialogue.dialogueGroup ?? dialogueId
            : current?.next.includes(dialogueId) ? current.rootId : undefined;
        if (rootId) {
            ((this.state.dialogues ??= {})[conversationKey] ??= {})[rootId] = 'active';
        }
        this.receiveMessage(
            conversationKey,
            dialogue,
            dialogueId,
            ++this.state.seq,
            suspended,
            visitedReplies,
            rootId,
        );
        const conversation = this.state.pairs[conversationKey];
        const previousDiscussion = current?.next.includes(dialogueId) ? current.discussion : undefined;
        const discussion = dialogue.discussion ?? previousDiscussion;
        if (discussion) {
            conversation.discussion = discussion;
        }
        const queuedParts = parts.flatMap<MessagePart>((part, index) => {
            if (part.type === 'wait') {
                return [part];
            }
            const contact = part.effects?.contact ??
                (index === parts.length - 1 ? dialogue.effects.contact : undefined);
            if (!contact || contact === dialogue.to || !sender.state.contacts.includes(contact) ||
                recipient.state.contacts.includes(contact)) {
                return [part];
            }
            // Пауза на выбор карточки добавляется до набора подписи к ней.
            const seconds = 2 + (conversation.revision + index) % 3;
            return [{ type: 'wait', seconds }, part];
        });
        conversation.pending = {
            dialogue,
            id: dialogueId,
            parts: queuedParts,
            ...(previousDiscussion?.question ? { answersQuestion: true } : {}),
        };
        if (prepare && queuedParts[0]?.type === 'message' && queuedParts[0].text) {
            conversation.phase = 'online';
            conversation.due = this.state.tick + 1;
        } else {
            this.deliverParts(conversationKey, conversation);
        }
        if (dialogue.socialIntent) {
            sender.remember(dialogue.to, dialogue.socialIntent, this.state.tick);
            recipient.remember(dialogue.from, dialogue.socialIntent, this.state.tick);
        }
        const nextAvailableTick = this.state.tick + 12;
        sender.delayUntil(nextAvailableTick);
        recipient.delayUntil(nextAvailableTick);
        return true;
    }
    private deliverParts(key: string, conversation: Conversation) {
        const pending = conversation.pending!;
        const { dialogue } = pending;
        const sender = this.characters[dialogue.from];
        const recipient = this.characters[dialogue.to];

        if (dialogue.effects.fact && this.checkConditions({
            ...dialogue,
            when: {},
            effects: { fact: dialogue.effects.fact },
        })) {
            pending.parts.length = 0;
            conversation.next = [];
        }
        let sentText = false;
        while (pending.parts.length) {
            const nextPart = pending.parts[0];
            if (sentText && nextPart.type === 'message' && nextPart.text) {
                if (dialogue.from === this.config.player) {
                    this.startTyping(conversation, this.typingTicks(nextPart.text));
                } else {
                    conversation.phase = 'wait';
                    conversation.due = this.state.tick + 1;
                }
                return;
            }
            const part = pending.parts.shift()!;
            if (part.type === 'wait') {
                if (part.seconds > 0) {
                    conversation.phase = 'wait';
                    conversation.due = this.state.tick + Math.ceil(part.seconds);
                    return;
                }
                continue;
            }
            const last = pending.parts.length === 0;
            const effects = {
                ...(last ? dialogue.effects : {}),
                ...part.effects,
            };
            const message = {
                ...dialogue,
                text: part.text,
                effects,
                when: {},
            };
            // Повторная выдача не должна прерывать авторский ответ.
            if (
                effects.contact &&
                this.checkConditions({
                    ...message,
                    effects: {
                        contact: effects.contact,
                    },
                })
            ) {
                delete effects.contact;
            }
            if (
                effects.toy &&
                this.scenario.checkMessage?.(this.state, {
                    ...message,
                    effects: {
                        toy: effects.toy,
                    },
                })
            ) {
                delete effects.toy;
            }
            applyEffects(this.config, this.state, message, sender, recipient);
            this.scenario.applyMessage?.(this.state, message);
            if (effects.unblock) {
                const target = effects.unblock === true ? dialogue.to : effects.unblock;
                delete (this.state.blocked ?? {})[pairKey(dialogue.from, target)];
            }
            if (part.text || effects.contact || effects.toy) {
                this.observeDialogue(key, conversation, !!part.text);
                recipient.addContact(sender.id);
                this.recordMessage(key, message, ++this.state.seq);
                contextFor(this.state, key).lastMessage = this.state.tick;
            }
            sentText ||= !!part.text;
            if (part.effects?.ignore) {
                note(this.state, dialogue.from + ' оставил без ответа ' + dialogue.to);
            }
            if (effects.block) {
                const target = effects.block === true ? dialogue.to : effects.block;
                const blockedKey = pairKey(dialogue.from, target);
                (this.state.blocked ??= {})[blockedKey] = true;
                const blockedConversation = this.state.pairs[blockedKey];
                if (blockedConversation) {
                    blockedConversation.next = [];
                    blockedConversation.suspended = [];
                    if (blockedKey !== key) {
                        delete blockedConversation.pending;
                        blockedConversation.phase = 'idle';
                        blockedConversation.revision = ++this.state.seq;
                        this.finishDialogue(blockedKey, blockedConversation);
                    }
                }
                if (blockedKey === key) {
                    break;
                }
            }
        }
        this.observeDialogue(key, conversation);
        delete conversation.pending;
        const context = contextFor(this.state, key);
        if (dialogue.intent && !this.state.blocked?.[key]) {
            const intent = dialogue.intent;
            context.expected = [...new Set(conversation.next.flatMap((id) => {
                const reply = this.getDialogue(id)?.intent;
                return reply && acceptsIntent(intent, reply) ? [reply] : [];
            }))];
            context.phase = context.expected.length ? 'awaiting' : 'open';
        }
        if (dialogue.endsConversation) {
            conversation.next = [];
            (this.state.socialPause ??= {})[key] = this.state.tick + 180;
            context.phase = 'closed';
            context.endedBy = 'farewell';
            context.expected = [];
        }
        if (this.state.blocked?.[key]) {
            context.phase = 'closed';
            context.endedBy = 'blocked';
            context.expected = [];
        }
        if (conversation.rootId && !conversation.next.length) {
            this.finishDialogue(key, conversation);
        }
        conversation.phase = dialogue.to === this.config.player ? 'idle' : 'read';
        conversation.due = this.state.tick + 1;
        conversation.revision = ++this.state.seq;
        if (
            conversation.phase === 'idle' &&
            !this.isStoryActive(conversation) &&
            !this.getAvailableReplies(conversation.next).length
        ) {
            this.resumeTopic(conversation);
        }
    }

    sendSocialMessage(kind: string, firstMessage: DialogueLine, replies: DialogueLine[]) {
        const key = pairKey(firstMessage.from, firstMessage.to);
        const current = this.state.pairs[key];
        if (!canUseIntent(this.state, firstMessage, this.config.player, false) ||
            !this.state.actors[firstMessage.from].contacts.includes(firstMessage.to) ||
            (current && (current.phase !== 'idle' || this.isTurnLocked(current))) ||
            (this.state.socialPause?.[key] ?? 0) > this.state.tick) {
            return false;
        }
        const dialogueId = '@' + (this.state.seq + 1);
        const replyIds: string[] = [];
        for (const [
            index,
            reply
        ] of replies.entries()) {
            const replyId = dialogueId + '/' + index;
            this.state.generated[replyId] = reply;
            replyIds.push(replyId);
        }
        this.state.generated[dialogueId] = {
            ...firstMessage,
            next: replyIds,
        };
        if (!this.sendMessage(dialogueId, [], firstMessage.from !== this.config.player)) {
            delete this.state.generated[dialogueId];
            for (const replyId of replyIds) {
                delete this.state.generated[replyId];
            }
            return false;
        }
        this.characters[firstMessage.from].remember(firstMessage.to, kind, this.state.tick);
        this.characters[firstMessage.to].remember(firstMessage.from, kind, this.state.tick);
        return true;
    }
    advanceConversations() {
        for (const [
            key,
            conversation
        ] of Object.entries(this.state.pairs)) {
            if (conversation.phase === 'idle') {
                if (this.isTurnLocked(conversation) &&
                    !this.getAvailableReplies(conversation.next).length) {
                    conversation.next = [];
                    conversation.revision = ++this.state.seq;
                    this.finishDialogue(key, conversation);
                    this.resumeTopic(conversation);
                }
                continue;
            }
            if (this.state.tick < conversation.due) {
                continue;
            }
            if (conversation.pending) {
                const next = conversation.pending.parts[0];
                if ((conversation.phase === 'wait' || conversation.phase === 'online') &&
                    conversation.from !== this.config.player &&
                    next?.type === 'message' && next.text) {
                    this.startTyping(conversation, this.typingTicks(next.text));
                } else {
                    this.deliverParts(key, conversation);
                }
                continue;
            }
            conversation.phase = 'idle';
            const replyId = this.chooseNpcReply(conversation);
            if (replyId) {
                this.sendMessage(replyId, conversation.trail, true);
            } else {
                conversation.next = [];
                this.finishDialogue(key, conversation);
                this.resumeTopic(conversation);
            }
        }
    }
    private startTyping(conversation: Conversation, ticks: number) {
        conversation.phase = 'type';
        conversation.due = this.state.tick + ticks;
    }
    private typingTicks(text: string) {
        const letters = text.match(/\p{L}/gu)?.length ?? 0;
        return Math.max(1, Math.ceil(letters / 24));
    }
    ignore(peerId: string) {
        const playerId = this.config.player;
        const conversation = this.getConversation(playerId, peerId);
        if (
            conversation?.to !== playerId ||
            this.isStoryActive(conversation) ||
            conversation.phase !== 'idle' ||
            !conversation.next.length
        ) {
            return;
        }
        conversation.next = [];
        conversation.revision = ++this.state.seq;
        this.characters[peerId].remember(playerId, 'пропуск', this.state.tick);
        const key = pairKey(playerId, peerId);
        const context = (this.state.communication ??= {})[key] ??= contextFor(this.state, key);
        context.phase = 'open';
        context.endedBy = 'ignored';
        context.expected = [];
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
    private checkDialogue(dialogueId: string, dialogue: DialogueLine, previous?: DialogueLine, previousId?: string) {
        if (!dialogue.repeat && this.state.used[dialogueId]) {
            return 'Уже сказано';
        }
        return this.checkConditions(dialogue, previous, previousId);
    }
    private keepInterruptedTopic(conversationKey: string, dialogueId: string) {
        const previous = this.state.pairs[conversationKey];
        const suspended = previous?.suspended ?? [];
        const isPlayerTurn = previous?.to === this.config.player && previous.phase === 'idle';
        const changesTopic = isPlayerTurn && !previous.next.includes(dialogueId);
        if (changesTopic && this.getAvailableReplies(previous.next).length) {
            suspended.push({
                next: [
                    ...previous.next
                ],
                theme: previous.theme,
            });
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
            message.contact = {
                id: contactId,
                name: this.config.people[contactId].name,
            };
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
        rootId: string | undefined,
    ) {
        const playerReceives = dialogue.to === this.config.player;
        const involvesPlayer = playerReceives || dialogue.from === this.config.player;
        const conversation: Conversation = {
            ...(rootId ? { rootId } : {}),
            from: dialogue.from,
            to: dialogue.to,
            theme: dialogue.theme,
            next: [
                ...dialogue.next
            ],
            revision: messageId,
            suspended,
            trail: involvesPlayer ? [] : [
                ...visitedReplies,
                dialogueId
            ],
            phase: playerReceives ? 'idle' : 'read',
            due: this.state.tick + 1,
        };
        this.state.pairs[conversationKey] = conversation;
    }
    private finishDialogue(key: string, conversation: Conversation) {
        if (conversation.rootId) {
            ((this.state.dialogues ??= {})[key] ??= {})[conversation.rootId] = 'complete';
            delete conversation.rootId;
        }
        const context = contextFor(this.state, key);
        if (context.phase === 'story' || context.phase === 'awaiting') {
            context.endedBy = context.phase === 'story' ? 'story-complete' : 'ignored';
            context.phase = 'open';
            context.expected = [];
        }
    }
    private observeDialogue(key: string, conversation: Conversation, visibleText = false) {
        const pending = conversation.pending!;
        if (pending.announced) {
            return;
        }
        pending.announced = true;
        const { dialogue, id } = pending;
        if (id && this.getAuthoredNode(id)) {
            ((this.state.visited ??= {})[key] ??= {})[id] = true;
        }
        const context = (this.state.communication ??= {})[key] ??= contextFor(this.state, key);
        const discussion = conversation.discussion;
        if (discussion && visibleText) {
            const { topic, version = 0 } = discussion;
            context.topic = topic;
            const discussed = context.discussedTopics ??= {};
            discussed[topic] = Math.max(discussed[topic] ?? 0, version);
            if (pending.answersQuestion) {
                const answered = context.answeredTopics ??= {};
                answered[topic] = Math.max(answered[topic] ?? 0, version);
            }
        }
        if (dialogue.intent) {
            context.lastIntent = dialogue.intent;
            context.lastAuthor = dialogue.from;
            context.lastIntentAt[dialogue.intent] = this.state.tick;
            delete context.endedBy;
            if (dialogue.intent === 'identity' && !context.introduced.includes(dialogue.from)) {
                context.introduced.push(dialogue.from);
            }
        } else if (conversation.rootId && id && !isSharedNpcLine(id)) {
            context.topic = dialogue.theme;
            if (context.phase !== 'story') {
                delete context.lastIntent;
                delete context.lastAuthor;
                delete context.endedBy;
            }
            context.phase = 'story';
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
            delete conversation.story;
            conversation.theme = previous.theme;
            conversation.from = this.getDialogue(replies[0]).to;
            conversation.to = this.config.player;
            conversation.phase = 'idle';
            conversation.revision = ++this.state.seq;
            return;
        }
    }
    private chooseNpcReply(conversation: Conversation) {
        const available = this.getAvailableReplies(conversation.next).filter(
            (id) => {
                const reply = this.getDialogue(id);
                return reply.from === conversation.to && reply.to === conversation.from &&
                    !conversation.trail?.includes(id);
            },
        );
        if (available.some((id) => this.getDialogue(id).intent)) {
            // Для социальных ответов сначала выбираем поведение в рамках разрешённого намерения.
            const strongest = available.reduce((best, id) =>
                (this.getDialogue(id).priority ?? 0) > (this.getDialogue(best).priority ?? 0) ? id : best,
            );
            const intent = this.getDialogue(strongest).intent;
            const sameIntent = available.filter((id) => this.getDialogue(id).intent === intent);
            const actor = this.state.actors[conversation.to];
            const { respect } = actor.relations[conversation.from];
            const patience = this.config.people[conversation.to].traits.patience;
            const scoreOf = (id: string) => {
                const reply = this.getDialogue(id);
                return (reply.priority ?? 0) + behaviorScore(reply.behavior ?? 'neutral', respect, patience);
            };
            const best = Math.max(...sameIntent.map(scoreOf));
            const choices = sameIntent.filter((id) => scoreOf(id) === best);
            return choices[Math.floor(roll(this.state) * choices.length)];
        }
        let bestReplyId: string | undefined;
        let bestScore = -Infinity;
        for (const replyId of available) {
            const score = this.scoreNpcReply(conversation, this.getDialogue(replyId));
            if (score > bestScore) {
                bestScore = score;
                bestReplyId = replyId;
            }
        }
        if (
            !bestReplyId &&
            conversation.next.some((replyId) => conversation.trail?.includes(replyId))
        ) {
            note(
                this.state,
                'Завершён цикл реплик: ' + conversation.from + ' ↔ ' + conversation.to,
            );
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
