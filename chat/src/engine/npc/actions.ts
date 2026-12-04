import { phrases } from '../../content/phrases/social.ts';
import type { CharacterState } from '../models/character.ts';
import { line } from '../models/dialogue.ts';
import type { DialogueLine, Effects } from '../models/dialogue.ts';
import type { GameConfig, Intent } from '../models/game-config.ts';
import type { GameState } from '../state/game-state.ts';
import { getNewsReport, getPhrase, getQuestion } from './speech.ts';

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
}

export function availableProposals(
    config: GameConfig,
    state: GameState,
    senderId: string,
    recipientId: string,
    blocked: (dialogue: DialogueLine) => string,
) {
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

    const actions = getNewsActions(context);
    actions.push(getQuestionAction(context));
    const conflictAction = getConflictAction(context);
    if (conflictAction) {
        actions.push(conflictAction);
    }
    actions.push(...getIntroductions(context), getHelpAction(context), getFriendlyAction(context));

    const proposals: Exchange[] = [];
    for (const action of actions) {
        const baseScore = config.social[action.kind];
        if (baseScore === undefined || happenedRecently(context, action.kind)) {
            continue;
        }

        const first = line(senderId, recipientId, action.message, {
            effects: action.effects ?? {},
            theme: phrases.theme,
            when: config.socialWhen?.[action.kind] ?? {},
        });
        if (!blocked(first)) {
            proposals.push({
                kind: action.kind,
                reason: action.reason,
                score: baseScore + action.weight,
                first,
                replies: [
                    line(recipientId, senderId, action.answer, { effects: action.answerEffects ?? {} }),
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
    const { config, sender, senderId, recipientId } = context;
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
        if (alreadySharedFact(sender, recipientId, sharedFactId)) {
            continue;
        }

        actions.push({
            kind: 'news',
            weight: sociability / 4,
            reason: 'новость по теме «' + fact.topic + '»',
            message: getNewsReport(config, senderId, sharedFactId, firsthand, context.memories.length),
            answer: getPhrase(config, recipientId, 'newsThanks'),
            effects: { fact: sharedFactId },
            answerEffects: { affinity: 2 },
        });
    }
    return actions;
}

function getQuestionAction(context: SocialContext): Action {
    const { config, sender, recipient, senderId, recipientId } = context;
    const turn = context.memories.length;
    // Тему берём из знаний автора вопроса, а ответ формируем из знаний собеседника.
    const latestBelief = Object.values(sender.beliefs).at(-1);
    const topic = latestBelief ? config.facts[latestBelief.fact].topic : undefined;
    const answerBelief = Object.values(recipient.beliefs).find((belief) => {
        const matchesTopic = !topic || config.facts[belief.fact].topic === topic;
        return matchesTopic && !alreadySharedFact(recipient, senderId, belief.fact);
    });

    let answer = getPhrase(config, recipientId, 'noNews');
    let answerEffects: Effects = {};
    if (answerBelief) {
        answer = getNewsReport(
            config,
            recipientId,
            answerBelief.fact,
            answerBelief.source === recipientId,
            turn,
        );
        answerEffects = { fact: answerBelief.fact };
    }

    return {
        kind: 'ask',
        weight: config.people[senderId].traits.curiosity / 4,
        reason: 'интерес к новостям',
        message: getQuestion(config, senderId, topic, turn),
        answer,
        answerEffects,
    };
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
            effects: { trust: 2 },
            answerEffects: { affinity: 8, memory: 'помирились' },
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
            effects: { trust: -4, memory: 'спор' },
            answerEffects: { affinity: -4, memory: 'спор' },
        };
    }
    return undefined;
}

function getIntroductions(context: SocialContext): Action[] {
    const { config, sender, senderId, recipientId } = context;
    const actions: Action[] = [];
    for (const contactId of sender.contacts) {
        const introduced = context.memories.some((memory) => memory.kind === 'представил ' + contactId);
        if (contactId === recipientId || contactId === senderId || introduced) {
            continue;
        }

        actions.push({
            kind: 'introduce',
            weight: sender.relations[recipientId].trust / 5,
            reason: 'может познакомить',
            message: getPhrase(config, senderId, 'introduction', {
                name: config.people[contactId].name,
            }),
            answer: getPhrase(config, recipientId, 'introductionThanks'),
            effects: { contact: contactId },
            answerEffects: { trust: 2 },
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
        message: getPhrase(config, senderId, 'helpRequest'),
        answer: getPhrase(config, recipientId, 'helpAnswer'),
        answerEffects: { memory: 'поддержка', trust: 5 },
    };
}

function getFriendlyAction(context: SocialContext): Action {
    const { config, sender, senderId, recipient, recipientId } = context;
    const sociability = config.people[senderId].traits.sociability;
    const affinity = sender.relations[recipientId].affinity;
    const supportBonus = context.memories.some((memory) => memory.kind === 'поддержка') ? 8 : 0;
    const ignorePenalty = happenedRecently(context, 'пропуск') ? 25 : 0;
    let message = getPhrase(config, senderId, 'befriend');
    if (!context.memories.length) {
        message = getPhrase(config, senderId, 'greeting') || message;
    }

    const answerKey = recipient.mood < 45 ? 'tired' : 'befriendAnswer';
    return {
        kind: 'befriend',
        weight: (sociability + affinity) / 8 + supportBonus - ignorePenalty,
        reason: 'хочет сблизиться',
        message,
        answer: getPhrase(config, recipientId, answerKey),
        effects: { affinity: 4 },
        answerEffects: { affinity: 3 },
    };
}
