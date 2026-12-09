import { compileDialogues } from '../../../src/engine/dialogues/compile.ts';
import type { WinterConfig } from '../../../src/content/scenarios/winter-rules.ts';
import { config as paplin } from './characters/paplin/config.ts';
import { config as itdStatus } from './characters/itdStatus/config.ts';
import { config as nowkie } from './characters/nowkie/config.ts';
import { config as player } from './characters/player/config.ts';
import { config as vika } from './characters/vika/config.ts';
import { paplinDialogue } from './characters/paplin/dialogues.ts';
import { itdStatusDialogue } from './characters/itdStatus/dialogues.ts';
import { nowkieDialogue } from './characters/nowkie/dialogues.ts';
import { playerDialogue } from './characters/player/dialogues.ts';
import { vikaDialogue } from './characters/vika/dialogues.ts';
import { winterEvent } from './scenarios/winter.ts';
export function winterConfig(): WinterConfig {
    const characters = {
        paplin,
        itdStatus,
        nowkie,
        player,
        vika,
    };
    const dialogues = {
        paplin: paplinDialogue,
        itdStatus: itdStatusDialogue,
        nowkie: nowkieDialogue,
        player: playerDialogue,
        vika: vikaDialogue,
    };
    return structuredClone({
        ...winterEvent,
        people: characters,
        nodes: compileDialogues(dialogues, winterEvent.player, Object.keys(characters)),
    });
}
