import { useEffect, useRef } from 'react';
import type { WinterConfig } from '../content/scenarios/winter-rules.ts';
import { drawOrnament, ornamentArt } from './particles/ornaments';

const illustrationInk = new Map([
    ['bell', '#90601b'],
    ['snow', '#315b79'],
    ['star', '#934652'],
]);

function OrnamentIllustration({ id }: { id: string }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const context = canvas.current?.getContext('2d');
        if (!context) return;
        context.clearRect(0, 0, 112, 112);
        const illustration = ornamentArt(id);
        const ink = illustrationInk.get(id) ?? '#446561';
        drawOrnament(context, { ...illustration, color: ink }, 56, 58, 2.5, 1, 0, false);
    }, [id]);
    return (
        <canvas ref={canvas} width={112} height={112} className="ornament-illustration" aria-hidden="true" />
    );
}

interface Props {
    config: WinterConfig;
    collected: readonly string[];
    placed: readonly string[];
    onPlace(id: string): void;
    onBack(): void;
}

export function OrnamentCollection({ config, collected, placed, onPlace, onBack }: Props) {
    const ornaments = Object.entries(config.toys);
    return (
        <main className="collection">
            <button className="winter-back" onClick={onBack}>
                ← К перепискам
            </button>
            <header className="collection-header">
                <h1>Украшения</h1>
                <span>
                    {collected.length} из {ornaments.length} собрано
                </span>
            </header>
            <ul className="ornament-list">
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
                            {illustrationInk.has(id) ? (
                                <OrnamentIllustration id={id} />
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
                                    <button className="ornament-action" onClick={() => onPlace(id)}>
                                        Повесить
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
