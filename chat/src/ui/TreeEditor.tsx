import { useState } from 'react';
import type { WinterConfig } from '../content/scenarios/winter-rules';
import type { TreeDesign, BranchPosition } from './treeDesign';

export function TreeEditor({ config, design, collected, selected, onDesign, onSelect, onPosition, onClose }: {
    config: WinterConfig;
    design: TreeDesign;
    collected: readonly string[];
    selected: string | null;
    onDesign(design: TreeDesign): void;
    onSelect(id: string): void;
    onPosition(position: BranchPosition): void;
    onClose(): void;
}) {
    const [status, setStatus] = useState('');
    const branch = selected ? design.branches[selected] ?? { height: 0.45, angle: 0 } : null;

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
        context.drawImage(scene, (scene.width * (compact ? 0.5 : 0.36)) - width / 2, 0, width, height, 0, 0, width, height);
        output.toBlob(async blob => {
            if (!blob) return;
            try {
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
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

    return <main className="collection tree-editor">
        <header><h1>Моя ёлка</h1><button className="light-control" onClick={onClose}>Готово</button></header>
        <label>Ширина <input type="range" min=".65" max="1.6" step=".05" value={design.width}
            onChange={event => onDesign({ ...design, width: Number(event.target.value) })} /></label>
        <label>Высота ёлки <input type="range" min=".65" max="1" step=".05" value={design.height}
            onChange={event => onDesign({ ...design, height: Number(event.target.value) })} /></label>
        <label>Подпись <input type="text" maxLength={44} value={design.title} placeholder="По желанию"
            onChange={event => onDesign({ ...design, title: event.target.value })} /></label>
        {collected.length > 0 && <fieldset>
            <legend>Игрушки</legend>
            <div className="tree-editor-toys">
                {collected.map(id => <button key={id} aria-pressed={id === selected} onClick={() => onSelect(id)}>
                    {config.toys[id]?.name ?? id}
                </button>)}
            </div>
            {branch && <>
                <p>Коснись ветки, чтобы повесить или передвинуть игрушку.</p>
                <details>
                    <summary>Точная позиция</summary>
                    <label>Высота <input type="range" min=".12" max=".84" step=".01" value={branch.height}
                        onChange={event => onPosition({ ...branch, height: Number(event.target.value) })} /></label>
                    <label>По веткам <input type="range" min="-1.57" max="1.57" step=".01" value={branch.angle}
                        onChange={event => onPosition({ ...branch, angle: Number(event.target.value) })} /></label>
                </details>
            </>}
        </fieldset>}
        <button className="tree-export light-control" onClick={exportImage}>Скопировать ёлку</button>
        <p role="status">{status}</p>
    </main>;
}
