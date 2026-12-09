import type { CharacterProfile } from '../../../../../src/engine/models/character.ts';
import { phrases } from './phrases.ts';
export const config = {
    name: 'Вика Вилка',
    avatar: '🧌',
    contacts: [
        'paplin',
        'itdStatus'
    ],
    traits: {
        curiosity: 75,
        sociability: 78,
        patience: 35,
    },
    relations: {},
    knowledge: [
        'rumor'
    ],
    memories: [],
    voice: 'warm',
    phrases,
} satisfies CharacterProfile;
