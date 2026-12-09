// Сюжетные ветки из сценария новогоднего ивента.
export const scenarioCharacterDialogues = {
    sneyrExtras: [
        {
            text: 'Можешь дать какой нибудь контакт?',
            replies: [
                {
                    text: 'Какой хочешь?',
                    replies: [
                        {
                            text: 'Кто может дать игрушку',
                            replies: [
                                {
                                    text: 'хммм |\\ Никиту аэро знаешь?',
                                    replies: [
                                        {
                                            text: 'Нет',
                                            replies: [{ text: 'Значит держи |\\ [giveContact: "aero"]' }],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
        {
            text: 'Слушай, а кто здесь самый популярный?',
            replies: [
                {
                    text: 'Статус',
                    replies: [
                        {
                            text: 'а можно ему написать?',
                            replies: [{ text: 'Ну пиши мне то чо |\\ [giveContact: "itdStatus"]' }],
                        },
                    ],
                },
            ],
        },
        {
            text: 'Ну ладно прощу тебя',
            replies: [{ text: 'ооо спасибо!', replies: [{ text: 'а не я передумал |\\ [block]' }] }],
        },
    ],
    ktsuper: [
        {
            text: 'Привет! Мне снейр сказал тебе написать',
            replies: [
                {
                    text: 'Привет! А зачем?',
                    replies: [
                        {
                            text: 'Он сказал то что ты тут главная мразь',
                            replies: [{ text: '😮' }],
                        },
                        {
                            text: 'Ты можешь игрушку дать?',
                            replies: [
                                {
                                    text: 'Ну просто так нет',
                                    replies: [
                                        {
                                            text: 'а что я могу сделать?',
                                            replies: [
                                                {
                                                    text: 'Ща придумаю',
                                                    replies: [{ text: 'Не иди нахуй |\\ [wait: 20s]' }],
                                                },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
        {
            text: 'Мне тут передали то что ты снейра обидел |\\ все, забанят тебя',
            replies: [
                {
                    text: 'А можно прощения попросить?',
                    replies: [{ text: 'Сейчас спрошу' }],
                },
                { text: 'Ну и хуй с ним' },
            ],
        },
    ],
    itdStatusExtras: [
        {
            text: 'Привет! С кем тут в итд можно пообщатся?',
            replies: [
                {
                    text: 'Привет! Да много с кем. А ты кто?',
                    replies: [
                        {
                            text: 'Да познакомиться с кем нибудь хочу',
                            replies: [{ text: 'А понял |\\ Да на самом деле с кем угодно, все добрые |\\ можешь соне написать |\\ [giveContact: "dregrav"]' }],
                        },
                        {
                            text: 'А тебе какая разница?',
                            replies: [{ text: 'ну ищи сам тогда' }],
                        },
                    ],
                },
            ],
        },
        {
            text: 'Слушай а можешь с новки познакомить?',
            replies: [
                {
                    text: '[стикер] |\\ Могу ток контакт дать |\\ А вот знакомится сам будешь)',
                    replies: [{ text: 'Да давай', replies: [{ text: '[giveContact: "nowkie"]' }] }],
                },
            ],
        },
    ],
    nowkie: [
        {
            text: 'Привет!',
            replies: [{ text: 'Пошел нахуй |\\ [block]' }],
        },
    ],
    heroka: [
        {
            text: 'Спасибо😊',
            replies: [{ text: '[giveToy: "herokaToy"]' }],
        },
        {
            text: 'Пламенный привет👋👋👋',
            replies: [{ text: '❤️❤️❤️', effects: { event: 'WriteHerokaBecauseSheTheBest' } }],
        },
        {
            text: 'Привет снейр попросил передать ему пламенный привет',
            replies: [
                {
                    text: 'да ну',
                    effects: { event: 'herokaWriteSneyr' },
                    replies: [
                        {
                            text: 'Можешь игрушку дать?',
                            replies: [
                                {
                                    text: 'Дай подумать',
                                    replies: [
                                        {
                                            text: 'Тебе нужно написать зыске то что я ее очень люблю❤️',
                                            replies: [
                                                {
                                                    text: 'Давай контакт зыски',
                                                    replies: [{ text: '[giveContact: "zyska"]' }],
                                                },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
    aero: [
        {
            text: 'Привет! Можешь дать игрушку?',
            replies: [
                {
                    text: 'Привет |\\ а ты кто?',
                    replies: [
                        {
                            text: 'Я от снейра, он дал твой контакт',
                            replies: [
                                {
                                    text: 'Понял |\\ Я ща думаю над какой бы прикол сделать |\\ если можешь накидай идейки',
                                    replies: [
                                        {
                                            text: 'То есть кинуть идею прикола?',
                                            replies: [
                                                {
                                                    text: 'Да',
                                                    replies: [
                                                        {
                                                            text: '[поле для ввода. После ввода запрос к БД по адресу /api/aeroidea/]',
                                                            replies: [
                                                                {
                                                                    text: 'О, спасибо |\\ держи |\\ [giveToy: "aeroToy"]',
                                                                },
                                                            ],
                                                        },
                                                    ],
                                                },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
    zyska: [
        {
            text: 'Привет',
            replies: [{ text: 'Херока я тоже тебя сильно люблю❤️❤️❤️' }],
        },
    ],
};
