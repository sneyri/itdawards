const known = {
    bell: ['#ffd69b', 'M-10 4 Q-7 1 -7 -4 Q-7 -11 0 -11 Q7 -11 7 -4 Q7 1 10 4 Z M-4 8 Q0 13 4 8 M0 -14 V-17'],
    snow: [
        '#c5ecff',
        'M0 -13 V13 M-11 -6.5 L11 6.5 M-11 6.5 L11 -6.5 M-4 -9 L0 -5 L4 -9 M-4 9 L0 5 L4 9 M-10 -2 L-5 -3 L-6 -8 M10 2 L5 3 L6 8 M-10 2 L-5 3 L-6 8 M10 -2 L5 -3 L6 -8',
    ],
    star: ['#f1d1a0', 'M0 -13 L3.5 -4.5 L12 -4 L5.5 2 L7.5 11 L0 6 L-7.5 11 L-5.5 2 L-12 -4 L-3.5 -4.5 Z'],
} as const;

type Speck = { x: number; y: number; radius: number; highlight: boolean };
type OrnamentArt = { color: string; path: Path2D; specks: Speck[]; filled: boolean };
const ornamentCache = new Map<string, OrnamentArt>();

export function ornamentArt(id: string): OrnamentArt {
    const cached = ornamentCache.get(id);
    if (cached) {
        return cached;
    }

    const [color, outline] = known[id as keyof typeof known] ?? ['#d3dbe7', 'M0 -12 L9 0 L0 12 L-9 0 Z'];
    const path = new Path2D(outline);
    const mask = document.createElement('canvas');
    mask.width = mask.height = 80;
    const stencil = mask.getContext('2d', { willReadFrequently: true });
    const specks: Speck[] = [];
    if (stencil) {
        stencil.setTransform(2, 0, 0, 2, 40, 40);
        stencil.lineJoin = 'round';
        stencil.lineCap = 'round';
        stencil.lineWidth = id === 'snow' ? 2.1 : 1.8;
        stencil.stroke(path);
        stencil.globalAlpha = 0.24;
        if (id !== 'snow') {
            stencil.fill(path);
        }
        const pixels = stencil.getImageData(0, 0, 80, 80).data;
        for (let row = 2; row < 78; row += 3) {
            for (let column = 2; column < 78; column += 3) {
                const alpha = pixels[(row * 80 + column) * 4 + 3];
                const variation = (row * 31 + column * 19 + row * column) % 23;
                if (alpha > 105 || (alpha > 35 && variation < 7)) {
                    specks.push({
                        x: (column - 40) / 2 + (variation - 11) * 0.037,
                        y: (row - 40) / 2 + (variation % 5 - 2) * 0.13,
                        radius: alpha > 105 ? 0.45 + variation * 0.012 : 0.27 + variation * 0.033,
                        highlight: alpha > 105 && variation % 4 === 0,
                    });
                }
            }
        }
    }
    const art = { color, path, specks, filled: id !== 'snow' };
    ornamentCache.set(id, art);
    return art;
}

export function drawOrnament(
    ctx: CanvasRenderingContext2D,
    art: OrnamentArt,
    x: number,
    y: number,
    size: number,
    appearance: number,
    sway: number,
    hanging = false,
    visibility = 1,
) {
    ctx.save();
    const scatter = 1 - appearance;
    ctx.translate(x, y - scatter * 30);
    ctx.rotate(sway);
    ctx.scale(size, size);

    if (hanging) {
        const solid = Math.max(0, (appearance - 0.4) / 0.6);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // Тёмная кромка отделяет подвеску от ярких частиц позади неё.
        ctx.globalAlpha = solid * visibility * 0.85;
        ctx.strokeStyle = '#090d18';
        ctx.lineWidth = 4.5;
        ctx.stroke(art.path);

        ctx.globalAlpha = solid * visibility;
        ctx.fillStyle = art.color + '48';
        if (art.filled) {
            ctx.fill(art.path);
        }
        ctx.strokeStyle = art.color;
        ctx.lineWidth = 1.25;
        ctx.stroke(art.path);

        ctx.strokeStyle = '#e2c897';
        ctx.globalAlpha = solid * visibility * 0.66;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, -27);
        ctx.lineTo(0, -12);
        ctx.stroke();
    }

    // Пока игрушка появляется, контур собирается из отдельных искр.
    for (const speck of art.specks) {
        const distance = 1 + scatter * (speck.highlight ? 1.7 : 0.65);
        ctx.globalAlpha = appearance * visibility * (speck.highlight ? 1 : 0.82);
        ctx.fillStyle = speck.highlight ? '#fff0cf' : art.color;
        ctx.beginPath();
        ctx.arc(speck.x * distance, speck.y * distance, speck.radius, 0, Math.PI * 2);
        ctx.fill();
        if (speck.highlight) {
            ctx.globalAlpha = appearance * visibility * 0.2;
            ctx.beginPath();
            ctx.arc(speck.x * distance, speck.y * distance, speck.radius * 2.4, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}
