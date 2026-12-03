import { useState } from 'react'
import { conversationActive, displayName, eventTime } from './model.ts'
import type { Conversation, Snapshot } from './model.ts'

const keyOf = (pair: Conversation) => JSON.stringify([pair.first, pair.second])
const statusOf = (pair: Conversation) => pair.processing?.phase === 'typing' ? 'Печатает' :
    pair.processing ? 'Ожидает прочтения' : pair.pending ? 'Выбор ответа' : pair.lastMessage ? 'Ветка закрыта' : 'Переписки нет'

export function DebugConversations({ snapshot }: { snapshot: Snapshot }) {
    const [selected, setSelected] = useState<string>()
    const [view, setView] = useState<'state' | 'history'>('state')
    const pairs = [...snapshot.conversations].sort((a, b) => Number(conversationActive(b)) - Number(conversationActive(a)) ||
        (b.lastMessage?.time ?? 0) - (a.lastMessage?.time ?? 0))
    const pair = pairs.find(item => keyOf(item) === selected) ?? pairs[0]
    const name = (id?: string) => displayName(snapshot.characters, id)
    const history = pair ? snapshot.events.filter(event => event.type === 'message' &&
        ((event.sender === pair.first && event.target === pair.second) || (event.sender === pair.second && event.target === pair.first))) : []
    return <>
        <h2>Разговоры</h2>
        <div className="dev-split">
            <div className="dev-pairs" aria-label="Пары персонажей">{pairs.map(item =>
                <button type="button" className="dev-card" key={keyOf(item)} aria-pressed={item === pair} onClick={() => setSelected(keyOf(item))}>
                    <strong>{name(item.first)} ↔ {name(item.second)}</strong>
                    <span className={conversationActive(item) ? 'dev-live' : 'dev-muted'}>{statusOf(item)}{item.theme && ` · ${item.theme}`}</span>
                </button>)}</div>
            {pair ? <section className="dev-card dev-inspector">
                <h3>{name(pair.first)} ↔ {name(pair.second)}</h3>
                <div className="dev-switch" aria-label="Представление разговора">
                    <button aria-pressed={view === 'state'} onClick={() => setView('state')}>Состояние</button>
                    <button aria-pressed={view === 'history'} onClick={() => setView('history')}>История сообщений<span>{history.length}</span></button>
                </div>
                {view === 'history' ? <ol className="dev-history">{history.map((event, index) =>
                    <li key={event.messageId ?? index}><header><strong>{name(event.sender)}</strong><time>{eventTime.format(event.time)}</time></header>
                        <p>{event.text}</p>{event.contact && <p className="dev-muted">Контакт: {event.contact.name}</p>}</li>)}
                    {!history.length && <li className="dev-muted">У этой пары пока нет сообщений.</li>}</ol> :
                    <div className="dev-conversation-state">
                        <div className="dev-line">Тема <code>{pair.theme ?? '—'}</code></div>
                        <div className="dev-line">Состояние <b>{statusOf(pair)}{(pair.processing?.reader ?? pair.pending?.user) &&
                            ` · ${name(pair.processing?.reader ?? pair.pending?.user)}`}</b></div>
                        {pair.lastBranch && <p className="dev-muted">{pair.lastBranch.reason}</p>}
                        {pair.lastThemeChange && <p className="dev-muted">{String(pair.lastThemeChange.themeReason ?? 'Тема изменилась')}</p>}
                        {pair.lastSelection && <p className="dev-muted">{pair.lastSelection.reason}</p>}
                        {pair.pending && <div><h4>Вложенные ответы · {name(pair.pending.user)}</h4>
                            <ul>{pair.pending.replies.map((reply, i) => <li key={i}>{reply.text}</li>)}</ul></div>}
                        {pair.initiatives.map(item => <div key={item.sender}>
                            <h4>Инициативы · {name(item.sender)}</h4>
                            <ul>{item.considered.map(({ message, reasons }, index) => <li key={index}>
                                <span>{message.text}</span><small>{reasons.join(' · ') || 'Доступно'}</small>
                            </li>)}</ul>
                            {item.used.length > 0 && <p className="dev-muted">Использованы: {item.used.map(message => message.text).join(' · ')}</p>}
                        </div>)}
                    </div>}
            </section> : <p className="dev-muted">Недостаточно персонажей для переписки.</p>}
        </div>
    </>
}
