import type { CharacterPhrases } from './phrases.ts';
export type Metric = 'respect' | 'trust' | 'affinity';
export type Relation = Record<Metric, number>;
export type Trait = 'curiosity' | 'sociability' | 'patience';
export interface CharacterProfile {
    phrases?: CharacterPhrases;
    name: string;
    avatar: string;
    contacts: string[];
    traits: Record<Trait, number>;
    relations: Record<string, Partial<Relation>>;
    knowledge: string[];
    memories: {
        kind: string;
        peer: string;
    }[];
    voice: 'casual' | 'formal' | 'warm';
}
export interface Belief {
    fact: string;
    source: string;
    origin: string;
    tick: number;
}
export interface CharacterState {
    contacts: string[];
    relations: Record<string, Relation>;
    beliefs: Record<string, Belief>;
    memory: {
        kind: string;
        peer: string;
        tick: number;
    }[];
    energy: number;
    mood: number;
    goal: string;
    reason: string;
    ready: number;
}
export const bound = (n: number) => Math.max(0, Math.min(100, n));
export function createCharacterProfile(name: string, avatar = '🙂'): CharacterProfile {
    return {
        name,
        avatar,
        contacts: [],
        traits: {
            curiosity: 55,
            sociability: 55,
            patience: 60,
        },
        relations: {},
        knowledge: [],
        memories: [],
        voice: 'casual',
    };
}
