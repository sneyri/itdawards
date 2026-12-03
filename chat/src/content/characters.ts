import type { CharacterConfig } from '../engine/types.ts'
import { paplinDialogue } from './dialogues/paplin.ts'
import { playerDialogue } from './dialogues/player.ts'
import { itdStatusDialogue } from './dialogues/itdStatus.ts'
import { nowkieDialogue } from './dialogues/nowkie.ts'

export interface CharacterAppearance {
    avatar?: string
    badges?: readonly { icon: string; label: string }[]
    verified?: boolean
}

type ChatCharacterConfig = CharacterConfig & CharacterAppearance

export const characters = {
    paplin: {
        name: "паплин",
        avatar: '🤡',
        friendliness: 100,
        relations: {
            itdStatus: {
                respect: 100,
            },
        },
        contacts: ['itdStatus'], 
        dialogues: paplinDialogue
    },
    itdStatus: {
        name: "ИТД STATUS | Новости и баги",
        avatar: '👽',
        badges: [{ icon: '📣', label: 'Новости ИТД' }],
        relations: {
            paplin: {
                respect: 80
            },
            nowkie: {
                respect: 0
            }
        },
        contacts: ['nowkie'],
        dialogues: itdStatusDialogue,
    },
    nowkie: {
        name: "Илья Новки",
        avatar: '🦎',
        dialogues: nowkieDialogue,
        relations: {},
    },
    player: {
        name: "Игрок",
        avatar: '🙂',
        isPlayer: true,
        contacts: ['paplin'],
        relations: {},
        dialogues: playerDialogue
    }
} satisfies Record<string, ChatCharacterConfig>
