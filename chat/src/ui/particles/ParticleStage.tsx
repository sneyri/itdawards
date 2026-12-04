import { useEffect, useRef } from 'react';
import { drawOrnament, ornamentArt } from './ornaments';
import { spread, treePainter } from './tree';

type View = 'intro' | 'game' | 'chat' | 'tree' | 'hidden';

export function ParticleStage({ view, placed }: { view: View; placed: readonly string[] }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const current = useRef({ view, placed });
    current.current = { view, placed };
    useEffect(() => {
        const element = canvas.current!;
        const ctx = element.getContext('2d');
        if (!ctx) return;
        const paint = treePainter();
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        const ornaments = new Map<string, { art: ReturnType<typeof ornamentArt>; since: number }>();
        for (const id of current.current.placed) ornaments.set(id, { art: ornamentArt(id), since: -10 });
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
            time = 0,
            introTime = 0,
            revealed = 0;
        let x = 0,
            y = 0,
            size = 0;
        function render(now: number) {
            frame = requestAnimationFrame(render);
            const { view, placed } = current.current;
            if (document.hidden || view === 'hidden' || view === 'chat') {
                previous = 0;
                staticFrame = '';
                return;
            }
            if (motion.matches) {
                const signature = `${view}:${element.width}:${element.height}:${JSON.stringify(placed)}`;
                if (signature === staticFrame) return;
                staticFrame = signature;
            } else {
                staticFrame = '';
            }
            const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
            const immediate = size === 0 || motion.matches;
            previous = now;
            time += dt;
            if (view === 'intro') introTime += dt;
            const compact = width <= 700;
            const tree = view === 'tree',
                intro = view === 'intro';
            const anchorX = width * (intro || compact ? 0.5 : tree ? 0.36 : 0.64);
            const anchorY = height * (intro ? 0.69 : compact ? (tree ? 0.54 : 0.365) : 0.81);
            const availableHeight = intro
                ? height * 0.56
                : compact
                  ? height * (tree ? 0.41 : 0.25)
                  : height * 0.64;
            const targetSize = Math.min(availableHeight, width * (compact ? 1.04 : 0.66), 650);
            const blend = immediate ? 1 : 1 - Math.exp(-dt * 4.6);
            x += (anchorX - x) * blend;
            y += (anchorY - y) * blend;
            size += (targetSize - size) * blend;
            const targetReveal = intro ? Math.min(1, introTime / 2.35) : 1;
            revealed += ((motion.matches ? 1 : targetReveal) - revealed) * blend;
            ctx!.clearRect(0, 0, width, height);
            const animationTime = motion.matches ? 0 : time;
            paint(ctx!, x, y, size, animationTime, revealed, compact ? 2760 : 4600);

            for (const id of ornaments.keys()) if (!placed.includes(id)) ornaments.delete(id);
            placed.forEach((id, index) => {
                let ornament = ornaments.get(id);
                if (!ornament) {
                    ornament = { art: ornamentArt(id), since: time };
                    ornaments.set(id, ornament);
                }
                const yFraction = 0.26 + (index % 3) * 0.22 + (Math.floor(index / 3) % 4) * 0.04;
                const side = (index % 2 ? 1 : -1) * (0.46 + (index % 3) * 0.12);
                const orbit = side + Math.sin(animationTime * 0.47 + index * 2.4) * 0.14;
                const arrival = motion.matches ? 1 : 1 - (1 - Math.min(1, (time - ornament.since) / 0.95)) ** 3;
                drawOrnament(
                    ctx!,
                    ornament.art,
                    x + orbit * size * 0.32 * spread(yFraction),
                    y - size * yFraction,
                    Math.max(0.68, size / 490),
                    arrival,
                    Math.sin(animationTime + index) * 0.09,
                );
            });
        }
        frame = requestAnimationFrame(render);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, []);
    return <canvas ref={canvas} className="particle-stage" data-view={view} aria-hidden="true" />;
}
