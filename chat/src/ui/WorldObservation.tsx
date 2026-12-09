import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import type { Conversation } from '../engine/state/game-state.ts';
import type { GameEngine } from '../engine/index.ts';
import type { WinterConfig } from '../content/scenarios/winter-rules.ts';
import { EventBack } from './EventBack';
const signals = {
    read: 'Читает',
    online: 'В сети',
    type: 'Печатает',
    wait: 'Пауза',
    reply: 'Ждёт ответа',
    idle: 'Пауза',
} as const;
function getSignal(conversation: Conversation): keyof typeof signals {
    if (conversation.phase === 'idle' && conversation.next.length > 0) {
        return 'reply';
    }
    return conversation.phase;
}
const characterHues = new Map([
    [
        'paplin',
        323
    ],
    [
        'player',
        271
    ],
]);
function characterAura(id: string) {
    const fallback = Array.from(id).reduce(
        (hue, letter) => (hue * 31 + letter.charCodeAt(0)) % 360,
        42,
    );
    return {
        '--actor-hue': characterHues.get(id) ?? fallback,
    } as CSSProperties;
}
function ConversationSignal({ signal }: { signal: keyof typeof signals }) {
    return (
        <span className="world-signal" data-signal={signal}>
            <i aria-hidden="true" />
            <span>{signals[signal]}</span>
        </span>
    );
}
const intentions: Readonly<Record<string, string>> = {
    ask: 'Хочет спросить',
    news: 'Делится новостями',
    dispute: 'Спорит',
    repair: 'Хочет помириться',
    help: 'Предлагает помощь',
    introduce: 'Знакомит',
    befriend: 'Хочет подружиться',
};
function formatEvent(event: string, name: (id: string) => string) {
    const [
        tick,
        body = '',
        intent,
        ...reason
    ] = event.split(' · ');
    const participants = /^([\w-]+) → ([\w-]+)$/.exec(body);
    if (participants && intent) {
        const [
            , sender,
            recipient
        ] = participants;
        return {
            tick,
            title: name(sender) + ' → ' + name(recipient),
            detail: [
                intentions[intent] ?? intent,
                ...reason
            ].join(' · '),
            gift: false,
        };
    }
    const parts = [
        body,
        intent,
        ...reason
    ].filter(Boolean).join(' · ');
    const readable = parts
        .replace(
            /^([\w-]+) узнал от ([\w-]+):/,
            (_, recipient, sender) => name(recipient) + ' узнал от ' + name(sender) + ':',
        )
        .replace(/^([\w-]+) начал /, (_, sender) => name(sender) + ' начал ');
    return {
        tick,
        title: readable,
        detail: '',
        gift: /^(Получена игрушка |На ёлке:)/.test(body),
    };
}
export function WorldObservation({
    game,
    config,
    onBack,
}: {
    game: GameEngine;
    config: WinterConfig;
    onBack(): void;
}) {
    const state = game.state;
    const storyIds = useMemo(
        () => Object.keys(config.nodes).filter((id) => !id.startsWith('incoming/')),
        [config],
    );
    const people = Object.entries(state.actors);
    const conversations = Object.entries(state.pairs);
    const signalCounts = {
        read: 0,
        online: 0,
        type: 0,
        wait: 0,
        reply: 0,
        idle: 0,
    };
    for (const [
        , conversation
    ] of conversations) {
        signalCounts[getSignal(conversation)]++;
    }
    const messageCount = Object.values(state.logs).reduce(
        (total, messages) => total + messages.length,
        0,
    );
    const name = (id: string) => config.people[id]?.name ?? id;
    const events = state.events
        .slice(-40)
        .reverse()
        .map((event) => formatEvent(event, name));
    return (
        <main className="world-observation">
            <header className="world-header">
                <EventBack onBack={onBack} />
                <div className="world-overview">
                    <h1>
                        Наблюдение
                        <br className="world-heading-break" /> за миром
                    </h1>
                    <dl className="world-stats">
                        <div className="world-time">
                            <dt>Игровое время</dt>
                            <dd>
                                {state.tick}
                                <span> с</span>
                            </dd>
                        </div>
                        <div>
                            <dt>Персонажи</dt>
                            <dd>{people.length}</dd>
                        </div>
                        <div>
                            <dt>Сообщения</dt>
                            <dd>{messageCount}</dd>
                        </div>
                    </dl>
                </div>
            </header>
            <div className="world-columns">
                <section className="world-section">
                    <h2>Персонажи</h2>
                    {people.map(([
                        id,
                        actor
                    ]) => (
                        <details
                            className="world-disclosure world-actor-entry"
                            key={id}
                            style={characterAura(id)}
                        >
                            <summary className="world-actor">
                                <span className="world-avatar" aria-hidden="true">
                                    {config.people[id].avatar}
                                </span>
                                <span className="world-actor-copy">
                                    <strong>{name(id)}</strong>
                                    <span>{intentions[actor.goal] ?? actor.goal}</span>
                                </span>
                            </summary>
                            <div className="world-disclosure-body">
                                {actor.reason && <p>{actor.reason}</p>}
                                <label className="world-energy">
                                    <span>Энергия</span>
                                    <meter min={0} max={100} value={actor.energy}>
                                        {actor.energy}
                                    </meter>
                                    <span>{actor.energy}</span>
                                </label>
                                <pre>
                                    {JSON.stringify(
                                        {
                                            характер: config.people[id].traits,
                                            ...actor,
                                        },
                                        null,
                                        2,
                                    )}
                                </pre>
                            </div>
                        </details>
                    ))}
                    <div className="world-diagnostics">
                        <details className="world-disclosure world-conversations">
                            <summary>
                                <span className="world-dispatch-mark" aria-hidden="true">
                                    <i />
                                    <i />
                                    <i />
                                </span>
                                <span className="world-actor-copy">
                                    <strong>Переписки и ожидания</strong>
                                    <small className="world-dispatch-count">
                                        В работе:{' '}
                                        {signalCounts.read + signalCounts.type + signalCounts.reply}
                                    </small>
                                </span>
                            </summary>
                            <div className="world-signal-overview" aria-label="Состояния переписок">
                                {(Object.keys(signals) as (keyof typeof signals)[]).map(
                                    (signal) => (
                                        <span className="world-signal-total" key={signal}>
                                            <ConversationSignal signal={signal} />
                                            <b>{signalCounts[signal]}</b>
                                        </span>
                                    ),
                                )}
                            </div>
                            <div className="world-disclosure-body">
                                {conversations.map(([
                                    key,
                                    pair
                                ]) => (
                                    <details
                                        className="world-disclosure world-conversation"
                                        key={key}
                                    >
                                        <summary>
                                            <span className="world-actor-copy">
                                                <strong>
                                                    {name(pair.from)} ↔ {name(pair.to)}
                                                </strong>
                                                <ConversationSignal signal={getSignal(pair)} />
                                            </span>
                                        </summary>
                                        <div className="world-disclosure-body">
                                            {state.logs[key]?.map((message) => (
                                                <p key={message.messageId}>
                                                    <strong>{name(message.sender)}</strong> ·{' '}
                                                    {message.text}
                                                </p>
                                            ))}
                                        </div>
                                    </details>
                                ))}
                            </div>
                        </details>
                        <details className="world-disclosure world-story">
                            <summary>
                                <i className="world-story-mark" aria-hidden="true" />
                                <strong>Доступность сюжетных реплик</strong>
                            </summary>
                            <div className="world-disclosure-body">
                                {storyIds.map((id) => (
                                    <p key={id}>
                                        <code>{id}</code> · {game.reason(id) || 'условия выполнены'}
                                    </p>
                                ))}
                            </div>
                        </details>
                    </div>
                </section>

                <section className="world-section world-feed">
                    <h2>События</h2>
                    {events.length ? (
                        <ol className="world-events">
                            {events.map(({ tick, title, detail, gift }, index) => (
                                <li key={state.events.length - index} data-gift={gift}>
                                    <span className="world-timestamp">{tick} с</span>
                                    <div className="world-event-copy">
                                        <strong>{title}</strong>
                                        {detail && <p>{detail}</p>}
                                    </div>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="world-empty">Пока нет событий.</p>
                    )}
                </section>
            </div>
        </main>
    );
}
