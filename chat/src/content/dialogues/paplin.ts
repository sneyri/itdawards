import type { Dialogues } from '../../engine/types.ts'

export const paplinDialogue = {
    aboutPlace: {
        text: 'Что здесь обычно происходит?', theme: 'casual',
        replies: [{ text: 'Общаемся, обсуждаем обновления и иногда несём всякую чушь.', replies: [
            { text: 'Звучит неплохо. С чего начать?', replies: [
                { text: 'Можешь спросить про STATUS — он следит за новостями ИТД.' }
            ] },
            { text: 'А ты чем обычно занимаешься?', replies: [
                { text: 'Заглядываю в чаты и знакомлюсь с людьми.' }
            ] }
        ] }]
    },
    howAreYou: {
        text: 'Как дела, Паплин?', theme: 'casual', respect: 2,
        replies: [{ text: 'Нормально, болтаю потихоньку. У тебя как?', replies: [
            { text: 'Тоже хорошо, спасибо.', respect: 2, replies: [{ text: 'Вот и отлично.' }] },
            { text: 'Немного устал.', replies: [{ text: 'Тогда без спешки, отдохни немного.' }] }
        ] }]
    },
    joke: {
        text: 'Расскажешь шутку?', theme: 'humor',
        replies: [{ text: 'Мой план на день был великолепен. Пока я не проснулся.', replies: [
            { text: 'Знакомая ситуация.', replies: [{ text: 'Значит, план был общий.' }] },
            { text: 'Слабовато!', replies: [{ text: 'Ладно, следующую шутку оставлю на потом.' }] }
        ] }]
    },
    knowStatus: {
        text: 'Кто такой STATUS?', theme: 'contacts',
        replies: [{ text: 'Он следит за новостями и багами ИТД. Если хочешь, познакомлю.' }]
    },
    askStatus: {
        text: 'Можешь дать контакт STATUS?', theme: 'contacts',
        replies: [{ text: 'Да, держи его контакт.', actions: { giveContact: 'itdStatus' } }]
    },
    knowNowkie: {
        text: 'Ты знаешь Новки?', theme: 'contacts',
        replies: [{ text: 'Лично почти не общались. Попробуй спросить у STATUS — у него есть контакт.' }]
    },
    music: {
        text: 'Какую музыку слушаешь?', theme: 'interests',
        replies: [{ text: 'Разную, главное — чтобы настроение поднимала. А ты?', replies: [
            { text: 'Тоже слушаю всё подряд.', replies: [{ text: 'Тогда плейлист-сюрприз нам обоим знаком.' }] },
            { text: 'Предпочитаю спокойную музыку.', replies: [{ text: 'Для вечера самое то.' }] }
        ] }]
    }
} satisfies Dialogues
