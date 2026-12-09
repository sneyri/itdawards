import type { PhraseOverrides } from '../../../src/engine/models/phrases.ts';
export const winterPhrases = {
    help: {
        message: 'Подстрахуешь на репетиции?',
        answer: 'Возьму звук на себя.',
    },
    befriend: {
        message: 'Как ты там перед праздником?',
        answer: 'Уже вешаю гирлянду. А ты?',
    },
    formalQuestion: 'Есть новости для эфира?',
    topicForms: {
        эфир: {
            with: 'эфиром',
            about: 'эфиру',
        },
        праздник: {
            with: 'праздником',
            about: 'празднику',
        },
        репетиция: {
            with: 'репетицией',
            about: 'репетиции',
        },
    },
} satisfies PhraseOverrides;
