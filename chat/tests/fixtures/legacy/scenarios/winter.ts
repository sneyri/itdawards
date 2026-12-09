import { winterPhrases } from '../phrases/winter.ts';
import type { WinterConfig } from '../../../src/content/scenarios/winter-rules.ts';
export const winterEvent = {
    title: 'Полночный эфир',
    player: 'player',
    opening: 'opening',
    finale: 'Эфир пошёл. В отражении звезды видно, что кривая снежинка висит ровно. Паплин снимает колокольчик с беззвучного. С Новым годом, ИТД!',
    toys: {
        bell: {
            name: 'Тихий колокольчик',
            icon: '🔔',
            owner: 'paplin',
            description: 'Год прожил в режиме «не беспокоить».',
        },
        snow: {
            name: 'Бумажный декабрь',
            icon: '❄️',
            owner: 'vika',
            description: 'У каждого луча свой почерк.',
        },
        star: {
            name: 'Звезда эфира',
            icon: '🌟',
            owner: 'itdStatus',
            description: 'Старая заставка новогодних новостей.',
        },
    },
    facts: {
        rumor: {
            topic: 'эфир',
            text: 'похоже, эфир отменили',
            version: 1,
            expiresAt: 180,
        },
        verified: {
            topic: 'эфир',
            text: 'эфир перенесли в чат',
            version: 2,
        },
    },
    phrases: winterPhrases,
    social: {
        news: 58,
        ask: 43,
        help: 42,
        introduce: 40,
        befriend: 35,
        dispute: 83,
        repair: 75,
    },
} satisfies Omit<WinterConfig, 'nodes' | 'people'>;
