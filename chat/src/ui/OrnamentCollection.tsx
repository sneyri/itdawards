import { useLayoutEffect, useRef } from 'react';
import type { WinterConfig } from '../content/scenarios/winter-rules.ts';
import { OrnamentArtwork } from './OrnamentArtwork';
import { LightDrawing } from './LightDrawing';

const illustratedOrnaments = new Set(['bell', 'snow', 'star']);

interface Props {
    config: WinterConfig;
    collected: readonly string[];
    placed: readonly string[];
    onPlace(id: string): void;
    onEdit(): void;
}

export function OrnamentCollection({ config, collected, placed, onPlace, onEdit }: Props) {
    const ornaments = Object.entries(config.toys);
    const list = useRef<HTMLUListElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const moveFocus = useRef(false);

    useLayoutEffect(() => {
        if (moveFocus.current) {
            moveFocus.current = false;
            const next = list.current?.querySelector<HTMLButtonElement>('.ornament-action') ?? heading.current;
            next?.focus();
        }
    }, [placed.length]);
    return (
        <main className="collection">
            <header className="collection-header">
                <h1 ref={heading} tabIndex={-1}><LightDrawing kind="title" label="Украшения" /></h1>
                {ornaments.length > 0 && (
                    <p className="collection-progress">Собрано {collected.length} из {ornaments.length}</p>
                )}
            </header>
            <ul ref={list} className="ornament-list">
                {ornaments.map(([id, toy]) => {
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
                                <LightDrawing kind="ornament" id={id} lit={owned || hung} />
                            ) : (
                                <span className="ornament-illustration ornament-custom-icon" aria-hidden="true">
                                    {toy.icon}
                                </span>
                            )}
                            <div className="ornament-copy">
                                <strong>{toy.name}</strong>
                                <p>
                                    {owned ? toy.description : 'У персонажа ' + config.people[toy.owner].name}
                                </p>
                            </div>
                            {hung ? (
                                <span className="ornament-status">На ёлке</span>
                            ) : (
                                owned && (
                                    <button
                                        className="ornament-action light-control"
                                        onClick={event => {
                                            moveFocus.current = event.currentTarget.matches(':focus-visible');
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
            <button className="tree-export light-control" onClick={onEdit}>Настроить ёлку</button>
            {ornaments.length > 0 && placed.length === ornaments.length && (
                <blockquote>{config.finale}</blockquote>
            )}
        </main>
    );
}
