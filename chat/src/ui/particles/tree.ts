import { radiusAt } from '../treeDesign';
const turn = Math.PI * 2;
const palette = [
    '#8db5a8',
    '#a5cced',
    '#e9f0eb',
    '#e6b678',
    '#fff0cd'
];
function randomSource() {
    let seed = 12031;
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}
export function spread(height: number) {
    return Math.pow(1 - height, 0.83);
}
export function makeParticles() {
    const random = randomSource();
    return Array.from(
        {
            length: 4600,
        },
        (_, index) => {
            const ribbon = index >= 3450;
            const y = ribbon ? (index - 3450) / 1150 : random() ** 1.18;
            const theta = ribbon ? y * turn * 6 + (random() - 0.5) * 0.35 : random() * turn;
            const tier = 0.89 + 0.11 * Math.cos(y * turn * 6.5);
            const radius = spread(y) * (ribbon ? 1.03 : tier * (0.24 + 0.76 * random() ** 0.55));
            return {
                y,
                radius,
                branch: radius / Math.max(spread(y), 0.0001),
                sin: Math.sin(theta),
                cos: Math.cos(theta),
                phase: random() * turn,
                tint: ribbon ? 3 + (random() > 0.42 ? 1 : 0) : Math.floor(random() * 3),
                size: 0.8 + random() ** 3 * 2.15,
                ribbon,
                halo: index % 12 === 0,
            };
        },
    );
}
function glow(color: string) {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 64;
    const ctx = sheet.getContext('2d')!;
    const soft = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    soft.addColorStop(0, color);
    soft.addColorStop(0.16, color + '96');
    soft.addColorStop(0.4, color + '24');
    soft.addColorStop(1, color + '00');
    ctx.fillStyle = soft;
    ctx.fillRect(0, 0, 64, 64);
    return sheet;
}
export function treePainter() {
    const particles = makeParticles();
    const halos = palette.map(glow);
    const mist = glow('#7499c7');
    const flecks = particles.filter((_, index) => index % 31 === 0);
    return (
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        height: number,
        time: number,
        reveal: number,
        count: number,
        profile?: number[],
    ) => {
        const scale = height / 580;
        const angle = time * 0.2 + 0.35;
        const sine = Math.sin(angle),
            cosine = Math.cos(angle);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.19 * reveal;
        ctx.drawImage(mist, x - height * 0.52, y - height * 1.03, height * 1.04, height * 1.46);
        for (const p of flecks) {
            const drift = p.phase + time * 0.25;
            const altitude = (p.y + time * 0.028) % 1;
            const orbit = height * (0.23 + 0.44 * p.radius);
            ctx.globalAlpha =
                (0.17 + 0.27 * Math.sin(drift * 2) ** 2) * Math.sin(altitude * Math.PI) * reveal;
            ctx.fillStyle = palette[p.tint];
            ctx.fillRect(
                x + Math.cos(drift) * orbit,
                y - height * (altitude - 0.03),
                1.2 * scale,
                1.2 * scale,
            );
        }
        for (let index = 0; index < particles.length; index++) {
            const p = particles[index];
            if (count < particles.length && index % 5 >= 3) continue;
            const opacity = Math.max(0, Math.min(1, (reveal - p.y * 0.76) * 4.3));
            if (opacity === 0) continue;
            const radius =
                (0.72 + 0.28 * reveal) * (profile ? radiusAt(p.y, profile) * p.branch : p.radius);
            const side = p.cos * cosine - p.sin * sine;
            const depth = p.sin * cosine + p.cos * sine;
            const perspective = 1 + depth * radius * 0.15;
            const px = x + side * radius * height * 0.32 * perspective;
            const py = y - p.y * height + depth * radius * height * 0.071;
            const twinkle = 0.65 + 0.35 * Math.sin(p.phase + time * 1.7) ** 2;
            const size = p.size * perspective * scale;
            ctx.globalAlpha =
                opacity * twinkle * (p.ribbon ? 0.67 + depth * 0.2 : 0.35 + depth * 0.17);
            ctx.fillStyle = palette[p.tint];
            ctx.fillRect(px - size * 0.5, py - size * 0.5, size, size);
            if (p.halo)
                ctx.drawImage(halos[p.tint], px - size * 5, py - size * 5, size * 10, size * 10);
        }
        ctx.globalAlpha = Math.min(1, Math.max(0, (reveal - 0.72) * 5));
        const tip = height * (0.21 + 0.018 * Math.sin(time * 1.3));
        const top = y - height;
        ctx.drawImage(halos[4], x - tip / 2, top - tip / 2, tip, tip);
        const ray = Math.max(3, height * 0.017);
        ctx.fillStyle = '#fff2da';
        ctx.beginPath();
        ctx.moveTo(x, top - ray);
        ctx.quadraticCurveTo(x + 1, top - 1, x + ray * 0.62, top);
        ctx.quadraticCurveTo(x + 1, top + 1, x, top + ray);
        ctx.quadraticCurveTo(x - 1, top + 1, x - ray * 0.62, top);
        ctx.quadraticCurveTo(x - 1, top - 1, x, top - ray);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
    };
}
