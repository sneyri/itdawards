import type { DialogueCatalog } from '../../../engine/models/dialogue.ts';

export const sneyrDialogue = {
    greet: {
        socialIntent: 'приветствие',
        dialogueGroup: 'sneyr-event-introduction',
        text: 'Привет!',
        from: 'player',
        theme: 'Приветствие',
        replies: [
            {
                text: 'Здарова',
                replies: [
                    {
                        text: 'Мне паплин сказал то что ты можешь про ивент рассказать.',
                        replies: [
                            {
                                text: 'Так але в самом ивенте все написано',
                                replies: [
                                    {
                                        text: 'Я ничего не понял',
                                        replies: [
                                            {
                                                text: 'бля ща |\\ [wait 5s] |\\ Короче лень объяснять держи |\\ подарок на новый год [giveToy: "sneyrToy"]',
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
    demand: {
        dialogueGroup: 'sneyr-event-introduction',
        text: 'Объясни что за ивент.',
        from: 'player',
        theme: 'Приветствие',
        effects: {
            respect: -5,
        },
        replies: [
            {
                text: 'ты кто',
                replies: [
                    {
                        text: 'какая разница?',
                        effects: {
                            respect: -10,
                        },
                        replies: [
                            {
                                text: '[ignore]',
                                replies: [
                                    {
                                        text: 'Ау?',
                                        replies: [
                                            {
                                                text: 'Собирать игрушки',
                                                replies: [
                                                    {
                                                        text: 'А дашь игрушку?',
                                                        replies: [
                                                            {
                                                                text: 'Думаю нет',
                                                                replies: [
                                                                    {
                                                                        text: 'А если пожалуйста',
                                                                        replies: [
                                                                            {
                                                                                text: 'Не ну это все меняет [giveToy: "sneyrToy"]',
                                                                            },
                                                                        ],
                                                                    },
                                                                    {
                                                                        text: 'Гандон',
                                                                        replies: [
                                                                            {
                                                                                text: 'ЭЙ |\\ не обижай меня |\\ нюхайхуй',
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
                    {
                        text: 'Я тут новенький',
                        replies: [
                            {
                                text: 'аааа |\\ Так бы и сказал |\\ Короч игрушки надо собирать',
                                replies: [
                                    {
                                        text: 'Ебать так я это и так знаю',
                                        replies: [
                                            {
                                                text: 'Ну а че еще тебе сказать надо? |\\ Это весь ивент',
                                                replies: [
                                                    {
                                                        text: 'Дашь игрушку?',
                                                        replies: [
                                                            {
                                                                text: 'Седня не',
                                                                replies: [
                                                                    {
                                                                        text: 'Да бля почему?',
                                                                        effects: {
                                                                            respect: -10,
                                                                        },
                                                                        replies: [
                                                                            {
                                                                                text: 'Бро отъебись',
                                                                                replies: [
                                                                                    {
                                                                                        text: 'Ну и иди нахуй',
                                                                                        effects: {
                                                                                            respect: -30,
                                                                                        },
                                                                                        replies: [
                                                                                            {
                                                                                                text: '[block]',
                                                                                                effects: { event: 'writeKtsuperBecausePlayerHuesos' },
                                                                                            },
                                                                                        ],
                                                                                    },
                                                                                ],
                                                                            },
                                                                        ],
                                                                    },
                                                                    {
                                                                        text: 'А если пожалуйста?',
                                                                        replies: [
                                                                            {
                                                                                text: 'Не ну это все меняет [giveToy: "sneyrToy"]',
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
                                        text: 'Ааа. А можешь какую то игрушку дать?',
                                        replies: [
                                            {
                                                text: 'А что ты готов за нее сделать?',
                                                replies: [
                                                    {
                                                        text: 'Ахуеть за игрушки что то надо делать?',
                                                        replies: [
                                                            {
                                                                text: 'нуууу |\\ вообще нет |\\ но мне не хочется отдавать за респект',
                                                                replies: [
                                                                    {
                                                                        text: 'Окей, что предложишь?',
                                                                        replies: [
                                                                            'chess'
                                                                        ],
                                                                    },
                                                                ],
                                                            },
                                                        ],
                                                    },
                                                    {
                                                        text: 'Ну а что предложишь?',
                                                        replies: [
                                                            {
                                                                text: 'хммм |\\ [wait: 5s] |\\ Ща в шахматы доиграю, напиши пока ктсуперу [giveContact: "ktsuper"] |\\ [wait: 30s] |\\ БЛЯЯ |\\ проебал |\\ короче держи игрушку [giveToy: "sneyrToy"] |\\ [wait: 2s] |\\ Но тебе надо попросить хероку передать мне пламенный привет |\\ Смотри мне я проверю [giveContact: "heroka"]',
                                                                id: 'chess',
                                                                replies: [
                                                                    {
                                                                        text: 'Спасибо',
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
} satisfies DialogueCatalog;
