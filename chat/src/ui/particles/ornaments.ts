const known = {
    paplinToy: [
        '#a2e6bd',
        'M-2 -14 V-17 H2 V-14 M-4 -12 V-15 H4 V-12 M-8 2 Q-14 0 -13 -7 Q-12 -13 -8 -10 Q-4 -14 0 -12 Q4 -14 8 -10 Q12 -13 13 -7 Q14 0 8 2 M-8 -7 L0 -4 L8 -7 Q10 2 6 8 Q2 14 0 14 Q-2 14 -6 8 Q-10 2 -8 -7 Z M-6 -2 L-2 0 M6 -2 L2 0 M-1.5 3 Q0 1.5 1.5 3 Q0 5 -1.5 3 M-5 5 Q0 12 5 5 Q0 8 -5 5 M-5 10 Q-4 16 0 16 Q4 16 5 10',
    ],
    bell: [
        '#ffd69b',
        'M-10 4 Q-7 1 -7 -4 Q-7 -11 0 -11 Q7 -11 7 -4 Q7 1 10 4 Z M-4 8 Q0 13 4 8 M0 -14 V-17',
    ],
    snow: [
        '#c5ecff',
        'M0 -13 V13 M-11 -6.5 L11 6.5 M-11 6.5 L11 -6.5 M-4 -9 L0 -5 L4 -9 M-4 9 L0 5 L4 9 M-10 -2 L-5 -3 L-6 -8 M10 2 L5 3 L6 8 M-10 2 L-5 3 L-6 8 M10 -2 L5 -3 L6 -8',
    ],
    star: [
        '#f1d1a0',
        'M0 -13 L3.5 -4.5 L12 -4 L5.5 2 L7.5 11 L0 6 L-7.5 11 L-5.5 2 L-12 -4 L-3.5 -4.5 Z',
    ],
} as const;
type Speck = {
    x: number;
    y: number;
    radius: number;
    highlight: boolean;
    tint?: string;
};
type OrnamentArt = {
    color: string;
    path: Path2D;
    specks: Speck[];
    filled: boolean;
};
const ornamentCache = new Map<string, OrnamentArt>();
export function ornamentArt(id: string): OrnamentArt {
    const cached = ornamentCache.get(id);
    if (cached) {
        return cached;
    }
    const [
        color,
        outline
    ] = known[id as keyof typeof known] ?? [
        '#d3dbe7',
        'M0 -12 L9 0 L0 12 L-9 0 Z',
    ];
    const path = new Path2D(outline);
    const mask = document.createElement('canvas');
    mask.width = mask.height = 80;
    const stencil = mask.getContext('2d', {
        willReadFrequently: true,
    });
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
                    const x = (column - 40) / 2;
                    const y = (row - 40) / 2;
                    specks.push({
                        x: x + (variation - 11) * 0.037,
                        y: y + ((variation % 5) - 2) * 0.13,
                        radius: alpha > 105 ? 0.45 + variation * 0.012 : 0.27 + variation * 0.033,
                        highlight: alpha > 105 && variation % 4 === 0,
                        tint: id === 'paplinToy' ? paplinTint(x, y) : undefined,
                    });
                }
            }
        }
    }
    const art = {
        color,
        path,
        specks,
        filled: id !== 'snow',
    };
    ornamentCache.set(id, art);
    return art;
}
function paplinTint(x: number, y: number) {
    if (y < -13) {
        return '#f0cf93';
    }
    if ((y > 5 && y < 10 && Math.abs(x) < 5) ||
        (y > 10 && y < 17) || (y > 2 && y < 4 && Math.abs(x) < 2)) {
        return '#ff7779';
    }
    if (y > -7 && Math.abs(x) < 8 - Math.max(0, y - 5) * 0.45) {
        return '#f0eee4';
    }
    return '#a2e6bd';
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
        ctx.globalAlpha = solid * 0.85;
        ctx.strokeStyle = '#090d18';
        ctx.lineWidth = 4.5;
        ctx.stroke(art.path);
        ctx.globalAlpha = solid;
        ctx.fillStyle = art.color + '48';
        if (art.filled) {
            ctx.fill(art.path);
        }
        ctx.strokeStyle = art.color;
        ctx.lineWidth = 1.25;
        ctx.stroke(art.path);
        ctx.strokeStyle = '#e2c897';
        ctx.globalAlpha = solid * 0.66;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, -27);
        ctx.lineTo(0, -12);
        ctx.stroke();
    }
    // Пока игрушка появляется, контур собирается из отдельных искр.
    for (const speck of art.specks) {
        const distance = 1 + scatter * (speck.highlight ? 1.7 : 0.65);
        ctx.globalAlpha = appearance * (speck.highlight ? 1 : 0.82);
        ctx.fillStyle = speck.highlight ? '#fff0cf' : speck.tint ?? art.color;
        ctx.beginPath();
        ctx.arc(speck.x * distance, speck.y * distance, speck.radius, 0, Math.PI * 2);
        ctx.fill();
        if (speck.highlight) {
            ctx.globalAlpha = appearance * 0.2;
            ctx.beginPath();
            ctx.arc(speck.x * distance, speck.y * distance, speck.radius * 2.4, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}
