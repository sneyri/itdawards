import { compileDialogues } from '../engine/dialogues/compile.ts'
import type { GameConfig } from '../engine/models/game-config.ts'
import { characters } from './characters.ts'
import { paplinDialogue } from './dialogues/paplin.ts'
import { itdStatusDialogue } from './dialogues/itdStatus.ts'
import { nowkieDialogue } from './dialogues/nowkie.ts'
import { playerDialogue } from './dialogues/player.ts'
import { vikaDialogue } from './dialogues/vika.ts'
import { winterEvent } from './scenarios/winter.ts'

export function winterConfig(): GameConfig {
    const dialogues = {
        paplin: paplinDialogue,
        itdStatus: itdStatusDialogue,
        nowkie: nowkieDialogue,
        player: playerDialogue,
        vika: vikaDialogue,
    }
    return structuredClone({
        ...winterEvent,
        people: characters,
        nodes: compileDialogues(dialogues, winterEvent.player, Object.keys(characters)),
    })
}
