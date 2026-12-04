import type { GameEngine } from '../engine/index.ts';
import type { WinterConfig } from '../content/scenarios/winter-rules.ts';

const phases = { idle: 'Ожидает ответа', read: 'Читает', type: 'Печатает' };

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
    const people = Object.entries(state.actors);
    const messageCount = Object.values(state.logs).reduce((total, messages) => total + messages.length, 0);
    const events = state.events.slice(-40).reverse();
    const name = (id: string) => config.people[id]?.name ?? id;
    return (
        <main className="world-observation">
            <header className="world-header">
                <button className="winter-back" onClick={onBack}>
                    ← К перепискам
                </button>
                <h1>Наблюдение за миром</h1>
                <dl className="world-stats">
                    <div>
                        <dt>Игровая секунда</dt>
                        <dd>{state.tick}</dd>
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
            </header>
            <div className="world-columns">
                <section className="world-section">
                    <h2>Персонажи</h2>
                    {people.map(([id, actor]) => (
                        <details key={id}>
                            <summary>
                                <strong>{name(id)}</strong>
                                <span>{actor.goal}</span>
                            </summary>
                            {actor.reason && <p>{actor.reason}</p>}
                            <pre>
                                {JSON.stringify({ характер: config.people[id].traits, ...actor }, null, 2)}
                            </pre>
                        </details>
                    ))}
                    <details>
                        <summary>
                            <strong>Переписки и ожидания</strong>
                        </summary>
                        {Object.entries(state.pairs).map(([key, pair]) => (
                            <details key={key}>
                                <summary>
                                    <strong>
                                        {name(pair.from)} ↔ {name(pair.to)}
                                    </strong>
                                    <span>{phases[pair.phase]}</span>
                                </summary>
                                {state.logs[key]?.map((message) => (
                                    <p key={message.messageId}>
                                        <strong>{name(message.sender)}</strong> · {message.text}
                                    </p>
                                ))}
                            </details>
                        ))}
                    </details>
                    <details>
                        <summary>
                            <strong>Доступность сюжетных реплик</strong>
                        </summary>
                        {Object.keys(config.nodes).map((id) => (
                            <p key={id}>
                                <code>{id}</code> · {game.reason(id) || 'условия выполнены'}
                            </p>
                        ))}
                    </details>
                </section>
                <section className="world-section">
                    <h2>События</h2>
                    {events.length ? (
                        <ol className="world-events">
                            {events.map((event, index) => {
                                const [tick, ...message] = event.split(' · ');
                                return (
                                    <li key={`${state.events.length - index}`}>
                                        <span aria-label={`Игровая секунда ${tick}`}>{tick} с</span>
                                        <p>{message.join(' · ')}</p>
                                    </li>
                                );
                            })}
                        </ol>
                    ) : (
                        <p className="world-empty">Пока нет событий.</p>
                    )}
                </section>
            </div>
        </main>
    );
}
