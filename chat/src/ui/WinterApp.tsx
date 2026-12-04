import { LightDrawing } from './LightDrawing'
import { useEffect, useState } from 'react'
import { load, progressKey } from './progress.ts'
import { AppearanceContext, Sidebar, ChatHeader, MessageList } from './components.tsx'
import artwork from './artwork.json'
import { ParticleStage } from './particles/ParticleStage'
import { OrnamentCollection } from './OrnamentCollection'
import { WorldObservation } from './WorldObservation'
export function WinterApp() {
    const [world] = useState(load),
        { game, config, progress, place } = world,
        s = game.state
    const [peer, open] = useState<string | null>(null),
        [panel, panelTo] = useState<'game' | 'tree' | 'debug'>('game')
    const [, refresh] = useState(0)
    const [query, search] = useState(''),
        [searching, toggleSearch] = useState(false),
        [notice, setNotice] = useState(world.warning)
    const [seen, mark] = useState<Record<string, number>>({})
    const redraw = () => refresh((v) => v + 1)
    useEffect(() => {
        function save() {
            try {
                localStorage.setItem(progressKey(config), game.save())
            } catch {
                setNotice('Память браузера заполнена или недоступна. Прогресс только в этой вкладке.')
            }
        }
        const timer = setInterval(() => {
            if (!document.hidden) {
                game.tick()
                redraw()
                if (game.state.tick % 5 === 0) save()
            }
        }, 1000)
        window.addEventListener('pagehide', save)
        return () => {
            clearInterval(timer)
            window.removeEventListener('pagehide', save)
            save()
        }
    }, [game, config])
    function openChat(id: string | null) {
        open(id)
        panelTo('game')
        search('')
        toggleSearch(false)
    }
    const P = config.player,
        full = Object.keys(config.toys).length
    const ids = [
        ...new Set([
            ...s.actors[P].contacts,
            ...Object.values(s.pairs).flatMap((p) => (p.from === P ? [p.to] : p.to === P ? [p.from] : [])),
        ]),
    ]
    const contacts = ids.map((id) => {
        const history = game.history(id),
            preview = history.at(-1)
        return {
            contact: { id, name: config.people[id].name },
            preview,
            ownPreview: preview?.sender === P,
            typing: game.chat(id)?.phase === 'type',
            unread:
                peer === id && panel === 'game'
                    ? 0
                    : history.filter((m) => m.target === P && m.messageId > (seen[id] ?? 0)).length,
        }
    })
    const pair = peer ? game.chat(peer) : undefined,
        choices = peer ? game.choices(peer) : [],
        revision = pair?.revision ?? 0
    const chat = peer
        ? {
              contact: { id: peer, name: config.people[peer].name },
              theme: pair?.theme,
              waiting: !!pair && pair.phase !== 'idle',
              typing: pair?.phase === 'type',
              canIgnore: pair?.to === P && !!pair.next.length,
              choices: choices.map((c, index) => ({ text: c.text, index })),
              messages: game.history(peer),
          }
        : null
    const last = chat?.messages.at(-1)?.messageId
    useEffect(() => {
        if (panel === 'game' && peer && last) mark((prev) => ({ ...prev, [peer]: last }))
    }, [peer, last, panel])
    return (
        <AppearanceContext.Provider value={config.people}>
            {panel === 'tree' && <ParticleStage placed={progress.placed} />}
            <div className="winter-shell" data-panel={panel}>
                <nav className="event-bar" aria-label="Разделы">
                    <button
                        className="tree-button light-control"
                        aria-current={panel === 'tree' ? 'page' : undefined}
                        aria-label={`Ёлка, собрано ${progress.collected.length} из ${full}`}
                        onClick={() => panelTo(panel === 'tree' ? 'game' : 'tree')}
                    >
                        <LightDrawing kind="tree" />
                        <span>Ёлка</span>
                        <span className="tree-button-lights" aria-hidden="true">
                            {Object.keys(config.toys).map((id, index) => (
                                <i key={id} data-lit={index < progress.collected.length} />
                            ))}
                        </span>
                    </button>
                </nav>
                {panel === 'game' && progress.collected.length > progress.placed.length && (
                    <button className="reward-notice" onClick={() => panelTo('tree')}>
                        В коллекции ·{' '}
                        {progress.collected
                            .filter((id) => !progress.placed.includes(id))
                            .map((id) => config.toys[id].name)
                            .join(', ')}
                        . Украсить ёлку →
                    </button>
                )}
                {notice && <output role="status">{notice}</output>}
                {(panel === 'game' || panel === 'tree') && (
                    <main inert={panel !== 'game'} id="messenger" className="messenger" data-open={!!chat}>
                        <Sidebar
                            contacts={contacts}
                            selected={peer}
                            onOpen={openChat}
                            onDebug={() => panelTo('debug')}
                            debug={false}
                        />
                        {chat && peer ? (
                            <section className="thread" key={peer}>
                                <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: artwork.wallpaper }} />
                                <ChatHeader
                                    chat={chat}
                                    onBack={() => openChat(null)}
                                    onDebug={() => panelTo('debug')}
                                    debug={false}
                                    searchOpen={searching}
                                    onSearch={() => toggleSearch(!searching)}
                                />
                                {searching && (
                                    <input
                                        className="thread-search" aria-label="Поиск в переписке"
                                        value={query}
                                        onChange={(e) => search(e.target.value)}
                                    />
                                )}
                                <MessageList
                                    chat={chat}
                                    player={P}
                                    query={searching ? query : ''}
                                    onOpen={openChat}
                                />
                                <div className="reply-dock">
                                    <section className="composer" aria-label="Варианты ответа">
                                        {choices.map((c) => (
                                            <button
                                                className="reply-option"
                                                key={c.id}
                                                onClick={() => {
                                                    game.choose(peer, c.id, revision)
                                                    redraw()
                                                }}
                                            >
                                                {c.text}
                                            </button>
                                        ))}
                                        {chat.waiting && (
                                            <small>
                                                {chat.typing
                                                    ? 'Собеседник печатает…'
                                                    : 'Сообщение доставлено'}
                                            </small>
                                        )}
                                        {chat.canIgnore && (
                                            <button
                                                className="ignore-reply"
                                                onClick={() => {
                                                    game.ignore(peer)
                                                    redraw()
                                                }}
                                            >
                                                Не отвечать
                                            </button>
                                        )}
                                    </section>
                                </div>
                            </section>
                        ) : (
                            <section className="empty">
                                <h2>Выберите чат</h2>
                            </section>
                        )}
                    </main>
                )}
                {panel === 'tree' && (
                    <OrnamentCollection
                        config={config}
                        collected={progress.collected}
                        placed={progress.placed}
                        onBack={() => panelTo('game')}
                        onPlace={id => {
                            place(id)
                            redraw()
                        }}
                    />
                )}
                {panel === 'debug' && <WorldObservation game={game} config={config} onBack={() => panelTo('game')} />}
            </div>
        </AppearanceContext.Provider>
    )
}
