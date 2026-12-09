import type { DialogueCatalog } from '../../../../../src/engine/models/dialogue.ts';
export const paplinDialogue = {
    aboutPlace: {
        text: 'Что здесь обычно происходит?',
        theme: 'casual',
        replies: [
            {
                text: 'Общаемся, обсуждаем обновления и иногда несём всякую чушь.',
                replies: [
                    {
                        text: 'Звучит неплохо. С чего начать?',
                        replies: [
                            {
                                text: 'Можешь спросить про STATUS — он следит за новостями ИТД.',
                            },
                        ],
                    },
                    {
                        text: 'А ты чем обычно занимаешься?',
                        replies: [
                            {
                                text: 'Заглядываю в чаты и знакомлюсь с людьми.',
                            },
                        ],
                    },
                ],
            },
        ],
    },
    howAreYou: {
        text: 'Как дела, Паплин?',
        theme: 'casual',
        effects: {
            respect: 2,
        },
        replies: [
            {
                text: 'Нормально, болтаю потихоньку. У тебя как?',
                replies: [
                    {
                        text: 'Тоже хорошо, спасибо.',
                        effects: {
                            respect: 2,
                        },
                        replies: [
                            {
                                text: 'Вот и отлично.',
                            },
                        ],
                    },
                    {
                        text: 'Немного устал.',
                        replies: [
                            {
                                text: 'Тогда без спешки, отдохни немного.',
                            },
                        ],
                    },
                ],
            },
        ],
    },
    joke: {
        text: 'Расскажешь шутку?',
        theme: 'humor',
        replies: [
            {
                text: 'Мой план на день был великолепен. Пока я не проснулся.',
                replies: [
                    {
                        text: 'Знакомая ситуация.',
                        replies: [
                            {
                                text: 'Значит, план был общий.',
                            },
                        ],
                    },
                    {
                        text: 'Слабовато!',
                        replies: [
                            {
                                text: 'Ладно, следующую шутку оставлю на потом.',
                            },
                        ],
                    },
                ],
            },
        ],
    },
    knowStatus: {
        text: 'Кто такой STATUS?',
        theme: 'contacts',
        replies: [
            {
                text: 'Он следит за новостями и багами ИТД. Если хочешь, познакомлю.',
            },
        ],
    },
    askStatus: {
        text: 'Можешь дать контакт STATUS?',
        theme: 'contacts',
        replies: [
            {
                text: 'Да, держи его контакт.',
                effects: {
                    contact: 'itdStatus',
                },
            },
        ],
    },
    knowNowkie: {
        text: 'Ты знаешь Новки?',
        theme: 'contacts',
        replies: [
            {
                text: 'Лично почти не общались. Попробуй спросить у STATUS — у него есть контакт.',
            },
        ],
    },
    music: {
        text: 'Какую музыку слушаешь?',
        theme: 'interests',
        replies: [
            {
                text: 'Разную, главное — чтобы настроение поднимала. А ты?',
                replies: [
                    {
                        text: 'Тоже слушаю всё подряд.',
                        replies: [
                            {
                                text: 'Тогда плейлист-сюрприз нам обоим знаком.',
                            },
                        ],
                    },
                    {
                        text: 'Предпочитаю спокойную музыку.',
                        replies: [
                            {
                                text: 'Для вечера самое то.',
                            },
                        ],
                    },
                ],
            },
        ],
    },
    bellQuest: {
        text: 'Проверим праздничный микрофон?',
        from: 'player',
        theme: 'Полночный эфир',
        priority: 10,
        repeat: true,
        when: {
            missingToy: 'bell',
        },
        replies: [
            {
                id: 'mic',
                text: 'Я год хранил этот колокольчик на беззвучном. Что скажем слушателям?',
                repeat: true,
                replies: [
                    {
                        id: 'ding',
                        text: 'Дзынь. Проверка связи, приём!',
                        repeat: true,
                        effects: {
                            affinity: 7,
                        },
                        replies: [
                            {
                                id: 'bellGift',
                                text: 'Микрофон поймал даже тишину. Забирай колокольчик, пусть теперь звенит на ёлке.',
                                repeat: true,
                                effects: {
                                    toy: 'bell',
                                },
                            },
                        ],
                    },
                    {
                        id: 'quiet',
                        text: 'Давай минуту тишины для тех, кто устал.',
                        repeat: true,
                        effects: {
                            trust: 9,
                        },
                        replies: [
                            'bellGift'
                        ],
                    },
                ],
            },
        ],
    },
    vikaContact: {
        text: 'Познакомишь с декоратором?',
        from: 'player',
        theme: 'Полночный эфир',
        priority: 9,
        repeat: true,
        replies: [
            {
                id: 'vikaCard',
                text: 'Вика чинит снежинки вилкой. Ник на сто процентов профессиональный.',
                repeat: true,
                effects: {
                    contact: 'vika',
                },
            },
        ],
    },
    statusContact: {
        text: 'Где редакция эфира?',
        from: 'player',
        theme: 'Полночный эфир',
        priority: 8,
        repeat: true,
        replies: [
            {
                id: 'statusCard',
                text: 'Лови редакционный контакт. У них даже чай выходит с исправлениями.',
                repeat: true,
                effects: {
                    contact: 'itdStatus',
                },
            },
        ],
    },
} satisfies DialogueCatalog;
