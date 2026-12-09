import type { DialogueCatalog } from '../../../../../src/engine/models/dialogue.ts';
export const playerDialogue = {
    intro: {
        id: 'player.intro',
        from: 'paplin',
        root: false,
        text: 'Привет! Ты здесь недавно? Я Паплин.',
        theme: 'greeting',
        replies: [
            {
                text: 'Привет! Да, только осматриваюсь.',
                effects: {
                    respect: 5,
                },
                replies: [
                    {
                        text: 'Тогда добро пожаловать! Если что, спрашивай.',
                    },
                ],
            },
            {
                text: 'Привет. А что тут интересного?',
                replies: [
                    {
                        text: 'Народ разный, скучать не придётся. Можешь спросить у меня про STATUS.',
                    },
                ],
            },
            {
                text: 'Привет. Пока разбираюсь сам.',
                replies: [
                    {
                        text: 'Без проблем, пиши, если понадобится помощь.',
                    },
                ],
            },
        ],
    },
    opening: {
        text: 'До курантов час. У нас ёлка загрузилась, а украшения — нет. Вика спасает декорации, STATUS ведёт эфир. Соберём три штуки вручную?',
        from: 'paplin',
        root: false,
        theme: 'Полночный эфир',
        repeat: true,
        replies: [
            {
                id: 'yes',
                text: 'Беру дежурство. С кого начать?',
                repeat: true,
                effects: {
                    trust: 8,
                },
                replies: [
                    {
                        id: 'brief',
                        text: 'Она работает строго по ТЗ: показывает иголки. Начни с моего колокольчика. Его надо проверить в прямом эфире.',
                        repeat: true,
                    },
                ],
            },
            {
                id: 'grumble',
                text: 'Даже ёлка ушла на техработы?',
                repeat: true,
                effects: {
                    affinity: -8,
                },
                replies: [
                    'brief'
                ],
            },
        ],
    },
    invitation: {
        text: 'Ты тогда меня поддержал. Хочешь посмотреть, по какому рисунку я резала снежинку?',
        from: 'vika',
        theme: 'Полночный эфир',
        repeat: false,
        when: {
            remembers: 'поддержка',
        },
        replies: [
            {
                id: 'sketch',
                text: 'Да! Сколько лет было художнику?',
                repeat: true,
                replies: [
                    {
                        id: 'sketchEnd',
                        text: 'Шесть. И судя по подписи «Вика Вилк», букву «а» тоже пустили на конфетти.',
                        repeat: true,
                    },
                ],
            },
        ],
    },
    replyCorrection: {
        text: 'Поправка дошла до читателей. Мир? У меня есть новость, которую можно переслать.',
        from: 'itdStatus',
        theme: 'Полночный эфир',
        repeat: false,
        when: {
            remembers: 'спор',
        },
        replies: [
            {
                id: 'agreePeace',
                text: 'Мир. В следующий раз сначала сверим источник.',
                repeat: true,
                effects: {
                    trust: 8,
                    memory: 'помирились',
                },
            },
        ],
    },
} satisfies DialogueCatalog;
