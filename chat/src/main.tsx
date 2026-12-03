import { useCallback, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { createEngine } from './engine/index.ts'
import { content } from './content/index.ts'
import artwork from './ui/artwork.json'
import { ChatHeader, MessageList, ReplyOptions, Sidebar } from './ui/components.tsx'
import { DebugPanel } from './ui/DebugPanel.tsx'
import './style.css'

const engine = createEngine(content)
engine.start()

function App() {
    const version = useSyncExternalStore(engine.subscribe, engine.getVersion)
    const [selected, setSelected] = useState<string | null>(null)
    const [seen, setSeen] = useState<Record<string, number>>({})
    const [debug, setDebug] = useState(false)
    const [searchOpen, setSearchOpen] = useState(false)
    const [query, setQuery] = useState('')

    const chat = selected ? engine.getChat(selected) : undefined
    const last = chat?.messages.at(-1)?.messageId
    useLayoutEffect(() => { if (selected) engine.prepareChoices(selected) }, [selected, version])
    useLayoutEffect(() => {
        if (selected && last !== undefined) setSeen(current =>
            current[selected] === last ? current : { ...current, [selected]: last })
    }, [selected, last])

    const open = useCallback((id: string | null) => {
        setSelected(id)
        setSearchOpen(false)
        setQuery('')
    }, [])
    const toggleDebug = () => setDebug(open => !open)
    const contacts = engine.getContacts().map(contact => {
        const state = engine.getChat(contact.id)!
        const preview = state.messages.at(-1)
        return {
            contact, preview, ownPreview: preview?.sender === engine.playerId, typing: state.typing,
            unread: selected === contact.id ? 0 : state.messages.filter(message =>
                message.target === engine.playerId && message.messageId > (seen[contact.id] ?? 0)).length
        }
    })
    return <><main id="messenger" className="messenger" data-open={Boolean(chat)}>
        <Sidebar contacts={contacts} selected={selected} onOpen={open} onDebug={toggleDebug} debug={debug} />
        {chat ? <section className="thread" aria-labelledby="thread-title" key={chat.contact.id} onKeyDown={event => {
            if (event.key !== 'Escape') return
            if (debug) setDebug(false)
            else if (searchOpen) { setSearchOpen(false); setQuery('') }
            else open(null)
        }}>
            <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: artwork.wallpaper }} />
            <ChatHeader chat={chat} onBack={() => open(null)} onDebug={toggleDebug} debug={debug} searchOpen={searchOpen}
                onSearch={() => { setSearchOpen(value => !value); setQuery('') }} />
            {searchOpen && <label className="thread-search search"><span aria-hidden="true" />
                <input autoFocus type="search" aria-label="Поиск в переписке" placeholder="Поиск в переписке"
                    value={query} onChange={event => setQuery(event.target.value)} /></label>}
            <MessageList chat={chat} player={engine.playerId} query={query} onOpen={open} />
            <ReplyOptions chat={chat} engine={engine} />
        </section> : <section className="empty">
            <img className="illustration" alt="" src={`data:image/webp;base64,${artwork.empty}`} />
            <h2>Выберите чат</h2><p>Откройте переписку из списка слева.</p>
        </section>}
    </main>{debug && <DebugPanel engine={engine} onClose={() => setDebug(false)} />}</>
}

createRoot(document.getElementById('root')!).render(<App />)
