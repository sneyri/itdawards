import { useLayoutEffect, useRef } from 'react';
import type { WinterConfig } from '../content/scenarios/winter-rules.ts';
import { OrnamentArtwork } from './OrnamentArtwork';
import { LightDrawing } from './LightDrawing';
const illustratedOrnaments = new Set([
    'bell',
    'snow',
    'star'
]);
interface Props {
    config: WinterConfig;
    collected: readonly string[];
    placed: readonly string[];
    onPlace(id: string): void;
}
export function OrnamentCollection({ config, collected, placed, onPlace }: Props) {
    const ornaments = Object.entries(config.toys);
    const list = useRef<HTMLUListElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const moveFocus = useRef(false);
    useLayoutEffect(() => {
        if (moveFocus.current) {
            moveFocus.current = false;
            const next =
                list.current?.querySelector<HTMLButtonElement>('.ornament-action') ??
                heading.current;
            next?.focus();
        }
    }, [
        placed.length
    ]);
    return (
        <main className="collection">
            <header className="collection-header">
                <h1 ref={heading} tabIndex={-1}>
                    <LightDrawing kind="title" label="Украшения" />
                </h1>
                {ornaments.length > 0 && (
                    <div className="collection-count">
                        <span className="collection-lights" aria-hidden="true">
                            {ornaments.length <= 8 &&
                                ornaments.map(([
                                    id
                                ]) => (
                                    <i key={id} data-lit={collected.includes(id)} />
                                ))}
                        </span>
                        <p className="collection-progress">
                            Собрано {collected.length} из {ornaments.length}
                        </p>
                    </div>
                )}
            </header>
            <ul ref={list} className="ornament-list">
                {ornaments.map(([
                    id,
                    toy
                ]) => {
                    const hung = placed.includes(id);
                    const owned = collected.includes(id);
                    return (
                        <li
                            className="ornament-entry"
                            key={id}
                            data-id={id}
                            data-state={hung ? 'placed' : owned ? 'collected' : 'locked'}
                        >
                            {owned ? (
                                <OrnamentArtwork id={id} />
                            ) : illustratedOrnaments.has(id) ? (
                                <LightDrawing kind="ornament" id={id} lit={false} />
                            ) : (
                                <span
                                    className="ornament-illustration ornament-custom-icon"
                                    aria-hidden="true"
                                >
                                    {toy.icon}
                                </span>
                            )}
                            <div className="ornament-copy">
                                <strong>{toy.name}</strong>
                                <p className={owned ? undefined : 'ornament-source'}>
                                    {owned ? toy.description : config.people[toy.owner].name}
                                </p>
                            </div>
                            {hung ? (
                                <span className="ornament-status">
                                    <i aria-hidden="true" />
                                    На ёлке
                                </span>
                            ) : (
                                owned && (
                                    <button
                                        className="ornament-action light-control"
                                        onClick={(event) => {
                                            moveFocus.current =
                                                event.currentTarget.matches(':focus-visible');
                                            onPlace(id);
                                        }}
                                    >
                                        Повесить <i aria-hidden="true" />
                                    </button>
                                )
                            )}
                        </li>
                    );
                })}
            </ul>
            {ornaments.length > 0 && placed.length === ornaments.length && (
                <blockquote>{config.finale}</blockquote>
            )}
        </main>
    );
}
