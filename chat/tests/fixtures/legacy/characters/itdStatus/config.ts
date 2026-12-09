import type { CharacterProfile } from '../../../../../src/engine/models/character.ts';
import { phrases } from './phrases.ts';
export const config = {
    name: 'ИТД STATUS | Новости и баги',
    avatar: '👽',
    contacts: [
        'nowkie',
        'paplin',
        'vika'
    ],
    traits: {
        curiosity: 55,
        sociability: 55,
        patience: 60,
    },
    relations: {
        paplin: {
            respect: 80,
        },
        nowkie: {
            respect: 0,
        },
        vika: {
            trust: 30,
            affinity: 35,
        },
    },
    knowledge: [
        'verified'
    ],
    memories: [],
    voice: 'formal',
    phrases,
} satisfies CharacterProfile;
