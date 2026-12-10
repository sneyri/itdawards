import { compileDialogues } from '../engine/dialogues/compile.ts';
import type { WinterConfig } from './scenarios/winter-rules.ts';
import { config as paplin } from './characters/paplin/config.ts';
import { config as player } from './characters/player/config.ts';
import { playerDialogue } from './characters/player/dialogues.ts';
import { paplinDialogue } from './characters/paplin/dialogues.ts';
import { config as sneyr } from './characters/sneyr/config.ts';
import { sneyrDialogue } from './characters/sneyr/dialogues.ts';
import { winterEvent } from './scenarios/winter.ts';
import { characterNodes } from './phrases/character-nodes.ts';
import { createCharacterProfile } from '../engine/models/character.ts';
import { roster } from './characters/roster.ts';
import { npcDialogueNodes } from './phrases/npc-dialogues.ts';
export function winterConfig(_testPaplinVoice = false): WinterConfig {
    const npc = {
        paplin,
        sneyr,
        shurik: createCharacterProfile('Валерий Шурик', '💅'),
        ksani: roster.ksani,
        itdStatus: roster.itdStatus,
        aero: roster.aero,
        heroka: {
            ...roster.heroka,
            contacts: [...roster.heroka.contacts, 'sneyr', 'zyska'],
        },
        ktsuper: {
            ...roster.ktsuper,
            contacts: [...roster.ktsuper.contacts, 'sneyr'],
        },
        nowkie: roster.nowkie,
        zyska: {
            ...roster.zyska,
            contacts: [...roster.zyska.contacts, 'heroka'],
        },
        dregrav: roster.dregrav,
        alya: roster.alya,
        olesok: roster.olesok,
        meok: roster.meok,
        romanPletnev: roster.romanPletnev,
        druzhyashka: roster.druzhyashka,
    };
    const ids = Object.keys(npc);
    const characters = {
        ...Object.fromEntries(Object.entries(npc).map(([id, profile], index) => [
            id,
            {
                ...profile,
                contacts: [...new Set([
                    ...profile.contacts.filter((contact) => ids.includes(contact)),
                    ids[(index + 1) % ids.length],
                ])],
            },
        ])),
        player: {
            ...player,
            contacts: ['paplin'],
        },
    };
    const config = structuredClone({
        ...winterEvent,
        authoredSocialOnly: true,
        toys: winterEvent.toys,
        people: characters,
        nodes: {
            ...compileDialogues(
                {
                    paplin: paplinDialogue,
                    sneyr: sneyrDialogue,
                    player: playerDialogue,
                },
                winterEvent.player,
                Object.keys(characters),
            ),
            ...characterNodes(characters, winterEvent.player),
            ...npcDialogueNodes(winterEvent.player, Object.keys(characters)),
        },
    });
    return config;
}
