import type { Character } from '../character.ts';
import { isSharedNpcLine } from '../dialogues/compile.ts';
import type { DialogueManager } from '../dialogues/conversation.ts';
import { bound } from '../models/character.ts';
import { line } from '../models/dialogue.ts';
import type { GameConfig } from '../models/game-config.ts';
import { note, pairKey, roll } from '../state/game-state.ts';
import type { GameState } from '../state/game-state.ts';
import { availableProposals } from './actions.ts';
import type { Exchange } from './actions.ts';
import type { DialogueLine } from '../models/dialogue.ts';
import { getPhrase } from './speech.ts';
import { acceptsIntent, discussionPriority } from '../dialogues/social-policy.ts';
export function runNpcTurns(
    config: GameConfig,
    state: GameState,
    characters: Record<string, Character>,
    dialogueManager: DialogueManager,
) {
    for (const character of Object.values(characters)) {
        if (character.id === config.player || character.state.ready > state.tick) {
            continue;
        }
        if (character.state.energy < 30) {
            character.state.energy = bound(character.state.energy + 30);
            setGoal(character, 'Отдохнуть', 'Мало энергии', state.tick + 20);
            continue;
        }
        const availablePeers = character.state.contacts.filter((peerId) => {
            const key = pairKey(character.id, peerId);
            if ((state.socialPause?.[key] ?? 0) > state.tick) {
                return false;
            }
            const conversation = dialogueManager.getConversation(character.id, peerId);
            return (
                !conversation ||
                (conversation.phase === 'idle' &&
                    !dialogueManager.isAuthoredActive(conversation) &&
                    !dialogueManager.getAvailableReplies(conversation.next).length)
            );
        });
        const authoredMessages = getAuthoredMessages(
            dialogueManager.getRoots(character.id, availablePeers),
            state,
            character,
            availablePeers,
            dialogueManager,
        );
        const storyDialogue = authoredMessages.find(([
            dialogueId
        ]) => !isSharedNpcLine(dialogueId));
        if (
            storyDialogue &&
            sendAuthoredMessage(state, character, dialogueManager, storyDialogue[0], true)
        ) {
            continue;
        }
        const bestProposal = findBestProposal(
            config,
            state,
            character.id,
            availablePeers,
            dialogueManager,
        );
        const sharedDialogue = authoredMessages.find(([
            dialogueId
        ]) => isSharedNpcLine(dialogueId));
        if (sharedDialogue) {
            const sharedScore = (sharedDialogue[1].priority ?? 0) + 45;
            if (
                (!bestProposal || sharedScore > bestProposal.score) &&
                sendAuthoredMessage(state, character, dialogueManager, sharedDialogue[0], false)
            ) {
                continue;
            }
        }
        if (!bestProposal) {
            setGoal(
                character,
                'Свои дела',
                'Нет новой темы или свободного собеседника',
                state.tick + 15,
            );
            continue;
        }
        sendProposal(config, state, character, dialogueManager, bestProposal);
    }
}
function getAuthoredMessages(
    roots: readonly [string, DialogueLine][],
    state: GameState,
    character: Character,
    peers: string[],
    dialogueManager: DialogueManager,
) {
    return roots
        .filter(([
            dialogueId,
            dialogue
        ]) => {
            if (!peers.includes(dialogue.to)) {
                return false;
            }
            const sentRecently = character.state.memory.some(
                (memory) => memory.kind === 'сцена ' + dialogueId && state.tick - memory.tick < 180,
            );
            return !sentRecently && !dialogueManager.getBlockedReason(dialogueId);
        })
        .sort((first, second) => (second[1].priority ?? 0) - (first[1].priority ?? 0) ||
            discussionPriority(state, second[1]) - discussionPriority(state, first[1]));
}
function sendAuthoredMessage(
    state: GameState,
    character: Character,
    dialogueManager: DialogueManager,
    dialogueId: string,
    isStory: boolean,
) {
    if (!dialogueManager.sendMessage(dialogueId, [], true)) {
        return false;
    }
    const dialogue = dialogueManager.getDialogue(dialogueId);
    character.remember(dialogue.to, 'сцена ' + dialogueId, state.tick);
    setGoal(character, isStory ? 'Начать сцену' : 'Поговорить', dialogue.theme, state.tick + 40);
    if (isStory) {
        note(state, character.id + ' начал ' + dialogueId);
    } else {
        character.state.energy -= 12;
    }
    return true;
}
function findBestProposal(
    config: GameConfig,
    state: GameState,
    senderId: string,
    peers: string[],
    dialogueManager: DialogueManager,
) {
    let best: Exchange | undefined;
    for (const peerId of peers) {
        const proposals = availableProposals(config, state, senderId, peerId, (dialogue) =>
            dialogueManager.checkConditions(dialogue),
        );
        for (const proposal of proposals) {
            const score = proposal.score + roll(state) * 6;
            if (!best || score > best.score) {
                best = {
                    ...proposal,
                    score,
                };
            }
        }
    }
    return best;
}
function sendProposal(
    config: GameConfig,
    state: GameState,
    character: Character,
    dialogueManager: DialogueManager,
    proposal: Exchange,
) {
    const recipientId = proposal.first.to;
    const replies = proposal.replies.filter((reply) => !dialogueManager.checkConditions(reply));
    if (recipientId === config.player || proposal.kind === 'help') {
        const defer = getPhrase(config, recipientId, 'defer');
        if (defer && proposal.first.intent && acceptsIntent(proposal.first.intent, 'acknowledge')) {
            replies.push(line(recipientId, character.id, defer, { intent: 'acknowledge' }));
        }
    }
    character.state.goal = proposal.kind;
    character.state.reason = proposal.reason;
    if (dialogueManager.sendSocialMessage(proposal.kind, proposal.first, replies)) {
        note(
            state,
            character.id + ' → ' + recipientId + ' · ' + proposal.kind + ' · ' + proposal.reason,
        );
        character.state.energy -= 12;
        character.state.ready = state.tick + 40;
    }
}
function setGoal(character: Character, goal: string, reason: string, readyAt: number) {
    character.state.goal = goal;
    character.state.reason = reason;
    character.state.ready = readyAt;
}
