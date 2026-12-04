import { useEffect, useRef } from 'react';
import { drawOrnament, ornamentArt } from './ornaments';
import { spread, treePainter } from './tree';
import { snowfall } from './snowfall';
import { auroraPainter } from './aurora';

export function ParticleStage({ placed }: { placed: readonly string[] }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const current = useRef(placed);
    current.current = placed;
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
            if (motion.matches) {
                const signature = JSON.stringify(placed);
                if (signature === staticFrame) return;
                staticFrame = signature;
            } else {
                staticFrame = '';
            }
            const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0;
            previous = now;
            time += dt;
            const compact = width <= 700;
            const x = width * (compact ? 0.5 : 0.36);
            const y = height * (compact ? 0.515 : 0.81);
            const targetSize = Math.min(height * (compact ? 0.41 : 0.64), width * (compact ? 1.04 : 0.66), 650);
            const progress = motion.matches ? 1 : Math.min(1, time / 1.65);
            const revealed = progress * progress * (3 - 2 * progress);
            const size = targetSize * (0.92 + 0.08 * revealed);
            ctx!.clearRect(0, 0, width, height);
            const animationTime = motion.matches ? 0 : time;
            aura?.(ctx!, width, height, animationTime, revealed);
            snow(ctx!, width, height, animationTime);
            paint(ctx!, x, y, size, animationTime, revealed, compact ? 2760 : 4600);

            for (const id of ornaments.keys()) if (!placed.includes(id)) ornaments.delete(id);
            placed.forEach((id, index) => {
                let ornament = ornaments.get(id);
                if (!ornament) {
                    ornament = { art: ornamentArt(id), since: time };
                    ornaments.set(id, ornament);
                }
                const yFraction = 0.24 + (index % 3) * 0.24 + (Math.floor(index / 3) % 4) * 0.04;
                const side = (index % 2 ? 1 : -1) * (0.78 - (index % 3) * 0.035);
                const orbit = side + Math.sin(animationTime * 0.47 + index * 2.4) * 0.11;
                const arrival = motion.matches ? 1 : 1 - (1 - Math.min(1, (time - ornament.since) / 0.95)) ** 3;
                drawOrnament(
                    ctx!,
                    ornament.art,
                    x + orbit * size * 0.32 * spread(yFraction),
                    y - size * yFraction,
                    Math.min(1.9, Math.max(1.26, size / 320)),
                    arrival * revealed,
                    Math.sin(animationTime + index) * 0.08,
                    true,
                );
            });
        }
        frame = requestAnimationFrame(render);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, []);
    return <canvas ref={canvas} className="particle-stage" aria-hidden="true" />;
}
