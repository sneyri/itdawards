const bufferWidth = 180;
const bufferHeight = 120;
const frameInterval = 1000 / 24;
export function auroraPainter() {
    const buffer = document.createElement('canvas');
    buffer.width = bufferWidth;
    buffer.height = bufferHeight;
    const brush = buffer.getContext('2d');
    if (!brush) {
        return null;
    }
    const image = brush.createImageData(bufferWidth, bufferHeight);
    const pixels = image.data;
    let lastFrame = Number.NEGATIVE_INFINITY;
    let previousPortrait: boolean | undefined;
    function paintLight(time: number, portrait: boolean) {
        const horizon = portrait ? 0.39 : 0.51;
        const spread = portrait ? 0.28 : 0.42;
        for (let column = 0; column < bufferWidth; column++) {
            const x = column / (bufferWidth - 1);
            // Три слоя движутся с разной скоростью, поэтому меняется сама форма ауры.
            const risingFold = 0.69 - 0.27 * x + 0.19 * Math.sin(7.6 * x - time * 0.45);
            const turningFold = 0.35 + 0.2 * Math.sin(7 * x + time * 0.32);
            const warmFold = 0.62 - 0.13 * x + 0.24 * Math.sin(5.7 * x + time * 0.42);
            const horizontalFade = Math.sin(Math.PI * x);
            const phase = 11 * x - time * 0.5;
            for (let row = 0; row < bufferHeight; row++) {
                const y = row / (bufferHeight - 1);
                const warp = 0.067 * Math.sin(phase + y * 7);
                const violetFold = turningFold + warp;
                const ribbon = risingFold + 0.11 * Math.sin(phase * 0.8 + y * 5);
                const veil = warmFold + 0.042 * Math.cos(y * 9 + phase);
                const edgeFade = horizontalFade * Math.sin(Math.PI * y);
                const heightFromTree = (y - horizon) / spread;
                const aroundTree = edgeFade / (1 + heightFromTree ** 4);
                const teal = aroundTree * foldLight(y, ribbon, 0.15, 0.47);
                const violet = aroundTree * foldLight(y, violetFold, 0.19, 0.35);
                const amber =
                    aroundTree *
                    foldLight(y, veil, 0.11, 0.4) *
                    (0.43 + 0.57 * Math.sin(3 * x + time * 0.23) ** 2);
                const light = teal + violet + amber;
                const brightness = Math.min(1, light);
                const weight = 1 / Math.max(light, 0.0001);
                const index = (row * bufferWidth + column) * 4;
                pixels[index] = (teal * 42 + violet * 177 + amber * 236) * weight;
                pixels[index + 1] = (teal * 197 + violet * 65 + amber * 149) * weight;
                pixels[index + 2] = (teal * 172 + violet * 216 + amber * 64) * weight;
                pixels[index + 3] = brightness * 213;
            }
        }
        brush!.putImageData(image, 0, 0);
    }
    return (
        context: CanvasRenderingContext2D,
        width: number,
        height: number,
        time: number,
        reveal: number,
    ) => {
        const milliseconds = time * 1000;
        const portrait = width <= 700;
        if (
            portrait !== previousPortrait ||
            milliseconds < lastFrame ||
            milliseconds - lastFrame >= frameInterval
        ) {
            paintLight(time, portrait);
            lastFrame = milliseconds;
            previousPortrait = portrait;
        }
        context.save();
        context.globalAlpha = reveal;
        context.imageSmoothingQuality = 'high';
        context.drawImage(buffer, 0, 0, width, height);
        context.restore();
    };
}
function foldLight(y: number, center: number, width: number, energy: number) {
    const distance = (y - center) / width;
    const body = 1 / (1 + distance ** 4);
    const edge = (distance + 0.38) * 4;
    const seam = 1 / (1 + edge ** 4);
    return (body * 0.68 + seam * 0.32) * energy;
}
