import { useLayoutEffect, useRef, useState } from 'react'
import type { Snapshot } from './model.ts'
import { describe, displayName, eventName, eventTime } from './model.ts'

export function DebugJournal({ snapshot, compact = false }: { snapshot: Snapshot; compact?: boolean }) {
    const [query, setQuery] = useState('')
    const [type, setType] = useState('')
    const [character, setCharacter] = useState('')
    const [paused, setPaused] = useState(false)
    const [selected, setSelected] = useState<number>()
    const viewport = useRef<HTMLDivElement>(null)
    const name = (id?: string) => displayName(snapshot.characters, id)
    const types = [...new Set(snapshot.events.map(event => event.type))]
    const matches = snapshot.events.map((event, index) => {
        const participants = event.sender ? [name(event.sender), event.target && name(event.target)].filter(Boolean).join(' → ') : '—'
        return { event, index, participants, description: describe(event) }
    }).filter(({ event, participants, description }) =>
        (!type || event.type === type) &&
        (!character || event.sender === character || event.target === character) &&
        `${eventName(event.type)} ${participants} ${description} ${event.sender ?? ''} ${event.target ?? ''}`.toLocaleLowerCase('ru')
            .includes(query.trim().toLocaleLowerCase('ru')))
    const rows = compact ? matches.slice(-6).reverse() : matches
    const latest = matches.at(-1)?.index
    useLayoutEffect(() => {
        const node = viewport.current
        if (node && !paused && !compact) node.scrollTop = node.scrollHeight
    }, [latest, paused, compact])
    return <section className={compact ? 'dev-journal compact' : 'dev-journal'}>
        <h2>{compact ? 'Последние события' : 'Журнал событий'}</h2>
        {!compact && <div className="dev-toolbar">
            <input type="search" aria-label="Поиск событий" placeholder="Поиск по журналу" value={query} onChange={event => setQuery(event.target.value)} />
            <label className="dev-select"><span>Тип</span><select value={type} onChange={event => setType(event.target.value)}>
                <option value="">Все типы</option>{types.map(id => <option key={id} value={id}>{eventName(id)}</option>)}
            </select></label>
            <label className="dev-select"><span>Участник</span><select value={character} onChange={event => setCharacter(event.target.value)}>
                <option value="">Все участники</option>{snapshot.characters.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}
            </select></label>
            <button className="dev-button" aria-pressed={paused} onClick={() => setPaused(value => !value)}>
                {paused ? 'Возобновить прокрутку' : 'Пауза прокрутки'}
            </button>
        </div>}
        <div className="dev-log-scroll" ref={viewport} tabIndex={0} aria-label="Список событий">
            <table className="dev-log"><thead><tr><th>Время</th><th>Тип</th><th>Участники</th><th>Описание</th></tr></thead>
                <tbody>{rows.map(({ event, index, participants, description }) => <EventRow key={index} {...{
                    event, participants, description, expanded: selected === index,
                    onToggle: () => setSelected(value => value === index ? undefined : index)
                }} />)}</tbody></table>
            {!rows.length && <p className="dev-log-empty">Событий по этим условиям нет.</p>}
        </div>
    </section>
}

function EventRow({ event, participants, description, expanded, onToggle }: {
    event: Snapshot['events'][number]; participants: string; description: string; expanded: boolean; onToggle(): void
}) {
    const { time, type, sender, target, ...details } = event
    return <>
        <tr><td><time>{eventTime.format(time)}</time></td><td><span className="dev-type" data-type={type}>{eventName(type)}</span></td>
            <td>{participants}</td><td><button type="button" className="dev-event-toggle" aria-expanded={expanded}
                onClick={onToggle}>{description}<span aria-hidden="true">{expanded ? '−' : '+'}</span></button></td></tr>
        {expanded && <tr><td colSpan={4}><pre className="dev-payload">{JSON.stringify({ sender, target, ...details }, null, 2)}</pre></td></tr>}
    </>
}
