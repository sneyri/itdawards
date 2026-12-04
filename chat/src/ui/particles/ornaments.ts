const known = {
    bell: ['#ffd69b', 'M-10 4 Q-7 1 -7 -4 Q-7 -11 0 -11 Q7 -11 7 -4 Q7 1 10 4 Z M-4 8 Q0 13 4 8 M0 -14 V-17'],
    snow: [
        '#c5ecff',
        'M0 -13 V13 M-11 -6.5 L11 6.5 M-11 6.5 L11 -6.5 M-4 -9 L0 -5 L4 -9 M-4 9 L0 5 L4 9 M-10 -2 L-5 -3 L-6 -8 M10 2 L5 3 L6 8 M-10 2 L-5 3 L-6 8 M10 -2 L5 -3 L6 -8',
    ],
    star: ['#ffc7e0', 'M0 -13 L3.5 -4.5 L12 -4 L5.5 2 L7.5 11 L0 6 L-7.5 11 L-5.5 2 L-12 -4 L-3.5 -4.5 Z'],
} as const;

export function ornamentArt(id: string): { id: string; color: string; path: Path2D } {
    const [color, outline] = known[id as keyof typeof known] ?? ['#ddd3ff', 'M0 -12 L9 0 L0 12 L-9 0 Z'];
    return { id, color, path: new Path2D(outline) };
}

export function drawOrnament(
    ctx: CanvasRenderingContext2D,
    art: ReturnType<typeof ornamentArt>,
    x: number,
    y: number,
    size: number,
    appearance: number,
    sway: number,
) {
    ctx.save();
    ctx.translate(x, y - (1 - appearance) * 46);
    ctx.rotate(sway);
    ctx.scale(size * (0.4 + appearance * 0.6), size * (0.4 + appearance * 0.6));
    ctx.globalAlpha = appearance;
    const metal = ctx.createLinearGradient(-12, -10, 12, 8);
    metal.addColorStop(0, '#221e35');
    metal.addColorStop(0.24, art.color);
    metal.addColorStop(0.40, '#fff7e2');
    metal.addColorStop(0.56, art.color + '70');
    metal.addColorStop(0.8, '#30243a');
    metal.addColorStop(1, art.color);

    ctx.shadowBlur = 13;
    ctx.shadowColor = art.color + 'ae';
    ctx.strokeStyle = '#fff0d7';
    ctx.fillStyle = metal;
    ctx.lineWidth = 0.95;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (art.id !== 'snow') {
        ctx.fill(art.path);
    } else {
        ctx.lineWidth = 1.25;
    }
    ctx.stroke(art.path);
    ctx.shadowBlur = 0;

    // Грани и отражения остаются внутри силуэта при любом масштабе.
    if (art.id === 'star' || art.id === 'bell') {
        ctx.save();
        ctx.clip(art.path);
        ctx.strokeStyle = '#fff6e3a8';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        if (art.id === 'bell') {
            ctx.moveTo(-12, 1);
            ctx.quadraticCurveTo(0, 3, 12, 1);
            ctx.moveTo(-5, -2);
            ctx.quadraticCurveTo(-5, -7, -1, -9);
        } else {
            for (const [tipX, tipY] of [[0, -13], [12, -4], [7.5, 11], [-7.5, 11], [-12, -4]]) {
                ctx.moveTo(0, 1);
                ctx.lineTo(tipX, tipY);
            }
        }
        ctx.stroke();
        ctx.restore();
    }
    if (appearance < 1) {
        ctx.globalAlpha = (1 - appearance) * 0.6;
        ctx.strokeStyle = '#ffd99c';
        ctx.beginPath();
        ctx.arc(0, 0, 17 + appearance * 32, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}
