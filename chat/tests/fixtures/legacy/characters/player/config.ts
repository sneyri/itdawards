import type { CharacterProfile } from '../../../../../src/engine/models/character.ts';
export const config = {
    name: 'Игрок',
    avatar: '🙂',
    contacts: [
        'paplin'
    ],
    traits: {
        curiosity: 55,
        sociability: 55,
        patience: 60,
    },
    relations: {},
    knowledge: [],
    memories: [],
    voice: 'casual',
} satisfies CharacterProfile;
