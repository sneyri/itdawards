import { useEffect, useRef } from 'react';
import { drawOrnament, ornamentArt } from './ornaments';
import { spread, treePainter } from './tree';
import { snowfall } from './snowfall';
import { auroraPainter } from './aurora';
import type { BranchPosition, TreeDesign } from '../treeDesign';

function stageGeometry(width: number, height: number) {
    const compact = width <= 700;
    return {
        compact,
        x: width * (compact ? 0.5 : 0.36),
        y: height * (compact ? 0.515 : 0.81),
        size: Math.min(height * (compact ? 0.41 : 0.64), width * (compact ? 1.04 : 0.66), 650),
    };
}

export function ParticleStage({ placed, design, editing, onPosition }: {
    placed: readonly string[];
    design: TreeDesign;
    editing: boolean;
    onPosition?: (position: BranchPosition) => void;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const current = useRef(placed);
    current.current = placed;
    const appearance = useRef({ design, editing });
    appearance.current = { design, editing };

    function positionAt(clientX: number, clientY: number) {
        if (!onPosition) return;
        const bounds = canvas.current!.getBoundingClientRect();
        const { x, y, size: baseSize } = stageGeometry(bounds.width, bounds.height);
        const size = baseSize * design.height;
        const height = (y - (clientY - bounds.top)) / size;
        if (height < 0.08 || height > 0.9) return;
        const branchHeight = Math.max(0.12, Math.min(0.84, height));
        const radius = size * 0.32 * spread(branchHeight) * design.width;
        const side = (clientX - bounds.left - x) / radius;
        if (Math.abs(side) > 1.2) return;
        onPosition?.({ height: branchHeight, angle: Math.asin(Math.max(-1, Math.min(1, side))) });
    }
    useEffect(() => {
        const element = canvas.current!;
        const ctx = element.getContext('2d');
        if (!ctx) return;
        const paint = treePainter();
        const snow = snowfall();
        const aura = auroraPainter();
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        const ornaments = new Map<string, { art: ReturnType<typeof ornamentArt>; since: number }>();
        for (const id of current.current) ornaments.set(id, { art: ornamentArt(id), since: -10 });
        let width = 0,
            height = 0,
            ratio = 1;
        let staticFrame = '';
        function resize() {
            width = element.clientWidth;
            height = element.clientHeight;
            ratio = Math.min(devicePixelRatio, width <= 700 ? 1.35 : 1.7);
            element.width = Math.round(width * ratio);
            element.height = Math.round(height * ratio);
            ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
            staticFrame = '';
        }
        const observer = new ResizeObserver(resize);
        observer.observe(element);
        resize();
        let frame = 0, previous = 0, time = 0;
        function render(now: number) {
            frame = requestAnimationFrame(render);
            const placed = current.current;
            if (document.hidden) {
                previous = 0;
                staticFrame = '';
                return;
            }
            const { design, editing } = appearance.current;
            const still = motion.matches || editing;
            if (still) {
                const signature = JSON.stringify([placed, design, editing]);
                if (signature === staticFrame) return;
                staticFrame = signature;
            } else {
                staticFrame = '';
            }
            const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
            previous = now;
            time += dt;
            const { compact, x, y, size: targetSize } = stageGeometry(width, height);
            const progress = still ? 1 : Math.min(1, time / 1.65);
            const revealed = progress * progress * (3 - 2 * progress);
            const size = targetSize * design.height * (0.92 + 0.08 * revealed);
            ctx!.clearRect(0, 0, width, height);
            const animationTime = still ? 0 : time;
            aura?.(ctx!, width, height, animationTime, revealed);
            snow(ctx!, width, height, animationTime);
            ctx!.save();
            ctx!.translate(x, 0);
            ctx!.scale(design.width, 1);
            paint(ctx!, 0, y, size, animationTime, revealed, compact ? 2760 : 4600);
            ctx!.restore();

            for (const id of ornaments.keys()) if (!placed.includes(id)) ornaments.delete(id);
            placed.forEach((id, index) => {
                let ornament = ornaments.get(id);
                if (!ornament) {
                    ornament = { art: ornamentArt(id), since: time };
                    ornaments.set(id, ornament);
                }
                const position = design.branches[id];
                const yFraction = position?.height ?? (0.24 + (index % 3) * 0.24 + (Math.floor(index / 3) % 4) * 0.04);
                const side = (index % 2 ? 1 : -1) * (0.78 - (index % 3) * 0.035);
                const phase = (position?.angle ?? Math.asin(side)) + animationTime * 0.2;
                const orbit = Math.sin(phase);
                // Задняя сторона кроны закрывает подвеску, у края она плавно уходит из виду.
                const visibility = Math.max(0, Math.min(1, 1 + Math.cos(phase) * 8));
                if (visibility === 0) return;
                const arrival = still ? 1 : 1 - (1 - Math.min(1, (time - ornament.since) / 0.95)) ** 3;
                drawOrnament(
                    ctx!,
                    ornament.art,
                    x + orbit * size * 0.32 * spread(yFraction) * design.width,
                    y - size * yFraction,
                    Math.min(1.9, Math.max(1.26, size / 320)),
                    arrival * revealed,
                    Math.sin(animationTime + index) * 0.08,
                    true,
                    visibility,
                );
            });
            if (design.title) {
                ctx!.save();
                ctx!.font = '500 ' + Math.round(size * 0.062) + 'px Segoe UI, sans-serif';
                ctx!.textAlign = 'center';
                ctx!.fillStyle = '#f2ddae';
                ctx!.shadowColor = '#000';
                ctx!.shadowBlur = 5;
                ctx!.fillText(design.title, x, y + 26, Math.min(width * 0.88, size * 0.85));
                ctx!.restore();
            }
        }
        frame = requestAnimationFrame(render);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, []);
    return <canvas ref={canvas} className="particle-stage" aria-hidden="true" data-editing={!!onPosition}
        onPointerUp={event => positionAt(event.clientX, event.clientY)} />;
}
