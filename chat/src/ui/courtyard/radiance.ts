import * as T from 'three';
import { lightPoints, painted, randomSource } from './details';

export function treeRadiance(scene: T.Scene, compact: boolean) {
    const haze = painted(128, 128, (ctx) => {
        const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        gradient.addColorStop(0, '#fff');
        gradient.addColorStop(0.25, '#ffffffae');
        gradient.addColorStop(0.62, '#ffffff2b');
        gradient.addColorStop(1, '#ffffff00');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 128, 128);
    });
    const halos = [
        { y: 10.15, z: 0.52, width: 6, height: 5.5, opacity: 0.36 },
        { y: 6.2, z: 2.9, width: 8, height: 7, opacity: 0.19 },
        { y: 3, z: 3.8, width: 10, height: 6, opacity: 0.18 },
    ].map(({ y, z, width, height, opacity }) => {
        const material = new T.SpriteMaterial({
            map: haze,
            color: 0xffa749,
            opacity,
            blending: T.AdditiveBlending,
            depthWrite: false,
            transparent: true,
            fog: false,
            toneMapped: false,
        });
        const sprite = new T.Sprite(material);
        sprite.position.set(0, y, z);
        sprite.scale.set(width, height, 1);
        scene.add(sprite);
        return { material, opacity };
    });

    const warmLight = new T.PointLight(0xffb866, 31, 10, 2);
    warmLight.position.set(0, 3, 2);
    scene.add(warmLight);
    const random = randomSource(3112);
    const sparks = Array.from({ length: compact ? 105 : 190 }, () => ({
        phase: random() * Math.PI * 2,
        altitude: random(),
        radius: random(),
        speed: 0.43 + random() * 0.49,
    }));
    const points = lightPoints(scene, new Array(sparks.length * 3).fill(0), 0.15, 0xffd996, true);
    points.frustumCulled = false;
    points.material.opacity = 0.84;
    const positions = points.geometry.getAttribute('position') as T.BufferAttribute;
    const colors = new T.Float32BufferAttribute(new Float32Array(sparks.length * 3), 3);
    points.geometry.setAttribute('color', colors);
    points.material.vertexColors = true;

    function update(time: number) {
        sparks.forEach(({ phase, altitude, radius, speed }, index) => {
            const progress = (altitude + time * speed * 0.045) % 1;
            const y = 0.65 + progress * 10.3;
            const distance = 0.45 + (1 - progress) * 3.65 + radius * 2.2;
            const angle = phase + time * speed * 0.22;
            positions.setXYZ(index, Math.cos(angle) * distance, y, Math.sin(angle) * distance);
            const envelope = Math.min(progress * 10, 1, (1 - progress) * 9);
            const intensity = envelope * (0.53 + 0.47 * Math.sin(time * (1 + speed) + phase) ** 2);
            colors.setXYZ(index, intensity, intensity, intensity);
        });
        positions.needsUpdate = true;
        colors.needsUpdate = true;
        halos.forEach(({ material, opacity }, index) => {
            material.opacity = opacity * (0.95 + Math.sin(time * 0.8 + index) * 0.05);
        });
    }
    update(0);
    return update;
}
