import type { CharacterProfile } from '../../../../../src/engine/models/character.ts';
import { phrases } from './phrases.ts';
export const config = {
    name: 'паплин',
    avatar: '🤡',
    contacts: [
        'itdStatus',
        'player',
        'vika'
    ],
    traits: {
        curiosity: 55,
        sociability: 55,
        patience: 60,
    },
    relations: {
        itdStatus: {
            respect: 100,
        },
    },
    knowledge: [],
    memories: [],
    voice: 'casual',
    phrases,
} satisfies CharacterProfile;
