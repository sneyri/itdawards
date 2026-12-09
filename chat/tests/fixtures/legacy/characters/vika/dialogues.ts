import type { DialogueCatalog } from '../../../../../src/engine/models/dialogue.ts';
export const vikaDialogue = {
    snowQuest: {
        text: 'Помочь со снежинкой?',
        from: 'player',
        theme: 'Полночный эфир',
        priority: 10,
        repeat: true,
        when: {
            missingToy: 'snow',
        },
        replies: [
            {
                id: 'snowTask',
                text: 'Она кривая. Я вырезала её по детскому рисунку. Выровнять лучи или оставить?',
                repeat: true,
                replies: [
                    {
                        id: 'keep',
                        text: 'Оставь. У такой точно есть автор.',
                        repeat: true,
                        effects: {
                            trust: 8,
                            memory: 'поддержка',
                        },
                        replies: [
                            {
                                id: 'snowGift',
                                text: 'Вот, держи. Если спросят, это снежинка в авторской перспективе.',
                                repeat: true,
                                effects: {
                                    toy: 'snow',
                                },
                            },
                        ],
                    },
                    {
                        id: 'fold',
                        text: 'Подогнём подвес. Тогда она будет висеть ровно.',
                        repeat: true,
                        effects: {
                            respect: 8,
                        },
                        replies: [
                            'snowGift'
                        ],
                    },
                ],
            },
        ],
    },
    friendSnow: {
        text: 'Доверишь мне повесить твою работу?',
        from: 'player',
        theme: 'Полночный эфир',
        priority: 11,
        repeat: true,
        when: {
            relationshipOf: 'recipient',
            trust: 60,
            affinity: 48,
            missingToy: 'snow',
        },
        replies: [
            'snowGift'
        ],
    },
} satisfies DialogueCatalog;
