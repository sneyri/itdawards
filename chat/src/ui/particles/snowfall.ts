const turn = Math.PI * 2;
export function snowfall() {
    const flakes = Array.from(
        {
            length: 132,
        },
        (_, index) => ({
            x: Math.random(),
            y: Math.random(),
            speed: 13 + Math.random() * 24,
            phase: Math.random() * turn,
            opacity: 0.13 + Math.random() * 0.37,
            size: index % 12 === 0 ? 3 + Math.random() * 3 : 0.5 + Math.random() * 1.35,
        }),
    );
    return (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => {
        ctx.save();
        ctx.fillStyle = ctx.strokeStyle = '#e6f2fb';
        ctx.lineWidth = 0.75;
        const count = width <= 700 ? 78 : flakes.length;
        for (let i = 0; i < count; i++) {
            const flake = flakes[i];
            const x = flake.x * width + Math.sin(flake.phase + time * 0.34) * flake.size * 3;
            const y = ((flake.y * height + time * flake.speed) % (height + 22)) - 11;
            ctx.globalAlpha = flake.opacity;
            ctx.beginPath();
            if (flake.size < 3) {
                ctx.arc(x, y, flake.size, 0, turn);
                ctx.fill();
                continue;
            }
            const spin = flake.phase + time * 0.17;
            for (let branch = 0; branch < 6; branch++) {
                const angle = spin + (turn * branch) / 6;
                const dx = Math.cos(angle),
                    dy = Math.sin(angle);
                const elbowX = x + dx * flake.size * 0.64;
                const elbowY = y + dy * flake.size * 0.64;
                ctx.moveTo(x, y);
                ctx.lineTo(x + dx * flake.size, y + dy * flake.size);
                for (const direction of [
                    -1,
                    1
                ]) {
                    const tip = angle + direction * 1.02;
                    ctx.moveTo(elbowX, elbowY);
                    ctx.lineTo(
                        elbowX + Math.cos(tip) * flake.size * 0.37,
                        elbowY + Math.sin(tip) * flake.size * 0.37,
                    );
                }
            }
            ctx.stroke();
        }
        ctx.restore();
    };
}
