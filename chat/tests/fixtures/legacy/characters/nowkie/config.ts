import type { CharacterProfile } from '../../../../../src/engine/models/character.ts';
import { phrases } from './phrases.ts';
export const config = {
    name: 'Илья Новки',
    avatar: '🦎',
    contacts: [
        'itdStatus'
    ],
    traits: {
        curiosity: 55,
        sociability: 55,
        patience: 60,
    },
    relations: {},
    knowledge: [
        'verified'
    ],
    memories: [],
    voice: 'casual',
    phrases,
} satisfies CharacterProfile;
