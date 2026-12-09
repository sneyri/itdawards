import type { CSSProperties } from 'react';
import { OrnamentArtwork } from './OrnamentArtwork';
const sparks = Array.from(
    {
        length: 12,
    },
    (_, index) => {
        const angle = (index * Math.PI) / 6;
        const distance = 35 + (index % 4) * 11;
        return {
            '--spark-x': Math.cos(angle) * distance + 'px',
            '--spark-y': Math.sin(angle) * distance + 'px',
            '--spark-delay': (index % 3) * 35 + 'ms',
        } as CSSProperties;
    },
);
export function OrnamentReward({
    id,
    name,
    fresh,
    onOpen,
}: {
    id: string;
    name: string;
    fresh: boolean;
    onOpen(): void;
}) {
    return (
        <div className="ornament-reward">
            <div className="reward-art" key={id} data-fresh={fresh}>
                <div className="reward-halo" aria-hidden="true" />
                {fresh && (
                    <div className="reward-sparks" aria-hidden="true">
                        {sparks.map((style, index) => (
                            <i key={index} style={style} />
                        ))}
                    </div>
                )}
                <OrnamentArtwork id={id} />
            </div>
            <div className="reward-copy" role="status">
                <span>Получено украшение</span>
                <strong>{name}</strong>
            </div>
            <button type="button" className="ornament-action light-control" onClick={onOpen}>
                К ёлке
                <i aria-hidden="true" />
            </button>
        </div>
    );
}
