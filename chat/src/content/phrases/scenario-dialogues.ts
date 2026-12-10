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
                                            replies: [
                                                {
                                                    text: 'Значит держи |\\ [giveContact: "aero"]'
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
            text: 'Слушай, а кто здесь самый популярный?',
            replies: [
                {
                    text: 'Статус',
                    replies: [
                        {
                            text: 'а можно ему написать?',
                            replies: [
                                {
                                    text: 'Ну пиши мне то чо |\\ [giveContact: "itdStatus"]'
                                }
                            ],
                        },
                    ],
                },
            ],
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
                            replies: [
                                {
                                    text: '😮',
                                    effects: {
                                        event: 'ktsuperWriteSneyrBecausePlayerIsLying'
                                    },
                                },
                            ],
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
                                                    text: 'Ща придумаю |\\ [wait: 20s] |\\ Не иди нахуй',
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
    itdStatusExtras: [
        {
            text: 'Привет! С кем тут в итд можно пообщатся?',
            replies: [
                {
                    text: 'Привет! Да много с кем. А ты кто?',
                    replies: [
                        {
                            text: 'Да познакомиться с кем нибудь хочу',
                            replies: [
                                {
                                    text: 'А понял |\\ Да на самом деле с кем угодно, все добрые |\\ можешь соне написать |\\ [giveContact: "dregrav"]',
                                },
                            ],
                        },
                        {
                            text: 'А тебе какая разница?',
                            replies: [
                                {
                                    text: 'ну ищи сам тогда'
                                }
                            ],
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
                    replies: [
                        {
                            text: 'Да давай',
                            replies: [
                                {
                                    text: '[giveContact: "nowkie"]'
                                }
                            ]
                        }
                    ],
                },
            ],
        },
    ],
    nowkie: [
        {
            text: 'Привет!',
            replies: [
                {
                    text: 'Пошел нахуй |\\ [block]'
                }
            ],
        },
    ],
    heroka: {
        text: 'Привет снейр попросил передать ему пламенный привет',
        replies: [
            {
                text: 'да ну',
                effects: {
                    event: 'herokaWriteSneyr'
                },
                replies: [
                    {
                        text: 'Можешь игрушку дать?',
                        replies: [
                            {
                                text: 'Дай подумать |\\ [wait: 5s] |\\ Тебе нужно написать зыске то что я ее очень люблю❤️',
                                replies: [
                                    {
                                        text: 'Давай контакт зыски',
                                        replies: [
                                            {
                                                text: '[giveContact: "zyska"]'
                                            }
                                        ],
                                    },
                                    {
                                        text: 'Почему вы такие однотипные задания даете😔',
                                        replies: [
                                            {
                                                text: 'Ты че зыску не уважаешь?',
                                                replies: [
                                                    {
                                                        text: 'Я даже не знаю кто она',
                                                        replies: [
                                                            {
                                                                text: 'Умри |\\ Пиши давай [giveContact: "zyska"]',
                                                            },
                                                        ],
                                                    },
                                                    {
                                                        text: 'Уважаю, но хочется что то интереснее',
                                                        replies: [
                                                            {
                                                                text: 'Давай ты будешь послушным песиком до конца ивента и выполнять все что я скажу',
                                                                replies: [
                                                                    {
                                                                        text: 'Ладно давай контакт зыски',
                                                                        replies: [
                                                                            {
                                                                                text: '😞 [giveContact: "zyska"]',
                                                                            },
                                                                        ],
                                                                    },
                                                                    {
                                                                        text: 'Давай',
                                                                        replies: [
                                                                            {
                                                                                text: 'Молодец |\\ первая задача передай зыске то что я ее очень люблю❤️❤️❤️',
                                                                                effects: {
                                                                                    memory: 'playerIsPuppy',
                                                                                },
                                                                                replies: [
                                                                                    {
                                                                                        text: 'Так не честно',
                                                                                        replies: [
                                                                                            {
                                                                                                text: '😊 [giveContact: "zyska"]',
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
                            },
                        ],
                    },
                ],
            },
        ],
    },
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
};
