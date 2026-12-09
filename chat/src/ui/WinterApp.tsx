import { defaultTreeDesign } from './treeDesign';
import { EventBack } from './EventBack';
import { LightDrawing } from './LightDrawing';
import { useEffect, useRef, useState } from 'react';
import { load, progressKey, restartSession } from './progress.ts';
import { AppearanceContext, Sidebar, ChatHeader, MessageList } from './components.tsx';
import { ParticleStage } from './particles/ParticleStage';
import { OrnamentCollection } from './OrnamentCollection';
import { OrnamentReward } from './OrnamentReward';
import { WorldObservation } from './WorldObservation';
export function WinterApp() {
    const [
            world,
            setWorld
        ] = useState(load),
        { game, config, progress, ornamentMessages, place } = world,
        s = game.state;
    const [
            peer,
            open
        ] = useState<string | null>(null),
        [
            panel,
            panelTo
        ] = useState<'game' | 'tree' | 'debug'>('game');
    const [
        , refresh
    ] = useState(0);
    const [
            query,
            search
        ] = useState(''),
        [
            searching,
            toggleSearch
        ] = useState(false),
        [
            notice,
            setNotice
        ] = useState(world.warning);
    const [
        seen,
        mark
    ] = useState<Record<string, number>>({});
    const [
        debug,
        setDebug
    ] = useState(false);
    const currentGame = useRef(game);
    const toggleDebug = () => setDebug((enabled) => !enabled);
    const redraw = () => refresh((value) => value + 1);
    useEffect(() => {
        function save() {
            if (currentGame.current !== game) {
                return;
            }
            try {
                localStorage.setItem(progressKey(config), game.save());
            } catch {
                setNotice(
                    'Память браузера заполнена или недоступна. Прогресс только в этой вкладке.',
                );
            }
        }
        const timer = setInterval(() => {
            if (currentGame.current === game && !document.hidden) {
                game.tick();
                redraw();
                if (game.state.tick % 5 === 0) save();
            }
        }, 1000);
        window.addEventListener('pagehide', save);
        return () => {
            clearInterval(timer);
            window.removeEventListener('pagehide', save);
            save();
        };
    }, [
        game,
        config
    ]);
    function openChat(id: string | null) {
        open(id);
        panelTo('game');
        search('');
        toggleSearch(false);
    }
    function restart() {
        if (!window.confirm('Начать заново? Прогресс мессенджера будет сброшен.')) {
            return;
        }
        const next = restartSession(config, localStorage);
        currentGame.current = next.game;
        setWorld(next);
        setNotice(next.warning);
        mark({});
        openChat(null);
    }

    const P = config.player;
    const activeActor = peer ? s.actors[peer] : undefined;
    const ids = [
        ...new Set([
            ...s.actors[P].contacts,
            ...Object.values(s.pairs).flatMap((p) =>
                p.from === P ? [
                    p.to
                ] : p.to === P ? [
                    p.from
                ] : [],
            ),
        ]),
    ];
    const contacts = ids.map((id) => {
        const history = game.history(id),
            preview = history.at(-1);
        return {
            contact: {
                id,
                name: config.people[id].name,
                presence: !game.isBlocked(id) && game.isOnline(id) ? 'online' as const : undefined,
            },
            debugRelations: debug
                ? {
                    ...s.actors[id].relations[P],
                }
                : undefined,
            preview,
            ownPreview: preview?.sender === P,
            typing: game.isTyping(id),
            unread:
                peer === id && panel === 'game'
                    ? 0
                    : history.filter((m) => m.target === P && m.messageId > (seen[id] ?? 0)).length,
        };
    });
    const pair = peer ? game.chat(peer) : undefined,
        choices = peer ? game.choices(peer) : [],
        revision = pair?.revision ?? 0;
    const chat = peer
        ? {
            contact: {
                id: peer,
                name: config.people[peer].name,
                presence: game.isBlocked(peer) ? undefined : game.isOnline(peer) ? 'online' as const : 'offline' as const,
            },
            theme: pair?.theme,
            waiting: !!pair && pair.phase !== 'idle',
            typing: game.isTyping(peer),
            blocked: game.isBlocked(peer),
            canIgnore: pair?.phase === 'idle' && pair.to === P && !!pair.next.length,
            choices: choices.map((c, index) => ({
                text: c.text,
                index,
            })),
            messages: game.history(peer),
        }
        : null;
    const last = chat?.messages.at(-1)?.messageId;
    useEffect(() => {
        if (panel === 'game' && peer && last)
            mark((prev) => ({
                ...prev,
                [peer]: last,
            }));
    }, [
        peer,
        last,
        panel
    ]);
    return (
        <AppearanceContext.Provider value={config.people}>
            {panel === 'tree' && (
                <ParticleStage
                    placed={progress.placed}
                    design={defaultTreeDesign}
                    editing={false}
                />
            )}
            <div className="winter-shell" data-panel={panel}>
                <nav className="event-bar" aria-label="Разделы">
                    <button type="button" className="session-reset" onClick={restart}>
                        Начать заново
                    </button>
                    {panel === 'tree' ? (
                        <EventBack onBack={() => panelTo('game')} />
                    ) : (
                        <button
                            className="tree-button light-control"
                            onClick={() => panelTo('tree')}
                        >
                            <LightDrawing kind="tree" />
                            <span>Ёлка</span>
                        </button>
                    )}
                </nav>
                {notice && <output role="status">{notice}</output>}
                {(panel === 'game' || panel === 'tree') && (
                    <main
                        inert={panel !== 'game'}
                        id="messenger"
                        className="messenger"
                        data-open={!!chat}
                    >
                        <Sidebar
                            contacts={contacts}
                            selected={peer}
                            onOpen={openChat}
                            onDebug={toggleDebug}
                            debug={debug}
                        />
                        {chat && peer ? (
                            <section className="thread" key={peer}>
                                <ChatHeader
                                    chat={chat}
                                    onBack={() => openChat(null)}
                                    onDebug={toggleDebug}
                                    debug={debug}
                                    searchOpen={searching}
                                    onSearch={() => toggleSearch(!searching)}
                                />
                                {debug && activeActor && (
                                    <div
                                        className="chat-debug-details"
                                        aria-label="Состояние персонажа"
                                    >
                                        <span>Mood: {activeActor.mood}</span>
                                        <span>Energy: {activeActor.energy}</span>
                                        <span>Goal: {activeActor.goal}</span>
                                        <span>Reason: {activeActor.reason}</span>
                                        <span>Ready: {activeActor.ready}</span>
                                        <span>
                                            Блокировка: {game.isBlocked(peer) ? 'да' : 'нет'}
                                        </span>
                                        <button type="button" onClick={() => panelTo('debug')}>
                                            Наблюдение за миром
                                        </button>
                                    </div>
                                )}
                                {searching && (
                                    <input
                                        className="thread-search"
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
                                    renderAttachment={(message, fresh) => {
                                        const ornamentId = ornamentMessages[message.messageId];
                                        const ornament = config.toys[ornamentId];
                                        if (!ornament) return null;
                                        return (
                                            <OrnamentReward
                                                id={ornamentId}
                                                name={ornament.name}
                                                fresh={fresh}
                                                onOpen={() => panelTo('tree')}
                                            />
                                        );
                                    }}
                                />
                                <div className="reply-dock">
                                    {chat.blocked ? (
                                        <p className="thread-blocked" role="status">
                                            <span className="thread-lock" aria-hidden="true" />
                                            Пользователь вас заблокировал
                                        </p>
                                    ) : (
                                        <section className="composer" aria-label="Варианты ответа">
                                            {choices.map((c) => (
                                                <button
                                                    className="reply-option"
                                                    key={c.id}
                                                    onClick={() => {
                                                        game.choose(peer, c.id, revision);
                                                        redraw();
                                                    }}
                                                >
                                                    {c.text}
                                                </button>
                                            ))}
                                            {chat.canIgnore && !game.isStoryActive(peer) && (
                                                <button
                                                    className="ignore-reply"
                                                    onClick={() => {
                                                        game.ignore(peer);
                                                        redraw();
                                                    }}
                                                >
                                                    Не отвечать
                                                </button>
                                            )}
                                        </section>
                                    )}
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
                        onPlace={(id) => {
                            place(id);
                            redraw();
                        }}
                    />
                )}
                {panel === 'debug' && (
                    <WorldObservation game={game} config={config} onBack={() => panelTo('game')} />
                )}
            </div>
        </AppearanceContext.Provider>
    );
}
