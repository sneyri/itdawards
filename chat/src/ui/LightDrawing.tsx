import { useEffect, useRef, useState } from 'react';
import { ornamentArt } from './particles/ornaments';
type Subject =
    | {
        kind: 'title';
        label: string;
    }
    | {
        kind: 'tree' | 'back';
    }
    | {
        kind: 'ornament';
        id: string;
        lit: boolean;
    };
const controlOutlines = {
    tree: 'M0-18L-6-9H-3L-11 1H-6L-16 12H-2V16H2V12H16L6 1H11L3-9H6Z',
    back: 'M0-12L-13 0 0 12M-13 0H14',
};
export function LightDrawing(subject: Subject) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [
        ready,
        setReady
    ] = useState(false);
    const kind = subject.kind;
    const label = kind === 'title' ? subject.label : '';
    const id = kind === 'ornament' ? subject.id : '';
    const lit = kind !== 'ornament' || subject.lit;
    const width = kind === 'title' ? 278 : 44;
    const height = kind === 'title' ? 52 : 44;
    useEffect(() => {
        const output = canvas.current;
        const context = output?.getContext('2d');
        if (!context) {
            return;
        }
        const mask = document.createElement('canvas');
        mask.width = width;
        mask.height = height;
        const stencil = mask.getContext('2d', {
            willReadFrequently: true,
        });
        if (!stencil) {
            return;
        }
        if (kind === 'title') {
            stencil.font = '700 39px Arial, sans-serif';
            stencil.textBaseline = 'middle';
            stencil.fillText(label, 2, height / 2, width - 8);
        } else {
            stencil.translate(width / 2, height / 2 + 1);
            stencil.lineCap = 'round';
            stencil.lineJoin = 'round';
            stencil.lineWidth = 2.3;
            const outline =
                kind === 'ornament' ? ornamentArt(id).path : new Path2D(controlOutlines[kind]);
            stencil.stroke(outline);
        }
        const pixels = stencil.getImageData(0, 0, width, height).data;
        const spacing = kind === 'tree' ? 3 : 2;
        const dots: {
            x: number;
            y: number;
            variation: number;
            offsetX: number;
            offsetY: number;
        }[] = [];
        for (let y = 1; y < height; y += spacing) {
            for (let x = 1; x < width; x += spacing) {
                const coverage = pixels[(width * y + x) * 4 + 3];
                if (coverage > 88) {
                    const variation = ((x * 53 + y * 97 + x * y * 13) % 101) / 100;
                    dots.push({
                        x,
                        y,
                        variation,
                        offsetX: 0,
                        offsetY: 0,
                    });
                }
            }
        }
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        context.setTransform(2, 0, 0, 2, 0, 0);
        let pointer: {
            x: number;
            y: number;
        } | null = null;
        const influenceRadius = 21;
        const render = (progress: number, elapsed: number, reduceMotion: boolean) => {
            let moving = false;
            const easing = 1 - Math.exp(-elapsed / 58);
            context.clearRect(0, 0, width, height);
            context.fillStyle = lit ? '#ffe6b6' : '#9a9081';
            for (const dot of dots) {
                const arrival = Math.max(0, Math.min(1, progress * 1.4 - dot.variation * 0.4));
                const drift = 1 - arrival;
                let targetX = 0;
                let targetY = 0;
                if (pointer && !reduceMotion && progress === 1) {
                    const dx = dot.x - pointer.x;
                    const dy = dot.y - pointer.y;
                    const distance = Math.hypot(dx, dy);
                    if (distance > 0 && distance < influenceRadius) {
                        const push = 5.6 * (1 - distance / influenceRadius) ** 2;
                        targetX = (dx / distance) * push;
                        targetY = (dy / distance) * push;
                    }
                }
                dot.offsetX = reduceMotion ? 0 : dot.offsetX + (targetX - dot.offsetX) * easing;
                dot.offsetY = reduceMotion ? 0 : dot.offsetY + (targetY - dot.offsetY) * easing;
                if (Math.abs(targetX - dot.offsetX) + Math.abs(targetY - dot.offsetY) > 0.025) {
                    moving = true;
                } else {
                    dot.offsetX = targetX;
                    dot.offsetY = targetY;
                }
                const radius = kind === 'title' ? 0.76 + dot.variation * 0.25 : 0.91;
                context.globalAlpha = arrival * (lit ? 0.68 + dot.variation * 0.32 : 0.66);
                context.beginPath();
                context.arc(
                    dot.x + drift * (dot.variation - 0.48) * 58 + dot.offsetX,
                    dot.y + drift * Math.sin(dot.x) * 12 + dot.offsetY,
                    radius,
                    0,
                    Math.PI * 2,
                );
                context.fill();
            }
            return moving;
        };
        let frame = 0;
        const start = performance.now();
        let lastDraw = start;
        function schedule() {
            if (!frame) {
                frame = requestAnimationFrame(animate);
            }
        }
        function animate(now: number) {
            frame = 0;
            const progress = motion.matches ? 1 : Math.min(1, (now - start) / 840);
            const moving = render(progress, Math.min(42, now - lastDraw), motion.matches);
            lastDraw = now;
            if (progress < 1 || moving) {
                schedule();
            }
        }
        function movePointer(event: PointerEvent) {
            if (motion.matches || event.pointerType === 'touch' || !output) {
                return;
            }
            const bounds = output.getBoundingClientRect();
            pointer = {
                x: ((event.clientX - bounds.left) * width) / bounds.width,
                y: ((event.clientY - bounds.top) * height) / bounds.height,
            };
            schedule();
        }
        function resetPointer() {
            pointer = null;
            schedule();
        }
        if (kind === 'title') {
            output?.addEventListener('pointermove', movePointer);
            output?.addEventListener('pointerleave', resetPointer);
            motion.addEventListener('change', resetPointer);
            if (!motion.matches) {
                schedule();
            } else {
                render(1, 0, true);
            }
        } else {
            render(1, 0, true);
        }
        setReady(true);
        return () => {
            cancelAnimationFrame(frame);
            output?.removeEventListener('pointermove', movePointer);
            output?.removeEventListener('pointerleave', resetPointer);
            motion.removeEventListener('change', resetPointer);
        };
    }, [
        kind,
        label,
        id,
        lit,
        width,
        height
    ]);
    return (
        <>
            {kind === 'title' && (
                <span className={ready ? 'light-title-label' : undefined}>{label}</span>
            )}
            <canvas
                ref={canvas}
                className={`light-drawing light-drawing-${kind}`}
                width={width * 2}
                height={height * 2}
                hidden={!ready}
                aria-hidden="true"
            />
        </>
    );
}
