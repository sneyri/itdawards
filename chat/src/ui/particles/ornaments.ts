const known = {
    bell: ['#ffd69b', 'M-10 4 Q-7 1 -7 -4 Q-7 -11 0 -11 Q7 -11 7 -4 Q7 1 10 4 Z M-4 8 Q0 13 4 8 M0 -14 V-17'],
    snow: [
        '#c5ecff',
        'M0 -13 V13 M-11 -6.5 L11 6.5 M-11 6.5 L11 -6.5 M-4 -9 L0 -5 L4 -9 M-4 9 L0 5 L4 9 M-10 -2 L-5 -3 L-6 -8 M10 2 L5 3 L6 8 M-10 2 L-5 3 L-6 8 M10 -2 L5 -3 L6 -8',
    ],
    star: ['#ffc7e0', 'M0 -13 L3.5 -4.5 L12 -4 L5.5 2 L7.5 11 L0 6 L-7.5 11 L-5.5 2 L-12 -4 L-3.5 -4.5 Z'],
} as const;

export function ornamentArt(id: string): { color: string; path: Path2D } {
    const [color, outline] = known[id as keyof typeof known] ?? ['#ddd3ff', 'M0 -12 L9 0 L0 12 L-9 0 Z'];
    return { color, path: new Path2D(outline) };
}

export function drawOrnament(
    ctx: CanvasRenderingContext2D,
    art: ReturnType<typeof ornamentArt>,
    x: number,
    y: number,
    size: number,
    appearance: number,
    sway: number,
    luminous = true,
) {
    ctx.save();
    ctx.translate(x, y - (1 - appearance) * 46);
    ctx.rotate(sway);
    ctx.scale(size * (0.4 + appearance * 0.6), size * (0.4 + appearance * 0.6));
    ctx.globalAlpha = appearance;
    ctx.shadowBlur = luminous ? 18 : 0;
    ctx.shadowColor = art.color;
    ctx.strokeStyle = art.color;
    ctx.fillStyle = art.color + '35';
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.fill(art.path);
    ctx.stroke(art.path);
    if (appearance < 1) {
        ctx.globalAlpha = (1 - appearance) * 0.6;
        ctx.beginPath();
        ctx.arc(0, 0, 17 + appearance * 32, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}
