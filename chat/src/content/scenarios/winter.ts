import { winterPhrases } from '../phrases/winter.ts';
import type { WinterConfig } from './winter-rules.ts';
export const winterEvent = {
    title: 'Новогодняя ёлка ИТД',
    player: 'player',
    finale: 'Все игрушки на ёлке!',
    toys: {
        paplinToy: {
            name: 'Первый шар',
            icon: '🔴',
            owner: 'paplin',
            description: 'Подарок от Паплина.',
        },
        sneyrToy: {
            name: 'Игрушка Sneyr',
            icon: '🟠',
            owner: 'sneyr',
            description: 'Подарок от Sneyr.',
        },
        aeroToy: {
            name: 'Игрушка Никиты Аэро',
            icon: '🔵',
            owner: 'aero',
            description: 'Подарок от Никиты Аэро.',
        },
        herokaToy: {
            name: 'Игрушка Хероки',
            icon: '💗',
            owner: 'heroka',
            description: 'Подарок от Хероки.',
        },
    },
    facts: {},
    phrases: winterPhrases,
    social: {},
} satisfies Omit<WinterConfig, 'nodes' | 'people'>;
