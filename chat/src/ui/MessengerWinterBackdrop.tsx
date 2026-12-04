import { useEffect, useRef } from 'react';
import { snowfall } from './particles/snowfall';

const bulbColors = ['#ffd389', '#eaca99', '#df9c8e', '#f6d9aa', '#a7c7ae'];

function lampGlow(color: string) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const context = sprite.getContext('2d')!;
    const light = context.createRadialGradient(32, 32, 1, 32, 32, 32);
    light.addColorStop(0, color + 'a8');
    light.addColorStop(0.24, color + '42');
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
            const end = width * (width <= 660 ? 0.72 : 0.87);
            const start = -22;
            const depth = width <= 660 ? 22 : 37;
            const cableY = (position: number) => 4 + Math.sin(position * Math.PI) * depth + Math.sin(position * 6) * 5;
            brush.beginPath();
            for (let segment = 0; segment <= 42; segment++) {
                const position = segment / 42;
                brush.lineTo(start + (end - start) * position, cableY(position));
            }
            brush.strokeStyle = '#76716688';
            brush.lineWidth = 1;
            brush.stroke();

            const count = Math.max(8, Math.floor(end / 37));
            for (let index = 0; index < count; index++) {
                const position = (index + 0.5) / count;
                const x = start + (end - start) * position;
                const y = cableY(position);
                const tone = index % bulbColors.length;
                const twinkle = 0.85 + 0.15 * Math.sin(time * 1.1 + index * 1.93);
                brush.globalAlpha = twinkle;
                brush.drawImage(glows[tone], x - 28, y - 22, 56, 56);
                brush.fillStyle = '#8b8170';
                brush.fillRect(x - 1.5, y, 3, 4);
                brush.fillStyle = bulbColors[tone];
                brush.beginPath();
                brush.ellipse(x, y + 6, 2.65, 3.95, 0.12, 0, Math.PI * 2);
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
