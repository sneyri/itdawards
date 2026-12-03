import { useLayoutEffect, useRef, useState } from 'react'
import type { Engine } from '../engine/index.ts'
import { DebugCharacters, DebugRelations } from './debug/Characters.tsx'
import { DebugConversations } from './debug/Conversations.tsx'
import { DebugJournal } from './debug/Journal.tsx'
import { conversationActive } from './debug/model.ts'
import './debug/debug.css'

const tabs = {
    overview: 'Обзор',
    characters: 'Персонажи',
    relations: 'Отношения',
    conversations: 'Разговоры',
    journal: 'Журнал событий'
}
type Tab = keyof typeof tabs

export function DebugPanel({ engine, onClose }: { engine: Engine; onClose(): void }) {
    const modal = useRef<HTMLDialogElement>(null)
    const [tab, setTab] = useState<Tab>('overview')
    const snapshot = engine.getDebugState()
    useLayoutEffect(() => {
        const dialog = modal.current!
        dialog.showModal()
        return () => dialog.close()
    }, [])
    return <dialog ref={modal} className="debug-workspace" aria-labelledby="debug-title" onCancel={event => {
        event.preventDefault()
        onClose()
    }}>
        <header className="dev-header"><div><span className="dev-kicker">ИТД / МЕССЕНДЖЕР</span><h1 id="debug-title">Панель отладки</h1></div>
            <button type="button" className="dev-button" autoFocus onClick={onClose}>Вернуться в чат <span aria-hidden="true">↗</span></button>
        </header>
        <nav className="dev-tabs" aria-label="Разделы отладки">
            {(Object.keys(tabs) as Tab[]).map(id => <button type="button" key={id} aria-current={tab === id ? 'page' : undefined}
                onClick={() => setTab(id)}>{tabs[id]}</button>)}
        </nav>
        <section className="dev-pane" key={tab} aria-label={tabs[tab]}>
            {tab === 'overview' && <>
                <h2>Обзор</h2>
                <div className="dev-metrics">
                    <button className="dev-card" onClick={() => setTab('characters')}><span>Персонажи</span><strong>{snapshot.characters.length}</strong></button>
                    <button className="dev-card" onClick={() => setTab('conversations')}><span>Активные разговоры</span><strong>{snapshot.conversations.filter(conversationActive).length}</strong></button>
                    <button className="dev-card" onClick={() => setTab('journal')}><span>События</span><strong>{snapshot.events.length}</strong></button>
                </div>
                <DebugJournal snapshot={snapshot} compact />
            </>}
            {tab === 'characters' && <DebugCharacters characters={snapshot.characters} />}
            {tab === 'relations' && <DebugRelations characters={snapshot.characters} />}
            {tab === 'conversations' && <DebugConversations snapshot={snapshot} />}
            {tab === 'journal' && <DebugJournal snapshot={snapshot} />}
        </section>
    </dialog>
}
