import type { DialogueCatalog } from '../../../../../src/engine/models/dialogue.ts';
export const itdStatusDialogue = {
    introduction: {
        text: 'Привет! Чем ты занимаешься?',
        theme: 'greeting',
        replies: [
            {
                text: 'Привет! Собираю новости ИТД и помогаю замечать ошибки.',
                replies: [
                    {
                        text: 'Здорово, спасибо за работу.',
                        effects: {
                            respect: 3,
                        },
                        replies: [
                            {
                                text: 'Спасибо! Приятно, когда это полезно.',
                            },
                        ],
                    },
                    {
                        text: 'Понял. А кому можно предложить идею?',
                        replies: [
                            {
                                text: 'Смотря какую. Например, с Новки можно связаться напрямую.',
                            },
                        ],
                    },
                ],
            },
        ],
    },
    updates: {
        text: 'Как удобнее следить за обновлениями?',
        theme: 'news',
        replies: [
            {
                text: 'Заглядывай в новости ИТД: там проще всего заметить изменения.',
            },
        ],
    },
    bugs: {
        text: 'Что делать, если найду ошибку?',
        theme: 'news',
        replies: [
            {
                text: 'Опиши, что произошло и как это повторить. Так проблему проще проверить.',
                replies: [
                    {
                        text: 'Запомню, спасибо.',
                        replies: [
                            {
                                text: 'Отлично, подробности действительно помогают.',
                            },
                        ],
                    },
                    {
                        text: 'Даже если ошибка появляется не всегда?',
                        replies: [
                            {
                                text: 'Да. Укажи, при каких условиях она появляется, и что удалось заметить.',
                            },
                        ],
                    },
                ],
            },
        ],
    },
    askNowkie: {
        text: 'Можешь дать контакт Новки?',
        theme: 'contacts',
        replies: [
            {
                text: 'Да, держи его контакт.',
                effects: {
                    contact: 'nowkie',
                },
            },
        ],
    },
    aboutNowkie: {
        text: 'Кто такой Новки?',
        theme: 'contacts',
        replies: [
            {
                text: 'Илья Новки связан с ИТД. Если хочешь узнать больше, лучше спросить его самого.',
            },
        ],
    },
    starQuest: {
        text: 'Вычитаем титры праздничного эфира?',
        from: 'player',
        theme: 'Полночный эфир',
        priority: 10,
        repeat: true,
        when: {
            missingToy: 'star',
        },
        replies: [
            {
                id: 'starTask',
                text: 'В черновике «эфир отменён». В расписании — «перенесён в чат». Как публикуем?',
                repeat: true,
                replies: [
                    {
                        id: 'check',
                        text: 'Сверил. Эфир пройдёт в чате.',
                        repeat: true,
                        effects: {
                            trust: 10,
                            memory: 'проверка',
                        },
                        replies: [
                            {
                                id: 'starGift',
                                text: 'Поправка опубликована. Звезда с заставки — твоя. В этом выпуске она заслужила выход в люди.',
                                repeat: true,
                                effects: {
                                    toy: 'star',
                                    fact: 'verified',
                                },
                            },
                        ],
                    },
                    {
                        id: 'rush',
                        text: 'Сразу ставь отмену!',
                        repeat: true,
                        effects: {
                            trust: -15,
                            memory: 'спор',
                        },
                        replies: [
                            {
                                id: 'correction',
                                text: 'Заголовок снят. Успеваем проверить ещё раз. Сверишь с расписанием?',
                                repeat: true,
                                replies: [
                                    'check'
                                ],
                            },
                        ],
                    },
                ],
            },
        ],
    },
    scoop: {
        text: 'Я уже слышал про перенос. Отправим поправку?',
        from: 'player',
        theme: 'Полночный эфир',
        priority: 12,
        repeat: true,
        when: {
            knows: 'verified',
            missingToy: 'star',
        },
        replies: [
            'starGift'
        ],
    },
} satisfies DialogueCatalog;
