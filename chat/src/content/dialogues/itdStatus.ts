import type { Dialogues } from '../../engine/types.ts'

export const itdStatusDialogue = {
    introduction: {
        text: 'Привет! Чем ты занимаешься?', theme: 'greeting',
        replies: [{ text: 'Привет! Собираю новости ИТД и помогаю замечать ошибки.', replies: [
            { text: 'Здорово, спасибо за работу.', respect: 3, replies: [{ text: 'Спасибо! Приятно, когда это полезно.' }] },
            { text: 'Понял. А кому можно предложить идею?', replies: [
                { text: 'Смотря какую. Например, с Новки можно связаться напрямую.' }
            ] }
        ] }]
    },
    updates: {
        text: 'Как удобнее следить за обновлениями?', theme: 'news',
        replies: [{ text: 'Заглядывай в новости ИТД: там проще всего заметить изменения.' }]
    },
    bugs: {
        text: 'Что делать, если найду ошибку?', theme: 'news',
        replies: [{ text: 'Опиши, что произошло и как это повторить. Так проблему проще проверить.', replies: [
            { text: 'Запомню, спасибо.', replies: [{ text: 'Отлично, подробности действительно помогают.' }] },
            { text: 'Даже если ошибка появляется не всегда?', replies: [
                { text: 'Да. Укажи, при каких условиях она появляется, и что удалось заметить.' }
            ] }
        ] }]
    },
    askNowkie: {
        text: 'Можешь дать контакт Новки?', theme: 'contacts',
        replies: [{ text: 'Да, держи его контакт.', actions: { giveContact: 'nowkie' } }]
    },
    aboutNowkie: {
        text: 'Кто такой Новки?', theme: 'contacts',
        replies: [{ text: 'Илья Новки связан с ИТД. Если хочешь узнать больше, лучше спросить его самого.' }]
    }
} satisfies Dialogues
