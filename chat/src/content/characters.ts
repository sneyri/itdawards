import type { CharacterProfile } from '../engine/models/character.ts'

export const characters = {
    paplin: {
        name: 'паплин',
        avatar: '🤡',
        contacts: ['itdStatus', 'player', 'vika'],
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
    },
    itdStatus: {
        name: 'ИТД STATUS | Новости и баги',
        avatar: '👽',
        contacts: ['nowkie', 'paplin', 'vika'],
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
        knowledge: ['verified'],
        memories: [],
        voice: 'formal',
    },
    nowkie: {
        name: 'Илья Новки',
        avatar: '🦎',
        contacts: ['itdStatus'],
        traits: {
            curiosity: 55,
            sociability: 55,
            patience: 60,
        },
        relations: {},
        knowledge: ['verified'],
        memories: [],
        voice: 'casual',
    },
    player: {
        name: 'Игрок',
        avatar: '🙂',
        contacts: ['paplin'],
        traits: {
            curiosity: 55,
            sociability: 55,
            patience: 60,
        },
        relations: {},
        knowledge: [],
        memories: [],
        voice: 'casual',
    },
    vika: {
        name: 'Вика Вилка',
        avatar: '🧌',
        contacts: ['paplin', 'itdStatus'],
        traits: {
            curiosity: 75,
            sociability: 78,
            patience: 35,
        },
        relations: {},
        knowledge: ['rumor'],
        memories: [],
        voice: 'warm',
    },
} satisfies Record<string, CharacterProfile>
