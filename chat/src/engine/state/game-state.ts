import type { CharacterState } from '../models/character.ts';
import type { DialogueLine, Discussion, TalkPhase } from '../models/dialogue.ts';
import type { SocialIntent } from '../models/social-intent.ts';
import type { GameConfig } from '../models/game-config.ts';
import type { HistoryMessage } from '../models/message.ts';
import type { ScenarioRules } from '../models/scenario.ts';
import type { MessagePart } from '../dialogues/message-format.ts';

export interface Conversation {
    story?: boolean;
    rootId?: string;
    discussion?: Discussion;
    pending?: { dialogue: DialogueLine;
        id?: string;
        parts: MessagePart[];
        answersQuestion?: boolean;
        announced?: boolean };
    suspended?: {
        next: string[];
        theme: string;
    }[];
    trail?: string[];
    from: string;
    to: string;
    theme: string;
    next: string[];
    due: number;
    phase: 'read' | 'online' | 'wait' | 'type' | 'idle';
    revision: number;
}
export interface GameState {
    blocked?: Record<string, true>;
    dialogues?: Record<string, Record<string, 'active' | 'complete'>>;
    socialPause?: Record<string, number>;
    communication?: Record<string, CommunicationContext>;
    visited?: Record<string, Record<string, true>>;
    occurred?: Record<string, Record<string, number>>;
    tick: number;
    seed: number;
    seq: number;
    start: number;
    actors: Record<string, CharacterState>;
    pairs: Record<string, Conversation>;
    used: Record<string, boolean>;
    generated: Record<string, DialogueLine>;
    logs: Record<string, HistoryMessage[]>;
    events: string[];
    scenario: Record<string, unknown>;
}
export interface CommunicationContext {
    phase: TalkPhase;
    lastIntent?: SocialIntent;
    lastAuthor?: string;
    expected?: SocialIntent[];
    topic?: string;
    answeredTopics?: Record<string, number>;
    discussedTopics?: Record<string, number>;
    introduced: string[];
    endedBy?: 'farewell' | 'blocked' | 'story-complete' | 'ignored';
    lastMessage?: number;
    lastIntentAt: Partial<Record<SocialIntent, number>>;
}

export function contextFor(state: GameState, key: string): CommunicationContext {
    return state.communication?.[key] ?? { phase: 'new', introduced: [], lastIntentAt: {} };
}
export function pairKey(firstId: string, secondId: string) {
    return JSON.stringify([
        firstId,
        secondId
    ].sort());
}
export function loadState(
    config: GameConfig,
    seed: number,
    start: number,
    scenario: ScenarioRules,
    saved?: string,
): GameState {
    if (!saved) {
        return createInitialState(config, seed, start);
    }
    const record = JSON.parse(saved);
    const validFormat =
        record?.format === 1 && record.state && typeof record.signature === 'string';
    if (!validFormat) {
        throw Error('Некорректный формат сохранения');
    }
    if (record.signature !== configSignature(config) && record.signature !== JSON.stringify(config)) {
        const previousConfig = JSON.parse(record.signature);
        const sameConfig = canonicalJson(previousConfig) === canonicalJson(config);
        if (!sameConfig && !scenario.matchesPreviousConfig?.(previousConfig)) {
            throw Error('Сохранение относится к другой редакции игры');
        }
    }
    const state: GameState = record.state;
    state.scenario ??= {};
    return state;
}
export function configSignature(config: GameConfig) {
    const serialized = JSON.stringify(config);
    let first = 2166136261;
    let second = 5381;
    for (let index = 0; index < serialized.length; index++) {
        const code = serialized.charCodeAt(index);
        first = Math.imul(first ^ code, 16777619);
        second = Math.imul(second, 33) ^ code;
    }
    return JSON.stringify([serialized.length, first >>> 0, second >>> 0]);
}
export function canonicalJson(value: unknown): string {
    // Порядок ключей после переноса файлов может отличаться. Порядок ответов в массивах значим.
    return JSON.stringify(value, (_key, item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
            return item;
        }
        const entries = Object.keys(item)
            .sort()
            .map((key) => [
                key,
                item[key]
            ]);
        return Object.fromEntries(entries);
    });
}
function createInitialState(config: GameConfig, seed: number, start: number): GameState {
    const actors: GameState['actors'] = {};
    for (const [
        characterId,
        profile
    ] of Object.entries(config.people)) {
        const relations: CharacterState['relations'] = {};
        for (const peerId of Object.keys(config.people)) {
            if (peerId !== characterId) {
                relations[peerId] = {
                    respect: 50,
                    trust: 50,
                    affinity: 50,
                    ...profile.relations[peerId],
                };
            }
        }
        const beliefs: CharacterState['beliefs'] = {};
        for (const factId of profile.knowledge) {
            const topic = config.facts[factId].topic;
            beliefs[topic] = {
                fact: factId,
                source: characterId,
                origin: characterId,
                tick: 0,
            };
        }
        actors[characterId] = {
            contacts: [
                ...profile.contacts
            ],
            relations,
            beliefs,
            energy: 75,
            mood: 55,
            goal: 'Отдых',
            reason: 'Начало вечера',
            ready: 5,
            memory: profile.memories.map((memory) => ({
                ...memory,
                tick: 0,
            })),
        };
    }
    return {
        actors,
        tick: 0,
        seed,
        seq: 0,
        start,
        pairs: {},
        logs: {},
        used: {},
        generated: {},
        events: [],
        scenario: {},
    };
}
export function roll(state: GameState) {
    state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
    return state.seed / 4294967296;
}
export function note(state: GameState, message: string) {
    state.events.push(state.tick + ' · ' + message);
    if (state.events.length > 160) {
        state.events.shift();
    }
}
export function expireFacts(config: GameConfig, state: GameState) {
    for (const character of Object.values(state.actors)) {
        for (const [
            topic,
            belief
        ] of Object.entries(character.beliefs)) {
            const expiresAt = config.facts[belief.fact].expiresAt;
            if (expiresAt !== undefined && state.tick >= expiresAt) {
                delete character.beliefs[topic];
            }
        }
    }
}
