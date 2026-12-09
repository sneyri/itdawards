import type { CharacterProfile } from '../../../engine/models/character.ts';
import { phrases } from './phrases.ts';
export const config = {
    name: 'паплин',
    avatar: '🤡',
    contacts: [
        'sneyr'
    ],
    traits: {
        curiosity: 55,
        sociability: 55,
        patience: 60,
    },
    relations: {
        player: {
            trust: 50,
            respect: 50,
            affinity: 50,
        },
    },
    knowledge: [],
    memories: [],
    voice: 'casual',
    phrases,
} satisfies CharacterProfile;
