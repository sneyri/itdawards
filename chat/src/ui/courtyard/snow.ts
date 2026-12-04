import * as T from 'three';
import { lightPoints, randomSource } from './details';
export function snowfall(scene: T.Scene, compact: boolean) {
    const random = randomSource(2112),
        coords: number[] = [];
    for (let i = 0; i < (compact ? 360 : 860); i++)
        coords.push(random() * 48 - 24, random() * 19, random() * 48 - 22);
    const flakes = lightPoints(scene, coords, 0.042, 0xe6dcff, false);
    flakes.material.opacity = 0.68;
    const positions = flakes.geometry.getAttribute('position') as T.BufferAttribute;
    return (time: number, dt: number) => {
        for (let i = 0; i < positions.count; i++) {
            const y = positions.getY(i) - dt * (0.36 + (i % 7) * 0.08);
            positions.setY(i, y < 0 ? 19 : y);
            positions.setX(i, positions.getX(i) + Math.sin(time * 0.45 + i) * dt * 0.16);
        }
        positions.needsUpdate = true;
    };
}
