import { phrases } from '../../content/phrases/social.ts';
import type { CharacterState } from '../models/character.ts';
import { line } from '../models/dialogue.ts';
import type { DialogueLine, Discussion, Effects } from '../models/dialogue.ts';
import type { GameConfig, Intent } from '../models/game-config.ts';
import { contextFor, pairKey } from '../state/game-state.ts';
import type { GameState } from '../state/game-state.ts';
import { getNewsReport, getPhrase, getQuestion } from './speech.ts';
import { canUseIntent } from '../dialogues/social-policy.ts';
import type { SocialIntent } from '../models/social-intent.ts';
export interface Exchange {
    kind: Intent;
    score: number;
    reason: string;
    first: DialogueLine;
    replies: DialogueLine[];
}
interface SocialContext {
    config: GameConfig;
    state: GameState;
    senderId: string;
    recipientId: string;
    sender: CharacterState;
    recipient: CharacterState;
    memories: CharacterState['memory'];
}
interface Action {
    kind: Intent;
    weight: number;
    reason: string;
    message: string;
    answer: string;
    effects?: Effects;
    answerEffects?: Effects;
    discussion?: Discussion;
}
const socialMoves = {
    news: ['share-news', 'thank'],
    ask: ['ask-news', 'share-news'],
    help: ['help', 'acknowledge'],
    introduce: ['introduce-contact', 'thank'],
    befriend: ['status-question', 'status-answer'],
    dispute: ['dispute', 'react-to-offense'],
    repair: ['reconcile', 'reconcile'],
} satisfies Record<Intent, [SocialIntent, SocialIntent]>;
export function availableProposals(
    config: GameConfig,
    state: GameState,
    senderId: string,
    recipientId: string,
    blocked: (dialogue: DialogueLine) => string,
) {
    if ((state.socialPause?.[pairKey(senderId, recipientId)] ?? 0) > state.tick) {
        return [];
    }
    const sender = state.actors[senderId];
    const context: SocialContext = {
        config,
        state,
        senderId,
        recipientId,
        sender,
        recipient: state.actors[recipientId],
        memories: sender.memory.filter((memory) => memory.peer === recipientId),
    };
    const allowed = new Set((Object.keys(socialMoves) as Intent[]).filter((kind) =>
        config.social[kind] !== undefined && !happenedRecently(context, kind) &&
        canUseIntent(state, line(senderId, recipientId, '', { intent: socialMoves[kind][0] }),
            config.player, false),
    ));
    const actions: Action[] = [];
    if (allowed.has('news')) actions.push(...getNewsActions(context));
    if (allowed.has('ask')) actions.push(...getQuestionActions(context));
    const conflictAction = allowed.has('dispute') || allowed.has('repair')
        ? getConflictAction(context) : undefined;
    if (conflictAction && allowed.has(conflictAction.kind)) {
        actions.push(conflictAction);
    }
    if (allowed.has('introduce')) actions.push(...getIntroductions(context));
    if (allowed.has('help')) actions.push(getHelpAction(context));
    if (allowed.has('befriend')) actions.push(getFriendlyAction(context));
    const proposals: Exchange[] = [];
    for (const action of actions) {
        const baseScore = config.social[action.kind];
        if (baseScore === undefined || !action.message || !action.answer) {
            continue;
        }
        const [intent, replyIntent] = socialMoves[action.kind];
        const first = line(senderId, recipientId, action.message, {
            intent,
            discussion: action.discussion,
            ...(action.kind === 'introduce' ? { recommendContact: action.effects?.contact } : {}),
            effects: action.effects ?? {},
            theme: phrases.theme,
            when: config.socialWhen?.[action.kind] ?? {},
        });
        if (canUseIntent(state, first, config.player, false) && !blocked(first)) {
            proposals.push({
                kind: action.kind,
                reason: action.reason,
                score: baseScore + action.weight,
                first,
                replies: [
                    line(recipientId, senderId, action.answer, {
                        intent: action.kind === 'ask' && !action.answerEffects?.fact
                            ? 'acknowledge' : replyIntent,
                        effects: action.answerEffects ?? {},
                    }),
                ],
            });
        }
    }
    return proposals;
}
function happenedRecently(context: SocialContext, kind: string) {
    return context.memories.some(
        (memory) => memory.kind === kind && context.state.tick - memory.tick < 180,
    );
}
function alreadySharedFact(speaker: CharacterState, recipientId: string, factId: string) {
    return speaker.memory.some(
        (memory) => memory.kind === 'рассказал ' + factId && memory.peer === recipientId,
    );
}
function getNewsActions(context: SocialContext): Action[] {
    const { config, sender, recipient, senderId, recipientId } = context;
    const sociability = config.people[senderId].traits.sociability;
    const actions: Action[] = [];
    for (const belief of Object.values(sender.beliefs)) {
        if (alreadySharedFact(sender, recipientId, belief.fact)) {
            continue;
        }
        const fact = config.facts[belief.fact];
        const firsthand = belief.source === senderId;
        let sharedFactId = belief.fact;
        if (!firsthand && fact.rumorVariant && sender.relations[recipientId].trust < 45) {
            sharedFactId = fact.rumorVariant;
        }
        const known = recipient.beliefs[fact.topic];
        if (alreadySharedFact(sender, recipientId, sharedFactId) ||
            (known && config.facts[known.fact].version >= config.facts[sharedFactId].version)) {
            continue;
        }
        actions.push({
            kind: 'news',
            discussion: { topic: 'news:' + fact.topic, version: config.facts[sharedFactId].version },
            weight: sociability / 4,
            reason: 'новость по теме «' + fact.topic + '»',
            message: getNewsReport(
                config,
                senderId,
                sharedFactId,
                firsthand,
                context.memories.length,
            ),
            answer: getPhrase(config, recipientId, 'newsThanks'),
            effects: {
                fact: sharedFactId,
            },
            answerEffects: {
                affinity: 2,
            },
        });
    }
    return actions;
}
function getQuestionActions(context: SocialContext): Action[] {
    const { config, sender, recipient, senderId, recipientId } = context;
    const turn = context.memories.length;
    const evidence = Object.values(recipient.beliefs).filter((belief) => {
        const fact = config.facts[belief.fact];
        const known = sender.beliefs[fact.topic];
        return (!known || config.facts[known.fact].version < fact.version) &&
            !alreadySharedFact(recipient, senderId, belief.fact);
    });
    const base = {
        kind: 'ask' as const,
        weight: config.people[senderId].traits.curiosity / 4,
        reason: 'интерес к новостям',
    };
    if (evidence.length) {
        return evidence.map((belief) => {
            const { topic, version } = config.facts[belief.fact];
            return {
                ...base,
                discussion: { topic: 'news:' + topic, version, question: true },
                message: getQuestion(config, senderId, topic, turn),
                answer: getNewsReport(config, recipientId, belief.fact, belief.source === recipientId, turn),
                answerEffects: { fact: belief.fact },
            };
        });
    }
    return [{
        ...base,
        discussion: { topic: 'news:general', question: true },
        message: getQuestion(config, senderId, undefined, turn),
        answer: getPhrase(config, recipientId, 'noNews'),
    }];
}
function getConflictAction(context: SocialContext): Action | undefined {
    const { config, sender, senderId, recipientId } = context;
    const lastConflict = context.memories.findLast(
        (memory) => memory.kind === 'спор' || memory.kind === 'помирились',
    );
    const patience = config.people[senderId].traits.patience;
    if (lastConflict?.kind === 'спор') {
        return {
            kind: 'repair',
            weight: patience / 3,
            reason: 'помнит спор',
            message: getPhrase(config, senderId, 'repair'),
            answer:
                getPhrase(config, recipientId, 'relationImproved') ||
                getPhrase(config, recipientId, 'repairAnswer'),
            effects: {
                trust: 2,
            },
            answerEffects: {
                affinity: 8,
                memory: 'помирились',
            },
        };
    }
    if (!lastConflict && sender.relations[recipientId].trust < 40 && sender.mood < 65) {
        return {
            kind: 'dispute',
            weight: (100 - patience) / 3,
            reason: 'сомневается в источнике',
            message: getPhrase(config, senderId, 'dispute'),
            answer:
                getPhrase(config, recipientId, 'relationWorsened') ||
                getPhrase(config, recipientId, 'disputeAnswer'),
            effects: {
                trust: -4,
                memory: 'спор',
            },
            answerEffects: {
                affinity: -4,
                memory: 'спор',
            },
        };
    }
    return undefined;
}
function getIntroductions(context: SocialContext): Action[] {
    const { config, sender, recipient, senderId, recipientId } = context;
    const actions: Action[] = [];
    for (const contactId of sender.contacts) {
        const introduced = context.memories.some(
            (memory) => memory.kind === 'представил ' + contactId,
        );
        if (contactId === recipientId || contactId === senderId || introduced ||
            recipient.contacts.includes(contactId)) {
            continue;
        }
        actions.push({
            kind: 'introduce',
            discussion: { topic: 'person:' + contactId },
            weight: sender.relations[recipientId].trust / 5,
            reason: 'может познакомить',
            message: getPhrase(config, senderId, 'introduction', {
                name: config.people[contactId].name,
            }),
            answer: getPhrase(config, recipientId, 'introductionThanks'),
            effects: {
                contact: contactId,
            },
            answerEffects: {
                trust: 2,
            },
        });
    }
    return actions;
}
function getHelpAction(context: SocialContext): Action {
    const { config, sender, senderId, recipientId } = context;
    return {
        kind: 'help',
        weight: (100 - sender.energy) / 3,
        reason: 'нужна помощь с подготовкой',
        message: sender.energy < 60 ? getPhrase(config, senderId, 'helpRequest') : '',
        answer: getPhrase(config, recipientId, 'helpAnswer'),
        answerEffects: {
            memory: 'поддержка',
            trust: 5,
        },
    };
}
function getFriendlyAction(context: SocialContext): Action {
    const { config, state, sender, senderId, recipient, recipientId } = context;
    const sociability = config.people[senderId].traits.sociability;
    const affinity = sender.relations[recipientId].affinity;
    const supportBonus = context.memories.some((memory) => memory.kind === 'поддержка') ? 8 : 0;
    const ignorePenalty = happenedRecently(context, 'пропуск') ? 25 : 0;
    let message = getPhrase(config, senderId, 'befriend');
    if (!context.memories.length) {
        message = getPhrase(config, senderId, 'greeting') || message;
    }
    const answerKey = recipient.mood < 45 ? 'tired' : 'befriendAnswer';
    const conversation = contextFor(state, pairKey(senderId, recipientId));
    const topic = 'status:' + recipientId;
    const previousVersion = conversation.discussedTopics?.[topic] ?? 0;
    const newOccasion = conversation.lastMessage !== undefined && state.tick - conversation.lastMessage >= 180;
    return {
        kind: 'befriend',
        discussion: {
            topic,
            question: true,
            version: previousVersion + Number(newOccasion),
        },
        weight: (sociability + affinity) / 8 + supportBonus - ignorePenalty,
        reason: 'хочет сблизиться',
        message,
        answer: getPhrase(config, recipientId, answerKey),
        effects: {
            affinity: 4,
        },
        answerEffects: {
            affinity: 3,
        },
    };
}
