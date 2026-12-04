import { TreeEditor } from './TreeEditor'
import { readTreeDesign, type BranchPosition, type TreeDesign } from './treeDesign'
import { EventBack } from './EventBack'
import { LightDrawing } from './LightDrawing'
import { useEffect, useState } from 'react'
import { load, progressKey } from './progress.ts'
import { AppearanceContext, Sidebar, ChatHeader, MessageList } from './components.tsx'
import { MessengerWinterBackdrop } from './MessengerWinterBackdrop'
import { ParticleStage } from './particles/ParticleStage'
import { OrnamentCollection } from './OrnamentCollection'
import { OrnamentReward } from './OrnamentReward'
import { WorldObservation } from './WorldObservation'
export function WinterApp() {
    const [world] = useState(load),
        { game, config, progress, ornamentMessages, place } = world,
        s = game.state
    const [peer, open] = useState<string | null>(null),
        [panel, panelTo] = useState<'game' | 'tree' | 'debug'>('game')
    const treeKey = 'itd.tree.design.' + progressKey(config).split('.').at(-1)
    const [design, setDesign] = useState(() => readTreeDesign(treeKey))
    const [editing, setEditing] = useState(false)
    const [selectedToy, setSelectedToy] = useState<string | null>(null)

    const [drawing, setDrawing] = useState(true)
    const [previousShape, setPreviousShape] = useState<TreeDesign | null>(null)

    function drawShape(profile: number[]) {
        setPreviousShape(design)
        updateDesign({ ...design, profile })
    }

    function updateDesign(next: TreeDesign) {
        setDesign(next)
        try {
            localStorage.setItem(treeKey, JSON.stringify(next))
        } catch {
            setNotice('Не удалось сохранить оформление ёлки.')
        }
    }

    function positionToy(position: BranchPosition) {
        if (!selectedToy) return
        place(selectedToy)
        updateDesign({ ...design, branches: { ...design.branches, [selectedToy]: position } })
        try {
            localStorage.setItem(progressKey(config), game.save())
        } catch {
            setNotice('Не удалось сохранить оформление ёлки.')
        }
    }

    const [, refresh] = useState(0)
    const [query, search] = useState(''),
        [searching, toggleSearch] = useState(false),
        [notice, setNotice] = useState(world.warning)
    const [seen, mark] = useState<Record<string, number>>({})
    const redraw = () => refresh(value => value + 1)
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
    const P = config.player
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
            {panel === 'game' && <MessengerWinterBackdrop />}
            {panel === 'tree' && <ParticleStage placed={progress.placed} design={design} editing={editing} onDraw={editing && drawing ? drawShape : undefined} onPosition={editing && !drawing && selectedToy ? positionToy : undefined} />}
            <div className="winter-shell" data-panel={panel} data-tree-editor={panel === 'tree' && editing}>
                <nav className="event-bar" aria-label="Разделы">
                    {panel === 'tree' ? (
                        <EventBack onBack={() => {
                            setEditing(false)
                            panelTo('game')
                        }} />
                    ) : (
                        <button className="tree-button light-control" onClick={() => panelTo('tree')}>
                            <LightDrawing kind="tree" />
                            <span>Ёлка</span>
                        </button>
                    )}
                </nav>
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
                                    renderAttachment={(message, fresh) => {
                                        const ornamentId = ornamentMessages[message.messageId]
                                        const ornament = config.toys[ornamentId]
                                        if (!ornament) return null
                                        return (
                                            <OrnamentReward
                                                id={ornamentId}
                                                name={ornament.name}
                                                fresh={fresh}
                                                onOpen={() => panelTo('tree')}
                                            />
                                        )
                                    }}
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
                {panel === 'tree' && editing && <TreeEditor
                    config={config} design={design} collected={progress.collected} selected={selectedToy}
                    onDesign={updateDesign} onSelect={id => { setSelectedToy(id); setDrawing(false) }}
                    drawing={drawing} onDraw={() => setDrawing(true)} onUndo={previousShape ? () => {
                        updateDesign({ ...design, profile: previousShape.profile })
                        setPreviousShape(null)
                    } : undefined}
                    onClose={() => setEditing(false)}
                />}
                {panel === 'tree' && !editing && (
                    <OrnamentCollection
                        onEdit={() => { setDrawing(true); setEditing(true) }}
                        config={config}
                        collected={progress.collected}
                        placed={progress.placed}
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
