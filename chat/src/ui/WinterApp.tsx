import { useEffect, useState } from 'react'
import { winterBook } from '../content/winter.ts'
import { inspect } from '../novel/validate.ts'
import { session } from '../novel/session.ts'
import type { Book } from '../novel/model.ts'
import { AppearanceContext, Sidebar, ChatHeader, MessageList } from './components.tsx'
import artwork from './artwork.json'
import { Workshop } from './Workshop.tsx'
const editionKey = 'itd.winter.edition.1'
function progressKey(book: Book) {
    let hash = 2166136261
    for (const char of JSON.stringify(book)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
    return 'itd.winter.progress.' + (hash >>> 0)
}
function load() {
    let book = winterBook()
    try {
        const custom = localStorage.getItem(editionKey)
        if (custom) {
            const parsed = JSON.parse(custom)
            if (inspect(parsed).some((i) => i.level === 'error')) throw Error()
            book = parsed
        }
        return {
            book,
            game: session(book, Date.now(), localStorage.getItem(progressKey(book)) ?? undefined),
            warning: '',
        }
    } catch {
        return { book, game: session(book, Date.now()), warning: 'Не удалось восстановить прошлую сессию.' }
    }
}
export function WinterApp() {
    const [world, changeWorld] = useState(load),
        { game, book } = world,
        s = game.state
    const [peer, open] = useState<string | null>(null),
        [panel, panelTo] = useState<'game' | 'tree' | 'debug' | 'editor'>('game')
    const [testing, test] = useState(false),
        [normal, keepNormal] = useState(world),
        [, refresh] = useState(0)
    const [query, search] = useState(''),
        [searching, toggleSearch] = useState(false),
        [notice, setNotice] = useState(world.warning)
    const [page, setPage] = useState(0)
    const [socialMode, setSocialMode] = useState(false)
    const [seen, mark] = useState<Record<string, number>>({})
    const redraw = () => refresh((v) => v + 1)
    useEffect(() => {
        if (panel === 'editor') return
        function save() {
            if (!testing)
                try {
                    localStorage.setItem(progressKey(book), game.save())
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
        setPage(0)
        setSocialMode(false)
        open(id)
        panelTo('game')
        search('')
        toggleSearch(false)
    }
    const P = book.player,
        full = Object.keys(book.toys).length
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
            contact: { id, name: book.people[id].name },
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
        choices = peer ? game.choices(peer, socialMode ? 'social' : 'all', page) : [],
        revision = pair?.revision ?? 0
    const chat = peer
        ? {
              contact: { id: peer, name: book.people[peer].name },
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
    function preview(b: Book, opening?: string) {
        const copy = structuredClone(b)
        if (opening) copy.opening = opening
        if (!testing) keepNormal(world)
        const trial = session(copy, 1)
        setNotice(
            trial.state.seq
                ? ''
                : 'Для этой сцены не выполнено условие: ' +
                      trial.reason(copy.opening) +
                      '. Его можно настроить в карточке персонажа.',
        )
        changeWorld({ book: copy, game: trial, warning: '' })
        test(true)
        const n = copy.nodes[copy.opening]
        openChat(n.from === copy.player ? n.to : n.to === copy.player ? n.from : null)
    }
    return (
        <AppearanceContext.Provider value={book.people}>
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
                <div className="winter-shell">
                    <nav className="event-bar">
                        <strong>✦ {book.title}</strong>
                        <button onClick={() => panelTo(panel === 'tree' ? 'game' : 'tree')}>
                            Ёлка · {s.placed.length}/{full}
                        </button>
                        <button onClick={() => panelTo('editor')}>
                            {testing ? 'К черновику' : 'Мастерская'}
                        </button>
                        {testing && <span>Пробная сессия</span>}
                    </nav>
                    {panel === 'game' && s.collected.length > s.placed.length && (
                        <button className="reward-notice" onClick={() => panelTo('tree')}>
                            🎄 В коллекции ·{' '}
                            {s.collected
                                .filter((id) => !s.placed.includes(id))
                                .map((id) => book.toys[id].name)
                                .join(', ')}
                            . Украсить ёлку →
                        </button>
                    )}
                    {notice && <output role="status">{notice}</output>}
                    {panel === 'game' && (
                        <main id="messenger" className="messenger" data-open={!!chat}>
                            <Sidebar
                                contacts={contacts}
                                selected={peer}
                                onOpen={openChat}
                                onDebug={() => panelTo('debug')}
                                debug={false}
                            />
                            {chat && peer ? (
                                <section className="thread" key={peer}>
                                    <span
                                        aria-hidden="true"
                                        dangerouslySetInnerHTML={{ __html: artwork.wallpaper }}
                                    />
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
                                            aria-label="Поиск в переписке"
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
                                            {!chat.waiting && !chat.canIgnore && (
                                                <button
                                                    className="topic-switch"
                                                    onClick={() => setSocialMode(!socialMode)}
                                                >
                                                    {socialMode ? 'К сюжетным темам' : 'Обычный разговор'}
                                                </button>
                                            )}
                                            {choices[0]?.id !==
                                                game.choices(peer, socialMode ? 'social' : 'all', page + 1)[0]
                                                    ?.id && (
                                                <button
                                                    className="topic-switch"
                                                    onClick={() => setPage(page + 1)}
                                                >
                                                    Другие варианты
                                                </button>
                                            )}
                                            {choices.map((c) => (
                                                <button
                                                    className="reply-option"
                                                    key={c.id}
                                                    onClick={() => {
                                                        game.choose(peer, c.id, revision, page)
                                                        setPage(0)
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
                                    <div className="winter-symbol">✳</div>
                                    <h2>Полночная почта</h2>
                                    <p>
                                        Откройте сообщение от{' '}
                                        {book.people[book.nodes[book.opening].from].name}.
                                    </p>
                                    <small>Персонажи и их истории вымышлены.</small>
                                </section>
                            )}
                        </main>
                    )}
                    {panel === 'tree' && (
                        <main className="winter-page">
                            <button onClick={() => panelTo('game')}>← К перепискам</button>
                            <h1>Ёлка эфира</h1>
                            <div className="festive-tree" aria-label="Украшенная ёлка">
                                <span>★</span>
                                <div className="branches" />
                                <div className="decorations">
                                    {s.placed.map((k) => (
                                        <i key={k} title={book.toys[k].name}>
                                            {book.toys[k].icon}
                                        </i>
                                    ))}
                                </div>
                            </div>
                            {full > 0 && s.placed.length === full && <blockquote>{book.finale}</blockquote>}
                            <h2>
                                Коллекция · {s.collected.length}/{full}
                            </h2>
                            {Object.entries(book.toys).map(([id, t]) => (
                                <section className="ornament" key={id}>
                                    <b>{t.icon}</b>
                                    <div>
                                        <strong>{t.name}</strong>
                                        <p>
                                            {s.collected.includes(id)
                                                ? t.description
                                                : 'У персонажа ' + book.people[t.owner].name}
                                        </p>
                                    </div>
                                    {s.placed.includes(id) ? (
                                        <small>На ёлке</small>
                                    ) : s.collected.includes(id) ? (
                                        <button
                                            onClick={() => {
                                                game.place(id)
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
                                        {book.people[id].name} · {a.goal}
                                    </summary>
                                    <p>{a.reason}</p>
                                    <pre>
                                        {JSON.stringify({ характер: book.people[id].traits, ...a }, null, 2)}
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
                                {Object.keys(book.nodes).map((k) => (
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
