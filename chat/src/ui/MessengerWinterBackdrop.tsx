import { useEffect, useRef } from 'react';
import { snowfall } from './particles/snowfall';

const bulbColors = ['#efc887', '#a6c6d7', '#ebd7b6'];

function lampGlow(color: string) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const context = sprite.getContext('2d')!;
    const light = context.createRadialGradient(32, 32, 1, 32, 32, 32);
    light.addColorStop(0, color + '7a');
    light.addColorStop(0.24, color + '2b');
    light.addColorStop(1, color + '00');
    context.fillStyle = light;
    context.fillRect(0, 0, 64, 64);
    return sprite;
}

export function MessengerWinterBackdrop() {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const element = canvas.current!;
        const context = element.getContext('2d');
        if (!context) {
            return;
        }
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        const renderSnow = snowfall();
        const glows = bulbColors.map(lampGlow);
        let width = 0;
        let height = 0;
        let previous = 0;
        let frame = 0;
        let time = 0;
        let dirty = true;

        function resize() {
            width = element.clientWidth;
            height = element.clientHeight;
            const scale = Math.min(window.devicePixelRatio, 1.5);
            element.width = Math.round(width * scale);
            element.height = Math.round(height * scale);
            context!.setTransform(scale, 0, 0, scale, 0, 0);
            dirty = true;
        }

        function paintGarland() {
            const brush = context!;
            const compact = width <= 660;
            const reach = compact ? width * 0.61 : Math.min(width * 0.39, 525);
            const drop = compact ? 28 : 64;
            const cableX = (position: number) => -18 + reach * position;
            const cableY = (position: number) =>
                -9 + drop * (1 - position) ** 2 + (compact ? 16 : 31) * Math.sin(position * Math.PI);
            brush.beginPath();
            brush.moveTo(cableX(0), cableY(0));
            for (let segment = 1; segment <= 40; segment++) {
                const position = segment / 40;
                brush.lineTo(cableX(position), cableY(position));
            }
            brush.strokeStyle = '#94837756';
            brush.lineWidth = 0.8;
            brush.stroke();

            const count = Math.max(5, Math.floor(reach / 37));
            for (let index = 0; index < count; index++) {
                const offset = Math.sin(index * 3.3) * 0.23;
                const position = (index + 0.66 + offset) / count;
                const x = cableX(position);
                const y = cableY(position) + (index % 3) * 1.5;
                const tone = index % 5 === 2 ? 1 : index % 3 === 0 ? 2 : 0;
                const size = 24 + index % 4 * 5;
                const twinkle = 0.76 + 0.20 * Math.sin(time * 0.87 + index * 1.93);
                brush.globalAlpha = twinkle;
                brush.drawImage(glows[tone], x - size / 2, y + 4 - size / 2, size, size);
                brush.fillStyle = bulbColors[tone];
                brush.beginPath();
                brush.ellipse(x, y + 4, 1.45, index % 3 === 0 ? 3 : 2.2, 0.2, 0, Math.PI * 2);
                brush.fill();
            }
            brush.globalAlpha = 1;
        }

        function render(now: number) {
            frame = requestAnimationFrame(render);
            if (document.hidden) {
                previous = 0;
                return;
            }
            if (!dirty && (motion.matches || now - previous < 32)) {
                return;
            }
            if (previous && !motion.matches) {
                time += Math.min(0.06, (now - previous) / 1000);
            }
            previous = now;
            dirty = false;
            context!.clearRect(0, 0, width, height);
            renderSnow(context!, width, height, time);
            paintGarland();
        }

        function refreshMotion() {
            time = 0;
            previous = 0;
            dirty = true;
        }
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(element);
        motion.addEventListener('change', refreshMotion);
        frame = requestAnimationFrame(render);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            motion.removeEventListener('change', refreshMotion);
        };
    }, []);

    return <canvas ref={canvas} className="messenger-winter-backdrop" aria-hidden="true" />;
}
