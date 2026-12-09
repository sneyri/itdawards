import { useEffect, useRef } from 'react';
import { drawOrnament, ornamentArt } from './ornaments';
import { treePainter } from './tree';
import { snowfall } from './snowfall';
import { auroraPainter } from './aurora';
import { radiusAt, type BranchPosition, type TreeDesign } from '../treeDesign';
function stageGeometry(width: number, height: number) {
    const compact = width <= 700;
    return {
        compact,
        x: width * (compact ? 0.5 : 0.36),
        y: height * (compact ? 0.515 : 0.81),
        size: Math.min(height * (compact ? 0.41 : 0.64), width * (compact ? 1.04 : 0.66), 650),
    };
}
export function ParticleStage({
    placed,
    design,
    editing,
    onPosition,
    onDraw,
}: {
    placed: readonly string[];
    design: TreeDesign;
    editing: boolean;
    onDraw?: (profile: number[]) => void;
    onPosition?: (position: BranchPosition) => void;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const current = useRef(placed);
    current.current = placed;
    const appearance = useRef({
        design,
        editing,
    });
    appearance.current = {
        design,
        editing,
    };
    const stroke = useRef<{
        pointer: number;
        profile: number[];
        level?: number;
        radius?: number;
    } | null>(null);
    function drawAt(clientX: number, clientY: number) {
        const drawing = stroke.current;
        if (!drawing) return;
        const bounds = canvas.current!.getBoundingClientRect();
        const { x, y, size: baseSize } = stageGeometry(bounds.width, bounds.height);
        const size = baseSize * design.height;
        const height = (y - (clientY - bounds.top)) / size;
        if (height < -0.1 || height > 1.1) return;
        const level = Math.round(Math.min(1, Math.max(0, height)) * 24);
        const radius = Math.min(
            1.65,
            Math.max(0.05, Math.abs(clientX - bounds.left - x) / (size * 0.32 * design.width)),
        );
        const from = drawing.level ?? level;
        const previousRadius = drawing.radius ?? radius;
        for (let row = Math.min(from, level); row <= Math.max(from, level); row++) {
            const mix = from === level ? 1 : (row - from) / (level - from);
            drawing.profile[row] = previousRadius + (radius - previousRadius) * mix;
        }
        drawing.level = level;
        drawing.radius = radius;
    }
    function positionAt(clientX: number, clientY: number) {
        if (!onPosition) return;
        const bounds = canvas.current!.getBoundingClientRect();
        const { x, y, size: baseSize } = stageGeometry(bounds.width, bounds.height);
        const size = baseSize * design.height;
        const height = (y - (clientY - bounds.top)) / size;
        if (height < 0.08 || height > 0.9) return;
        const branchHeight = Math.max(0.12, Math.min(0.84, height));
        const radius = size * 0.32 * radiusAt(branchHeight, design.profile) * design.width;
        const side = (clientX - bounds.left - x) / radius;
        if (Math.abs(side) > 1.2) return;
        onPosition?.({
            height: branchHeight,
            angle: Math.asin(Math.max(-1, Math.min(1, side))),
        });
    }
    useEffect(() => {
        const element = canvas.current!;
        const ctx = element.getContext('2d');
        if (!ctx) return;
        const paint = treePainter();
        const snow = snowfall();
        const aura = auroraPainter();
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        const ornaments = new Map<
            string,
            {
                art: ReturnType<typeof ornamentArt>;
                since: number;
            }
        >();
        for (const id of current.current)
            ornaments.set(id, {
                art: ornamentArt(id),
                since: -10,
            });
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
        let frame = 0,
            previous = 0,
            time = 0;
        function render(now: number) {
            frame = requestAnimationFrame(render);
            const placed = current.current;
            if (document.hidden) {
                previous = 0;
                staticFrame = '';
                return;
            }
            const { design, editing } = appearance.current;
            const profile = stroke.current?.profile ?? design.profile;
            const still = motion.matches || editing;
            if (still) {
                const signature = JSON.stringify([
                    placed,
                    design,
                    editing,
                    profile
                ]);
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
            paint(ctx!, 0, y, size, animationTime, revealed, compact ? 2760 : 4600, profile);
            ctx!.restore();
            for (const id of ornaments.keys()) if (!placed.includes(id)) ornaments.delete(id);
            placed.forEach((id, index) => {
                let ornament = ornaments.get(id);
                if (!ornament) {
                    ornament = {
                        art: ornamentArt(id),
                        since: time,
                    };
                    ornaments.set(id, ornament);
                }
                const position = design.branches[id];
                const yFraction =
                    position?.height ??
                    0.24 + (index % 3) * 0.24 + (Math.floor(index / 3) % 4) * 0.04;
                const side = (index % 2 ? 1 : -1) * (0.78 - (index % 3) * 0.035);
                const orbit =
                    (position ? Math.sin(position.angle) : side) +
                    Math.sin(animationTime * 0.47 + index * 2.4) * 0.11;
                const radius = radiusAt(yFraction, profile);
                const arrival = still
                    ? 1
                    : 1 - (1 - Math.min(1, (time - ornament.since) / 0.95)) ** 3;
                drawOrnament(
                    ctx!,
                    ornament.art,
                    x + orbit * radius * size * 0.32 * design.width,
                    y - size * yFraction,
                    Math.min(1.9, Math.max(1.26, size / 320)),
                    arrival * revealed,
                    Math.sin(animationTime + index) * 0.08,
                    true,
                );
            });
            if (stroke.current?.level !== undefined) {
                const height = stroke.current.level / 24;
                const radius = radiusAt(height, profile) * size * 0.32 * design.width;
                ctx!.fillStyle = '#ffe7b4';
                for (const side of [
                    -1,
                    1
                ]) {
                    ctx!.beginPath();
                    ctx!.arc(x + radius * side, y - height * size, 3.5, 0, Math.PI * 2);
                    ctx!.fill();
                }
            }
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
    return (
        <canvas
            ref={canvas}
            className="particle-stage"
            aria-hidden="true"
            data-editing={!!onPosition || !!onDraw}
            onPointerDown={(event) => {
                if (!onDraw || !event.isPrimary || event.button !== 0) return;
                stroke.current = {
                    pointer: event.pointerId,
                    profile:
                        design.profile?.slice() ??
                        Array.from(
                            {
                                length: 25,
                            },
                            (_, row) => Math.max(0.05, radiusAt(row / 24)),
                        ),
                };
                event.currentTarget.setPointerCapture(event.pointerId);
                drawAt(event.clientX, event.clientY);
            }}
            onPointerMove={(event) => {
                if (stroke.current?.pointer === event.pointerId)
                    drawAt(event.clientX, event.clientY);
            }}
            onPointerUp={(event) => {
                const drawing = stroke.current;
                if (drawing?.pointer === event.pointerId) {
                    drawAt(event.clientX, event.clientY);
                    stroke.current = null;
                    if (drawing.level !== undefined) onDraw?.(drawing.profile);
                } else if (event.isPrimary && event.button === 0) {
                    positionAt(event.clientX, event.clientY);
                }
            }}
            onLostPointerCapture={(event) => {
                if (stroke.current?.pointer === event.pointerId) stroke.current = null;
            }}
        />
    );
}
