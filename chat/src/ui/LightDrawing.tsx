import { useEffect, useRef, useState } from 'react';
import { ornamentArt } from './particles/ornaments';

type Subject = { kind: 'title'; label: string } | { kind: 'tree' | 'back' } | { kind: 'ornament'; id: string; lit: boolean };

const controlOutlines = {
    tree: 'M0-18L-6-9H-3L-11 1H-6L-16 12H-2V16H2V12H16L6 1H11L3-9H6Z',
    back: 'M0-12L-13 0 0 12M-13 0H14',
};

export function LightDrawing(subject: Subject) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [ready, setReady] = useState(false);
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
        const stencil = mask.getContext('2d', { willReadFrequently: true });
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
            const outline = kind === 'ornament' ? ornamentArt(id).path : new Path2D(controlOutlines[kind]);
            stencil.stroke(outline);
        }

        const pixels = stencil.getImageData(0, 0, width, height).data;
        const spacing = kind === 'tree' ? 3 : 2;
        const dots: { x: number; y: number; variation: number }[] = [];
        for (let y = 1; y < height; y += spacing) {
            for (let x = 1; x < width; x += spacing) {
                const coverage = pixels[(width * y + x) * 4 + 3];
                if (coverage > 88) {
                    const variation = (x * 53 + y * 97 + x * y * 13) % 101 / 100;
                    dots.push({ x, y, variation });
                }
            }
        }

        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        context.setTransform(2, 0, 0, 2, 0, 0);
        const render = (progress: number) => {
            context.clearRect(0, 0, width, height);
            context.fillStyle = lit ? '#ffe6b6' : '#9a9081';
            for (const dot of dots) {
                const arrival = Math.max(0, Math.min(1, progress * 1.4 - dot.variation * 0.4));
                const drift = 1 - arrival;
                const radius = kind === 'title' ? 0.76 + dot.variation * 0.25 : 0.91;
                context.globalAlpha = arrival * (lit ? 0.68 + dot.variation * 0.32 : 0.66);
                context.beginPath();
                context.arc(
                    dot.x + drift * (dot.variation - 0.48) * 58,
                    dot.y + drift * Math.sin(dot.x) * 12,
                    radius,
                    0,
                    Math.PI * 2,
                );
                context.fill();
            }
        };

        let frame = 0;
        const start = performance.now();
        let lastDraw = -100;
        function animate(now: number) {
            const progress = motion.matches ? 1 : Math.min(1, (now - start) / 840);
            if (progress === 1 || now - lastDraw >= 42) {
                lastDraw = now;
                render(progress);
            }
            if (progress < 1) {
                frame = requestAnimationFrame(animate);
            }
        }
        if (kind === 'title' && !motion.matches) {
            frame = requestAnimationFrame(animate);
        } else {
            render(1);
        }
        setReady(true);
        return () => cancelAnimationFrame(frame);
    }, [kind, label, id, lit, width, height]);

    return (
        <>
            {kind === 'title' && <span className={ready ? 'light-title-label' : undefined}>{label}</span>}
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
