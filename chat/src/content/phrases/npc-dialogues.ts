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
        sneyrWritePlayerWatafuckReally: {
            from: 'sneyr',
            text: 'Слышь меченый |\\ Я с тобой в игры не буду играть |\\ как говорится рука об руку |\\ клин клином вышибает |\\ а бля иди нахуй короч',
            when: { requires: { event: 'sneyrWritePlayerWatafuckReally', peer: 'ktsuper' } },
            replies: [
                {
                    text: 'Что случилось?',
                    replies: [{
                        text: 'Мне тут птичка напела |\\ сказала то что ты тут слухи плохие распространяешь',
                        replies: [
                            {
                                text: 'Я ничего не делал всмысле',
                                replies: [{
                                    text: 'ктсуперу писал?',
                                    replies: [
                                        { text: 'нет', effects: { trust: -10 }, replies: [{ text: 'хм |\\ ах ты пиздабол' }] },
                                        {
                                            text: 'да',
                                            replies: [{
                                                text: 'выводы сам делай',
                                                replies: [
                                                    { text: 'прости пожалуйста', replies: [{ text: 'Жалко у пчелки' }] },
                                                    { text: 'Я больше так не буду', replies: [{ text: '[ignore]' }] },
                                                ],
                                            }],
                                        },
                                    ],
                                }],
                            },
                            {
                                text: 'Прости пж',
                                replies: [{ text: 'А зачем ты вообще это сделал', replies: [
                                    { text: 'хз', replies: [{ text: 'ты че ебень' }] },
                                ] }],
                            },
                        ],
                    }],
                },
                { text: 'Прости пж что подставил тебя...', replies: [{ text: 'Нет🫵🫵🫵🫵🫵' }] },
            ],
        },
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
        ktsuperWriteSneyrBecausePlayerIsLying: {
            from: 'ktsuper',
            text: 'Слышь',
            when: { requires: { event: 'ktsuperWriteSneyrBecausePlayerIsLying', peer: 'player' } },
            replies: [{
                text: 'Да',
                replies: [{
                    text: 'Мне тут какой то тип пишет |\\ говорит то что ты меня мразью назвал',
                    replies: [{
                        text: 'Пиздабол',
                        replies: [{
                            text: 'Да я верю тебе, просто донес информацию',
                            replies: [{
                                text: 'связь✊',
                                effects: { event: 'sneyrWritePlayerWatafuckReally', respect: -20 },
                            }],
                        }],
                    }],
                }],
            }],
        },
        ktsuperAskSneyr: {
            from: 'ktsuper',
            text: 'Он прощения просит',
            when: { requires: { event: 'ktsuperAskSneyr' } },
            replies: [{ text: 'Ладно прощу гада [unblock: "player"]', replies: [{ text: 'Ну ладно прощу тебя', replies: [{ text: 'ооо спасибо!', replies: [{ text: 'а не я передумал [block]' }] }] }] }],
        },
        herokaWriteSneyr: {
            from: 'heroka',
            text: 'Пламенный привет👋👋👋',
            when: { requires: { event: 'herokaWriteSneyr' } },
            replies: [{ text: '❤️❤️❤️', effects: { event: 'WritePlayerBecauseHeMolodec' }, replies: [{ text: 'давай я тебе денег на булочку скину |\\ [wait: 20s] |\\ Ну не хочешь не надо', replies: [{ text: 'ЭЭЭЭ ПОГОДИ СХУЯЛИ' }] }] }],
        },
    },
    heroka: {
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
