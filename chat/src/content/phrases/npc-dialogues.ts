import { compileDialogues } from '../../engine/dialogues/compile.ts';
import type { DialogueCatalog } from '../../engine/models/dialogue.ts';

// Связующие сцены из сценария. Они запускаются событиями, а не случайными разговорами.
const npcDialogues: Record<string, DialogueCatalog> = {
    ktsuper: {
        writeKtsuperBecausePlayerHuesos: {
            from: 'sneyr',
            text: 'Привет',
            when: { requires: { event: 'writeKtsuperBecausePlayerHuesos' } },
            replies: [{ text: 'Привет', replies: [{ text: 'Короче меня тип один заебал |\\ я не обиделся |\\ но хочу прикол устроить |\\ напиши ему то что его забанят сейчас [giveContact: "player"]', replies: [{ text: 'ладно😔' }] }] }],
        },
    },
    player: {
        ktsuperThreat: {
            from: 'ktsuper',
            text: 'Мне тут передали то что ты снейра обидел |\\ все, забанят тебя',
            when: { requires: { event: 'writeKtsuperBecausePlayerHuesos' } },
            replies: [
                { text: 'А можно прощения попросить?', replies: [{ text: 'Сейчас спрошу', effects: { event: 'ktsuperAskSneyr' } }] },
                { text: 'Ну и хуй с ним' },
            ],
        },
    },
    sneyr: {
        ktsuperAskSneyr: {
            from: 'ktsuper',
            text: 'Он прощения просит',
            when: { requires: { event: 'ktsuperAskSneyr' } },
            replies: [{ text: 'Ладно прощу гада [unblock: "player"]', replies: [{ text: 'Ну ладно прощу тебя', replies: [{ text: 'ооо спасибо!', replies: [{ text: 'а не я передумал [block]' }] }] }] }],
        },
    },
    heroka: {
        herokaWriteSneyr: {
            from: 'heroka',
            text: 'Пламенный привет👋👋👋',
            when: { requires: { event: 'herokaWriteSneyr' } },
            replies: [{ text: '❤️❤️❤️', effects: { event: 'WritePlayerBecauseHeMolodec' }, replies: [{ text: 'давай я тебе денег на булочку скину |\\ [wait: 20s] |\\ Ну не хочешь не надо', replies: [{ text: 'ЭЭЭЭ ПОГОДИ СХУЯЛИ' }] }] }],
        },
    },
    zyska: {
        writeHerokaBecauseSheTheBest: {
            from: 'zyska',
            text: 'Херока я тоже тебя сильно люблю❤️❤️❤️',
            when: { requires: { event: 'WriteHerokaBecauseSheTheBest' } },
            replies: [{ text: 'Давай целоваться ❤️❤️❤️', effects: { event: 'SendToyToPlayer' } }],
        },
    },
};

export function npcDialogueNodes(playerId: string, characterIds: string[]) {
    return compileDialogues(npcDialogues, playerId, characterIds);
}
