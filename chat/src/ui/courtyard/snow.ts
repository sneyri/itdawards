import * as T from 'three';
import { lightPoints, randomSource } from './details';
export function snowfall(scene: T.Scene, compact: boolean) {
    const random = randomSource(2112),
        distant: number[] = [],
        nearby: number[] = [];
    for (let i = 0; i < (compact ? 320 : 740); i++)
        distant.push(random() * 48 - 24, random() * 19, random() * 48 - 22);
    for (let i = 0; i < (compact ? 45 : 95); i++)
        nearby.push(random() * 26 - 13, random() * 12, 9 + random() * 22);
    const farFlakes = lightPoints(scene, distant, 0.048, 0xc6d7fb, false);
    const nearFlakes = lightPoints(scene, nearby, 0.065, 0xe9ddfa, false);
    farFlakes.material.opacity = 0.52;
    nearFlakes.material.opacity = 0.38;
    const layers = [
        { positions: farFlakes.geometry.getAttribute('position'), ceiling: 19, speed: 0.36 },
        { positions: nearFlakes.geometry.getAttribute('position'), ceiling: 12, speed: 0.52 },
    ];
    return (time: number, dt: number) => {
        for (const { positions, ceiling, speed } of layers) {
            for (let i = 0; i < positions.count; i++) {
                const y = positions.getY(i) - dt * (speed + (i % 7) * 0.08);
                positions.setY(i, y < 0 ? y + ceiling : y);
                positions.setX(i, positions.getX(i) + Math.sin(time * 0.45 + i) * dt * 0.16);
            }
            positions.needsUpdate = true;
        }
    };
}
