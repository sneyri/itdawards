import type { WinterConfig } from '../content/scenarios/winter-rules.ts';
import { OrnamentArtwork } from './OrnamentArtwork';
import { LightDrawing } from './LightDrawing';

const illustratedOrnaments = new Set(['bell', 'snow', 'star']);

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
            <button type="button" className="tree-back light-control" onClick={onBack}>
                <LightDrawing kind="back" />
                <span>К перепискам</span>
            </button>
            <header className="collection-header">
                <h1><LightDrawing kind="title" label="Украшения" /></h1>
                {ornaments.length > 0 && (
                    <p className="collection-progress">Собрано {collected.length} из {ornaments.length}</p>
                )}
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
                                    <button className="ornament-action light-control" onClick={() => onPlace(id)}>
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
