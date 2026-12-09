import type { DialogueCatalog } from '../../../engine/models/dialogue.ts';

export const paplinGreetingEvent = 'paplinGreetingWithPlayer';

export const paplinDialogue = {
    intro: {
        socialIntent: 'приветствие',
        text: 'Привет',
        from: 'player',
        theme: 'Интро',
        replies: [
            {
                text: 'ку!',
                replies: [
                    {
                        text: 'А можешь рассказать что вообще ща происходит в итд?',
                        replies: [
                            {
                                text: 'Ты про новогодний ивент? |\\ я сам не знаю, хахахах |\\ Какие то игрушки надо собирать для елки',
                                replies: [
                                    {
                                        text: 'А что за игрушки?',
                                        replies: [
                                            {
                                                text: 'Хз |\\ Я что то потыкал и получил игрушку какую то',
                                                replies: [
                                                    {
                                                        text: 'А ты можешь пж мне ее дать?',
                                                        replies: [
                                                            {
                                                        text: 'расскажи шутку и я дам |\\ игрушку',
                                                        replies: [
                                                            {
                                                                text: 'какую?',
                                                                replies: [
                                                                    {
                                                                        text: 'Вообще любую',
                                                                        replies: [
                                                                            {
                                                                                text: '67',
                                                                                replies: [
                                                                                    {
                                                                                        text: 'Бля |\\ полная хуйня🤙 |\\ [giveToy: "paplinToy"]',
                                                                                        effects: { event: paplinGreetingEvent },
                                                                                    },
                                                                                ],
                                                                            },
                                                                            {
                                                                                text: 'Я не умею шутить',
                                                                                replies: [
                                                                                    {
                                                                                        text: 'капец |\\ держи просто так тогда |\\ [giveToy: "paplinToy"]',
                                                                                        effects: { event: paplinGreetingEvent },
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
    question: {
        text: 'А кто может объяснить про ивент?',
        from: 'player',
        theme: 'Вопрос',
        when: {
            requires: { event: paplinGreetingEvent },
        },
        replies: [
            {
                text: 'Могу дать контакт снейра, он вроде бы шарит',
                replies: [
                    {
                        text: 'О, да давай',
                        replies: [
                            {
                                text: '[giveContact: "sneyr"]',
                                replies: [
                                    {
                                        text: 'Спасибо!',
                                    },
                                ],
                            },
                        ],
                    },
                    {
                        text: 'А кто то другой может?',
                        replies: [
                            {
                                text: 'А только про него знаю |\\ Я редко в итд сижу, не сильно много контактов',
                                replies: [
                                    {
                                        text: 'А ну ладно, давай',
                                        replies: [
                                            {
                                                text: '[giveContact: "sneyr"]',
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
