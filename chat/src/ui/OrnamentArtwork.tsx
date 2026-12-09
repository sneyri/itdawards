import { useEffect, useRef } from 'react';
import { drawOrnament, ornamentArt } from './particles/ornaments';
export function OrnamentArtwork({ id }: { id: string }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const context = canvas.current?.getContext('2d');
        if (!context) {
            return;
        }
        context.clearRect(0, 0, 144, 144);
        drawOrnament(context, ornamentArt(id), 72, 74, 3.7, 1, -0.075);
    }, [
        id
    ]);
    return (
        <canvas
            ref={canvas}
            className="ornament-artwork"
            width={144}
            height={144}
            aria-hidden="true"
        />
    );
}
