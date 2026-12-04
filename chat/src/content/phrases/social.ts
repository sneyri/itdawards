// Replace wording here. The engine decides when each exchange is available.
export const phrases = {
    theme: 'Разговор',
    newsThanks: 'Спасибо за весточку!',
    noNews: 'Пока ничего нового.',
    help: { message: 'Поможешь мне с одним делом?', answer: 'Да, давай помогу.' },
    dispute: { message: 'Опять новость без проверки?', answer: 'Я уточню. Только без наездов.' },
    repair: { message: 'Я погорячился. Начнём сначала?', answer: 'Давай. Закроем тему.' },
    introduce: (name: string) => 'Вот кто может помочь — ' + name + '.',
    introduceThanks: 'Записал, спасибо.',
    befriend: { message: 'Как ты там?', answer: 'Нормально, занимаюсь своими делами. А ты?' },
    tired: 'Подустал. Спасибо, что спросил.',
    defer: 'Давай чуть позже.',
    question: {
        general: {
            formal: 'Есть какие-нибудь новости?',
            warm: 'Что хорошего у тебя?',
            casual: 'Чо по новостям?',
        },
        unknownTopic: (topic: string) => 'Есть новости по теме «' + topic + '»?',
        formal: 'Есть обновления по ',
        casual: ['Ну как там с ', 'Слушай, что с '],
    },
    report: {
        firsthand: {
            formal: ['Подтверждаю', 'Сводка редакции'],
            warm: ['Делюсь', 'Вот что знаю'],
            casual: ['Прикинь', 'Короче'],
        },
        retold: {
            formal: ['По сообщению источника', 'По последним сведениям'],
            warm: ['Мне передали', 'Есть новость'],
            casual: ['Говорят', 'Есть слух'],
        },
    },
}
