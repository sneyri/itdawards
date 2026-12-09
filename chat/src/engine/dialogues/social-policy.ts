import type { DialogueLine } from '../models/dialogue.ts';
import type { SocialBehavior, SocialIntent } from '../models/social-intent.ts';
import { contextFor, pairKey } from '../state/game-state.ts';
import type { GameState } from '../state/game-state.ts';

const answers: Partial<Record<SocialIntent, readonly SocialIntent[]>> = {
    greet: ['greet'],
    'status-question': ['status-answer'],
    identify: ['identity', 'decline-identity'],
    thank: ['acknowledge'],
    offend: ['react-to-offense'],
    apologize: ['reconcile'],
    reconcile: ['reconcile'],
    resume: ['greet'],
    'ask-about-person': ['opinion'],
    'introduce-contact': ['thank'],
    'share-news': ['thank'],
    'ask-news': ['share-news', 'acknowledge'],
    help: ['acknowledge'],
    dispute: ['react-to-offense'],
};

export function canDiscuss(state: GameState, dialogue: DialogueLine, reply: boolean) {
    const { discussion, recommendContact, from, to } = dialogue;
    if (recommendContact && (recommendContact === from || recommendContact === to ||
        state.actors[to].contacts.includes(recommendContact) ||
        state.logs[pairKey(to, recommendContact)]?.some((message) => message.sender === to))) {
        return false;
    }
    if (reply || !discussion) {
        return true;
    }
    const context = contextFor(state, pairKey(from, to));
    const answeredVersion = context.answeredTopics?.[discussion.topic];
    const discussedVersion = context.discussedTopics?.[discussion.topic];
    const version = discussion.version ?? 0;
    if (discussion.question && answeredVersion !== undefined && version <= answeredVersion) {
        return false;
    }
    return context.topic !== discussion.topic || (discussedVersion !== undefined && version > discussedVersion);
}

export function discussionPriority(state: GameState, dialogue: DialogueLine) {
    const context = contextFor(state, pairKey(dialogue.from, dialogue.to));
    return Number(!!dialogue.discussion && !!context.topic &&
        Object.hasOwn(context.discussedTopics ?? {}, context.topic));
}

export function acceptsIntent(previous: SocialIntent, reply: SocialIntent) {
    return answers[previous]?.includes(reply) ?? false;
}
export function behaviorScore(behavior: SocialBehavior, respect: number, patience: number) {
    switch (behavior) {
        case 'warm': return (respect - 50) / 25;
        case 'firm': return (50 - respect) / 30;
        case 'ignore': return ((50 - respect) + (50 - patience)) / 30;
        case 'block': return ((20 - respect) + (50 - patience)) / 30;
        default: return 0;
    }
}

export function canUseIntent(state: GameState, dialogue: DialogueLine, player: string, reply: boolean) {
    if (!canDiscuss(state, dialogue, reply)) {
        return false;
    }
    const { intent, from, to } = dialogue;
    if (!intent) {
        return true;
    }
    const key = pairKey(from, to);
    const context = contextFor(state, key);
    if (reply) {
        return context.phase === 'awaiting' && context.lastAuthor === to &&
            context.expected?.includes(intent) === true;
    }
    if (context.phase === 'story' || context.phase === 'awaiting' ||
        (state.socialPause?.[key] ?? 0) > state.tick) {
        return false;
    }
    if (context.phase === 'closed') {
        return (from === player && intent === 'greet') ||
            (intent === 'introduce-contact' || intent === 'share-news');
    }
    const last = context.lastIntent;
    const byOther = context.lastAuthor === to;
    const provocation = state.occurred?.[key]?.['провокация'];
    switch (intent) {
        case 'greet':
            return context.phase === 'new';
        case 'identify':
            return !context.introduced.includes(to) &&
                (context.phase === 'new' || last === 'greet');
        case 'offend':
            return context.phase === 'open' && (
                (provocation !== undefined && state.tick - provocation <= 30 &&
                    provocation > (context.lastIntentAt.farewell ?? -1)) ||
                (byOther && (last === 'offend' || last === 'react-to-offense' || last === 'dispute'))
            );
        case 'apologize':
        case 'reconcile':
            return last === 'offend' || last === 'react-to-offense' || last === 'dispute' ||
                state.actors[from].memory.findLast((entry) =>
                    entry.peer === to && (entry.kind === 'спор' || entry.kind === 'помирились'),
                )?.kind === 'спор';
        case 'thank':
            return byOther && (last === 'opinion' || last === 'share-news' ||
                last === 'introduce-contact' || last === 'acknowledge');
        case 'resume':
            return last === 'wait' || context.endedBy === 'ignored';
        case 'status-question':
            return !!dialogue.discussion || (last !== 'status-answer' && last !== 'status-question') ||
                (context.lastMessage !== undefined && state.tick - context.lastMessage >= 180);
        case 'farewell':
        case 'wait':
            return context.phase === 'open';
        case 'dispute':
            return (byOther && last === 'share-news') ||
                Object.values(state.actors[from].beliefs).some((belief) => belief.source === to);
        case 'ask-about-person':
        case 'introduce-contact':
        case 'share-news':
        case 'ask-news':
        case 'help':
            return true;
        default:
            return false;
    }
}
