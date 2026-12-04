import { useEffect, useState } from 'react'
import { editionKey, load, progressKey } from './progress.ts'
import { createWinterGame } from '../content/scenarios/winter-rules.ts'
import type { WinterConfig } from '../content/scenarios/winter-rules.ts'
import { AppearanceContext, Sidebar, ChatHeader, MessageList } from './components.tsx'
import { Courtyard } from './courtyard/Courtyard'
import { useIntroduction } from './introduction'
import { Workshop } from './Workshop.tsx'
export function WinterApp() {
    const [world, changeWorld] = useState(load),
        { game, config, progress, place } = world,
        s = game.state
    const [intro, finishIntro] = useIntroduction()
    const [peer, open] = useState<string | null>(null),
        [panel, panelTo] = useState<'game' | 'tree' | 'debug' | 'editor'>('game')
    const [testing, test] = useState(false),
        [normal, keepNormal] = useState(world),
        [, refresh] = useState(0)
    const [query, search] = useState(''),
        [searching, toggleSearch] = useState(false),
        [notice, setNotice] = useState(world.warning)
    const [seen, mark] = useState<Record<string, number>>({})
    const redraw = () => refresh((v) => v + 1)
    useEffect(() => {
        if (panel === 'editor') return
        function save() {
            if (!testing)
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
    }, [game, testing, panel === 'editor'])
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
    function preview(b: WinterConfig, opening?: string) {
        const copy = structuredClone(b)
        if (opening) copy.opening = opening
        if (!testing) keepNormal(world)
        const trial = createWinterGame(copy)
        setNotice(
            trial.game.state.seq
                ? ''
                : 'Для этой сцены не выполнено условие: ' +
                      trial.game.reason(copy.opening) +
                      '. Его можно настроить в карточке персонажа.',
        )
        changeWorld({ config: copy, ...trial, warning: '' })
        test(true)
        const n = copy.nodes[copy.opening]
        openChat(n.from === copy.player ? n.to : n.to === copy.player ? n.from : null)
    }
    return (
        <AppearanceContext.Provider value={config.people}>
            <Courtyard view={intro ? 'intro' : panel === 'editor' || panel === 'debug' ? 'paused' : panel} placed={progress.placed} />
            {intro && <section className="opening" aria-label="Вступление">
                <button autoFocus onClick={finishIntro}>Пропустить вступление ↗</button>
                <div><span className="dateline">Декабрь 2021</span><h1>{config.title}</h1>
                <p>Прогресс сохраняется в этом браузере.</p></div>
            </section>}
            <div hidden={panel !== 'editor'}>
                {(panel === 'editor' || testing) && (
                    <Workshop
                        onActivate={(b) => {
                            try {
                                localStorage.setItem(editionKey, JSON.stringify(b))
                                const next = load()
                                changeWorld(next)
                                keepNormal(next)
                                test(false)
                                openChat(null)
                                setNotice(next.warning)
                            } catch {
                                setNotice('Браузер не разрешил сохранить выпуск.')
                            }
                        }}
                        onTest={preview}
                        onClose={() => {
                            if (testing) {
                                changeWorld(normal)
                                test(false)
                                setNotice(normal.warning)
                                open(null)
                            }
                            panelTo('game')
                        }}
                    />
                )}
            </div>
            {panel !== 'editor' && (
                <div className="winter-shell" data-panel={panel} data-intro={intro} inert={intro}>
                    <nav className="event-bar">
                        <strong className="station"><i className="signal" aria-hidden="true">∿</i><span>ИТД <em>Awards</em></span></strong>
                        <button className="nav-chat" aria-current={panel === 'game' ? 'page' : undefined} onClick={() => panelTo('game')}><i aria-hidden="true">≋</i>Переписки</button>
                        <button className="nav-tree" aria-current={panel === 'tree' ? 'page' : undefined} onClick={() => panelTo(panel === 'tree' ? 'game' : 'tree')}>
                            <i aria-hidden="true">✧</i>
                            Ёлка · {progress.placed.length}/{full}
                        </button>
                        <button onClick={() => panelTo('editor')}>
                            {testing ? 'К черновику' : 'Мастерская'}
                        </button>
                        {testing && <span>Пробная сессия</span>}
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
                                        {choices.length > 0 && <span className="reply-label" aria-hidden="true">Варианты ответа</span>}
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
                                    <div className="hero-caption">
                                    <div className="broadcast-wave" aria-hidden="true" />
                                    <span className="dateline">Декабрь 2021</span>
                                    <h2>{config.title}</h2>
                                    <button className="courtyard-link" onClick={() => panelTo('tree')}>Выйти во двор <span>↗</span></button></div>
                                </section>
                            )}
                        </main>
                    )}
                    {(panel === 'tree' || panel === 'game') && (
                        <main className="collection" inert={panel !== 'tree'} aria-hidden={panel !== 'tree'}>
                            <button onClick={() => panelTo('game')}>← К перепискам</button>
                            <h1>Ёлка эфира</h1>
                            {full > 0 && progress.placed.length === full && <blockquote>{config.finale}</blockquote>}
                            <h2>
                                Коллекция · {progress.collected.length}/{full}
                            </h2>
                            {full > 0 && (
                                <div className="collection-meter" aria-label={`На ёлке ${progress.placed.length} из ${full}`} role="img">
                                    {Object.keys(config.toys).map(id => (
                                        <i key={id} data-state={progress.placed.includes(id) ? 'placed' : progress.collected.includes(id) ? 'collected' : 'locked'} />
                                    ))}
                                </div>
                            )}
                            {Object.entries(config.toys).map(([id, t]) => (
                                <section className="ornament" key={id}
                                    data-state={progress.placed.includes(id) ? 'placed' : progress.collected.includes(id) ? 'collected' : 'locked'}>
                                    <b className="toy-mark" aria-hidden="true">{({ bell: '♢', snow: '❄', star: '✧' } as Record<string,string>)[id] ?? t.icon}</b>
                                    <div>
                                        <strong>{t.name}</strong>
                                        <p>
                                            {progress.collected.includes(id)
                                                ? t.description
                                                : 'У персонажа ' + config.people[t.owner].name}
                                        </p>
                                    </div>
                                    {progress.placed.includes(id) ? (
                                        <small>На ёлке</small>
                                    ) : progress.collected.includes(id) ? (
                                        <button
                                            onClick={() => {
                                                place(id)
                                                redraw()
                                            }}
                                        >
                                            Повесить
                                        </button>
                                    ) : null}
                                </section>
                            ))}
                        </main>
                    )}
                    {panel === 'debug' && (
                        <main className="winter-page">
                            <button onClick={() => panelTo('game')}>← К перепискам</button>
                            <h1>Наблюдение за миром</h1>
                            <p>
                                Игровая секунда {s.tick} · сообщений{' '}
                                {Object.values(s.logs).reduce((v, r) => v + r.length, 0)}
                            </p>
                            {Object.entries(s.actors).map(([id, a]) => (
                                <details key={id}>
                                    <summary>
                                        {config.people[id].name} · {a.goal}
                                    </summary>
                                    <p>{a.reason}</p>
                                    <pre>
                                        {JSON.stringify({ характер: config.people[id].traits, ...a }, null, 2)}
                                    </pre>
                                </details>
                            ))}
                            <details>
                                <summary>Переписки и ожидания</summary>
                                {Object.entries(s.pairs).map(([key, p]) => (
                                    <details key={key}>
                                        <summary>
                                            {p.from} ↔ {p.to} · {p.phase}
                                        </summary>
                                        {s.logs[key]?.map((m) => (
                                            <p key={m.messageId}>
                                                {m.sender} · {m.text}
                                            </p>
                                        ))}
                                    </details>
                                ))}
                            </details>
                            <details>
                                <summary>Доступность сюжетных реплик</summary>
                                {Object.keys(config.nodes).map((k) => (
                                    <p key={k}>
                                        {k} · {game.reason(k) || 'условия выполнены'}
                                    </p>
                                ))}
                            </details>
                            <h2>События</h2>
                            {s.events
                                .slice(-40)
                                .reverse()
                                .map((e, i) => (
                                    <p key={i}>{e}</p>
                                ))}
                        </main>
                    )}
                </div>
            )}
        </AppearanceContext.Provider>
    )
}
