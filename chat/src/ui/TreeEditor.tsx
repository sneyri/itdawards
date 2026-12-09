import { useState } from 'react';
import type { WinterConfig } from '../content/scenarios/winter-rules';
import type { TreeDesign } from './treeDesign';
import { OrnamentArtwork } from './OrnamentArtwork';
export function TreeEditor({
    config,
    design,
    collected,
    selected,
    onDesign,
    onSelect,
    drawing,
    onDraw,
    onUndo,
    onClose,
}: {
    config: WinterConfig;
    design: TreeDesign;
    collected: readonly string[];
    selected: string | null;
    onDesign(design: TreeDesign): void;
    onSelect(id: string): void;
    drawing: boolean;
    onDraw(): void;
    onUndo?: () => void;
    onClose(): void;
}) {
    const [
        status,
        setStatus
    ] = useState('');
    const [
        addingTitle,
        showTitle
    ] = useState(false);
    function exportImage() {
        const scene = document.querySelector<HTMLCanvasElement>('.particle-stage');
        if (!scene) return;
        const compact = scene.clientWidth <= 700;
        const width = Math.round(scene.width * (compact ? 1 : 0.66));
        const height = Math.round(scene.height * (compact ? 0.6 : 0.94));
        const output = document.createElement('canvas');
        output.width = width;
        output.height = height;
        const context = output.getContext('2d');
        if (!context) return;
        context.fillStyle = '#050609';
        context.fillRect(0, 0, width, height);
        context.drawImage(
            scene,
            scene.width * (compact ? 0.5 : 0.36) - width / 2,
            0,
            width,
            height,
            0,
            0,
            width,
            height,
        );
        output.toBlob(async (blob) => {
            if (!blob) return;
            try {
                await navigator.clipboard.write([
                    new ClipboardItem({
                        'image/png': blob,
                    }),
                ]);
                setStatus('Ёлка скопирована');
            } catch {
                const url = URL.createObjectURL(blob);
                const download = document.createElement('a');
                download.href = url;
                download.download = 'моя-ёлка.png';
                download.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                setStatus('Ёлка скачана как PNG');
            }
        }, 'image/png');
    }
    return (
        <main className="tree-editor" aria-label="Редактор ёлки">
            <p className="tree-tool-hint">
                {drawing
                    ? 'Проведи пальцем или мышью по краю кроны'
                    : 'Коснись ветки, чтобы повесить игрушку'}
            </p>
            <div className="tree-tools" aria-label="Инструменты">
                <button className="tree-etch" aria-pressed={drawing} onClick={onDraw}>
                    <svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true">
                        <path
                            d="M4 19c4 0 2-7 6-7l3 .2L20 4M15 4h5v5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                    Контур
                </button>
                {collected.map((id) => (
                    <button
                        className="tree-tool-ornament"
                        key={id}
                        aria-pressed={!drawing && id === selected}
                        title={config.toys[id]?.name ?? id}
                        aria-label={config.toys[id]?.name ?? id}
                        onClick={() => onSelect(id)}
                    >
                        <OrnamentArtwork id={id} />
                    </button>
                ))}
                <button onClick={() => showTitle(!addingTitle)} aria-expanded={addingTitle}>
                    Подпись
                </button>
            </div>
            {addingTitle && (
                <input
                    className="tree-title-input"
                    aria-label="Подпись"
                    type="text"
                    maxLength={44}
                    value={design.title}
                    placeholder="Напиши пару слов"
                    onChange={(event) =>
                        onDesign({
                            ...design,
                            title: event.target.value,
                        })
                    }
                />
            )}
            <div className="tree-editor-actions">
                <button disabled={!onUndo} onClick={onUndo}>
                    Отменить штрих
                </button>
                <button onClick={exportImage}>Скопировать ёлку</button>
                <button className="tree-editor-done" onClick={onClose}>
                    Готово
                </button>
            </div>
            <span role="status">{status}</span>
        </main>
    );
}
