import type { Book, Person } from './model.ts'
// Constructions own the case of their slot. Unknown topics use a quoted title.
const topicForms: Record<string, [string, string]> = {
    эфир: ['эфиром', 'эфиру'],
    праздник: ['праздником', 'празднику'],
    репетиция: ['репетицией', 'репетиции'],
}
export function question(voice: Person['voice'], topic: string | undefined, turn: number) {
    const forms = topic ? topicForms[topic] : undefined
    if (!topic)
        return voice === 'formal'
            ? 'Есть новости для эфира?'
            : voice === 'warm'
              ? 'Что хорошего у тебя?'
              : 'Чо по новостям?'
    if (!forms) return 'Есть новости по теме «' + topic + '»?'
    if (voice === 'formal') return 'Есть обновления по ' + forms[1] + '?'
    return (turn % 2 ? 'Слушай, что с ' : 'Ну как там с ') + forms[0] + '?'
}
export function report(book: Book, voice: Person['voice'], factId: string, firsthand: boolean, turn: number) {
    const starts = firsthand
        ? {
              formal: ['Подтверждаю', 'Сводка редакции'],
              warm: ['Делюсь', 'Вот что знаю'],
              casual: ['Прикинь', 'Короче'],
          }
        : {
              formal: ['По сообщению источника', 'По последним сведениям'],
              warm: ['Мне передали', 'Есть новость'],
              casual: ['Говорят', 'Есть слух'],
          }
    return starts[voice][turn % 2] + ': ' + book.facts[factId].text + '.'
}
