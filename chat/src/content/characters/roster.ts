import { createCharacterProfile } from '../../engine/models/character.ts';
import type { CharacterProfile } from '../../engine/models/character.ts';
import { line } from '../../engine/models/dialogue.ts';
import type { DialogueLine } from '../../engine/models/dialogue.ts';
import { paplinGreetingEvent } from './paplin/dialogues.ts';
import { voice } from './paplin/sneyr-voice-lines.ts';

// Имена и аватары из chat/USERS.md. Реплики и сюжет подключаются отдельно.
const users = {
    heroka: ['херока', '👩‍❤️‍💋‍👩'],
    ktsuper: ['ктсупер', '🙃'],
    nowkie: ['новки', '🦎'],
    aero: ['никита аэро', '🛩️'],
    dregrav: ['dregrav', '🙄'],
    vika: ['Вика Вилка', '🧌'],
    alya: ['аля', '🐻‍❄️'],
    olesok: ['OlesOk', '🍪'],
    itdStatus: ['ИТД STATUS | Новости и баги', '👽'],
    meok: ['меок', '🎱'],
    romanPletnev: ['Роман Плетнев Евгеньевич', '♐'],
    druzhyashka: ['друзьяшка', '🚨'],
    ksani: ['ксани', '💩'],
    usySema: ['Усы Сэма', '🫠'],
    patato: ['patato', '🧌'],
    zyska: ['зыска', '🫦'],
    angelKrovi: ['Ангел крови', '😈'],
    yaponkaVich: ['японка вич', '💀'],
    tihayaToska: ['тихая тоска', '👻'],
    gatosich: ['Gatosich', '🐸'],
    ebashev: ['ебашев', '🤠'],
} as const;

export const roster = Object.fromEntries(
    Object.entries(users).map(([id, [name, avatar]]) => [id, createCharacterProfile(name, avatar)]),
);

export function rosterVoiceNodes(player: string, people: Record<string, CharacterProfile>) {
    const nodes: Record<string, DialogueLine> = {};
    for (const [id, profile] of Object.entries(people)) {
        if (id === player || id === 'paplin') {
            continue;
        }
        for (const target of profile.contacts) {
            if (target === player) {
                continue;
            }
            const root = 'incoming/roster/' + id + '/' + target;
            const answer = root + '/answer';
            const about = (text: string) => text.replaceAll('{target}', people[target].name);
            nodes[root] = line(player, id, about(voice.knowPerson[0]), {
                root: true,
                next: [answer],
                intent: 'ask-about-person',
                discussion: { topic: 'person:' + target, question: true, version: 1 },
                when: {
                    playerSocialEvent: paplinGreetingEvent,
                    requires: { contact: target, by: 'recipient' },
                },
            });
            nodes[answer] = line(id, player, about(voice.positive[0]), {
                intent: 'opinion',
            });
        }
    }
    return nodes;
}
