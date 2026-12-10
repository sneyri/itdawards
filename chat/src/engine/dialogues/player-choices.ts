import type { GameConfig } from '../models/game-config.ts';
import { availableProposals } from '../npc/actions.ts';
import type { Exchange } from '../npc/actions.ts';
import type { Conversation, GameState } from '../state/game-state.ts';
import type { DialogueManager } from './conversation.ts';
import { parseMessage } from './message-format.ts';
import { isSharedNpcLine } from './compile.ts';
import { discussionPriority } from './social-policy.ts';
import { pairKey } from '../state/game-state.ts';

function choiceText(text: string) {
    return parseMessage(text)
        .flatMap((part) => (part.type === 'message' && part.text ? [
            part.text
        ] : []))
        .join(' ');
}
const choicesPerPage = 3;
interface Choice {
    id: string;
    text: string;
}
export class PlayerChoices {
    private readonly config: GameConfig;
    private readonly state: GameState;
    private readonly dialogueManager: DialogueManager;
    constructor(config: GameConfig, state: GameState, dialogueManager: DialogueManager) {
        this.config = config;
        this.state = state;
        this.dialogueManager = dialogueManager;
    }
    getChoices(peerId: string, page = 0): Choice[] {
        const playerId = this.config.player;
        if (
            this.state.blocked?.[pairKey(playerId, peerId)] ||
            !this.state.actors[playerId].contacts.includes(peerId)
        ) {
            return [];
        }
        const conversation = this.dialogueManager.getConversation(playerId, peerId);
        if (conversation && conversation.phase !== 'idle') {
            return [];
        }
        const replyIds = this.getCurrentReplies(peerId, conversation);
        if (conversation && this.dialogueManager.isTurnLocked(conversation)) {
            return pageOfChoices(this.toChoices(replyIds), page);
        }
        const initiativeIds = this.getInitiatives(peerId, conversation?.theme, replyIds);
        const authoredTopics = new Set(initiativeIds.map((id) => this.dialogueManager.getDialogue(id).discussion?.topic));
        const socialProposals = this.getSocialProposals(peerId).filter(({ first }) =>
            !first.discussion || !authoredTopics.has(first.discussion.topic),
        );
        this.preferDifferentTone(replyIds);
        if (!initiativeIds.some((id) =>
            discussionPriority(this.state, this.dialogueManager.getDialogue(id)))) {
            this.preferDifferentTheme(initiativeIds);
        }
        const replies = this.toChoices(replyIds);
        const initiatives = this.toChoices(initiativeIds);
        const socialChoices = socialProposals.map((proposal) => ({
            id: socialChoiceId(proposal),
            text: choiceText(proposal.first.text),
        }));
        const orderedChoices = this.orderChoices(replies, initiatives, socialChoices);
        return pageOfChoices(orderedChoices, page);
    }
    choose(peerId: string, choiceId: string, revision: number, page = 0) {
        const conversation = this.dialogueManager.getConversation(this.config.player, peerId);
        if ((conversation?.revision ?? 0) !== revision) {
            return false;
        }
        const isAvailable = this.getChoices(peerId, page).some((choice) => choice.id === choiceId);
        if (!isAvailable) {
            return false;
        }
        if (!choiceId.startsWith('social/')) {
            return this.dialogueManager.sendMessage(choiceId);
        }
        const proposal = this.getSocialProposals(peerId).find(
            (candidate) => socialChoiceId(candidate) === choiceId,
        );
        if (!proposal) {
            return false;
        }
        return this.dialogueManager.sendSocialMessage(
            proposal.kind,
            proposal.first,
            proposal.replies,
        );
    }
    private getCurrentReplies(peerId: string, conversation?: Conversation) {
        if (conversation?.to !== this.config.player) {
            return [];
        }
        const replyIds = conversation.next.filter((id) => {
            const reply = this.dialogueManager.getDialogue(id);
            return reply?.from === this.config.player && reply.to === peerId;
        });
        return this.onePerIntent(this.dialogueManager.getAvailableReplies(replyIds));
    }
    private getInitiatives(peerId: string, currentTheme: string | undefined, replyIds: string[]) {
        const initiativeIds: string[] = [];
        for (const [
            dialogueId,
            dialogue
        ] of this.dialogueManager.getRoots(this.config.player, [peerId])) {
            const forThisChat =
                dialogue.root && dialogue.from === this.config.player && dialogue.to === peerId;
            if (
                forThisChat &&
                !replyIds.includes(dialogueId) &&
                !this.dialogueManager.getBlockedReason(dialogueId)
            ) {
                initiativeIds.push(dialogueId);
            }
        }
        const hasNewTopics = initiativeIds.some((id) =>
            discussionPriority(this.state, this.dialogueManager.getDialogue(id)));
        initiativeIds.sort((firstId, secondId) => {
            const first = this.dialogueManager.getDialogue(firstId);
            const second = this.dialogueManager.getDialogue(secondId);
            const priorityDifference = (second.priority ?? 0) - (first.priority ?? 0);
            const firstTopic = discussionPriority(this.state, first);
            const secondTopic = discussionPriority(this.state, second);
            // В видимой группе оставляем сюжетный вход рядом с новыми темами.
            const storyBeforeTopic = hasNewTopics
                ? Number(!isSharedNpcLine(secondId)) - Number(!isSharedNpcLine(firstId))
                : 0;
            return (
                priorityDifference ||
                storyBeforeTopic || secondTopic - firstTopic ||
                Number(second.theme === currentTheme) - Number(first.theme === currentTheme)
            );
        });
        return this.onePerIntent(initiativeIds);
    }
    private onePerIntent(initiativeIds: string[]) {
        const seenIntents = new Set<string>();
        return initiativeIds.filter((id) => {
            const dialogue = this.dialogueManager.getDialogue(id);
            const intent = dialogue.discussion?.topic ?? dialogue.socialIntent ?? dialogue.intent;
            if (!intent) {
                return true;
            }
            if (seenIntents.has(intent)) {
                return false;
            }
            seenIntents.add(intent);
            return true;
        });
    }
    private getSocialProposals(peerId: string) {
        const proposals = availableProposals(
            this.config,
            this.state,
            this.config.player,
            peerId,
            (dialogue) => this.dialogueManager.checkConditions(dialogue),
        );
        proposals.sort((first, second) => second.score - first.score);
        const seen = new Set<string>();
        return proposals.filter(({ kind, first }) => {
            const candidate = first.discussion?.topic ?? kind;
            if (seen.has(candidate)) {
                return false;
            }
            seen.add(candidate);
            return true;
        });
    }
    private preferDifferentTone(replyIds: string[]) {
        moveDifferentChoiceToSecond(replyIds, (dialogueId) => {
            const effects = this.dialogueManager.getDialogue(dialogueId).effects;
            const relationChange =
                (effects.trust ?? 0) + (effects.respect ?? 0) + (effects.affinity ?? 0);
            return Math.sign(relationChange);
        });
    }
    private preferDifferentTheme(initiativeIds: string[]) {
        moveDifferentChoiceToSecond(
            initiativeIds,
            (dialogueId) => this.dialogueManager.getDialogue(dialogueId).theme,
        );
    }
    private toChoices(dialogueIds: string[]) {
        return dialogueIds.map((id) => ({
            id,
            text: choiceText(this.dialogueManager.getDialogue(id).text),
        }));
    }
    private orderChoices(replies: Choice[], initiatives: Choice[], social: Choice[]) {
        if (replies.length) {
            // Пока ждём ответа, оставляем место для одного перехода к другой теме.
            const alternatives = [
                ...social,
                ...initiatives
            ];
            return [
                ...replies.slice(0, 2),
                ...alternatives.slice(0, 1),
                ...replies.slice(2),
                ...alternatives.slice(1),
            ];
        }
        return [
            ...initiatives.slice(0, 2),
            ...social.slice(0, 1),
            ...initiatives.slice(2),
            ...social.slice(1),
        ];
    }
}
function moveDifferentChoiceToSecond(ids: string[], category: (id: string) => string | number) {
    if (ids.length <= 2 || category(ids[0]) !== category(ids[1])) {
        return;
    }
    const firstCategory = category(ids[0]);
    const index = ids.findIndex((id, position) => position > 1 && category(id) !== firstCategory);
    if (index > 1) {
        const alternative = ids.splice(index, 1)[0];
        ids.splice(1, 0, alternative);
    }
}
function socialChoiceId(proposal: Exchange) {
    const { contact, fact } = proposal.first.effects;
    return 'social/' + JSON.stringify([
        proposal.kind,
        contact,
        fact,
        proposal.first.text
    ]);
}
function pageOfChoices(choices: Choice[], page: number) {
    const pageCount = Math.max(1, Math.ceil(choices.length / choicesPerPage));
    const pageIndex = Math.max(0, Math.floor(page)) % pageCount;
    const offset = pageIndex * choicesPerPage;
    return choices.slice(offset, offset + choicesPerPage);
}
