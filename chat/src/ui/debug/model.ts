import type { Engine } from '../../engine/index.ts'
import type { EngineEvent } from '../../engine/types.ts'

export type Snapshot = ReturnType<Engine['getDebugState']>
export type Character = Snapshot['characters'][number]
export type Conversation = Snapshot['conversations'][number]

const eventNames: Record<EngineEvent['type'], string> = {
    initialization: 'Инициализация', message: 'Сообщение', ignore: 'Игнорирование',
    read: 'Прочтение', typing: 'Печать', processing: 'Обработка',
    action: 'Действие', selection: 'Подбор реплик', choice: 'Выбор игрока',
    branch: 'Ветка', parameter: 'Параметр', warning: 'Предупреждение', error: 'Ошибка'
}
export const eventName = (type: EngineEvent['type']) => eventNames[type]
export const displayName = (characters: Character[], id?: string) => characters.find(user => user.id === id)?.name ?? id ?? '—'
export const conversationActive = (pair: Conversation) => Boolean(pair.processing || pair.pending)
export const eventTime = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 })

export function describe(event: EngineEvent) {
    if (event.type === 'parameter') return `${event.text ?? 'Параметр'}: ${JSON.stringify(event.before)} → ${JSON.stringify(event.after)}`
    if (event.type === 'typing') return event.active ? 'Начало набора' : 'Набор завершён'
    if (event.type === 'processing') return event.active ? 'Ожидание прочтения' : 'Обработка завершена'
    if (event.type === 'ignore') return 'Сообщение проигнорировано'
    return [event.text, event.reason].filter(Boolean).join(' · ') || (event.messageId ? `Сообщение №${event.messageId}` : '—')
}
