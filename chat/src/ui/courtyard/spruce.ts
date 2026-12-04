import * as T from 'three';
import { instances, lightPoints, painted, randomSource } from './details';
import type { Instance } from './details';

const height = 10.4;
function radius(y: number) {
    return 3.75 * Math.pow(Math.max(0.012, 1 - y / height), 0.82);
}

function needles() {
    return painted(256, 128, (ctx) => {
        const random = randomSource(75);
        ctx.lineCap = 'round';
        const stroke = (x: number, y: number, tx: number, ty: number, width: number, color: string) => {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(tx, ty);
            ctx.lineWidth = width;
            ctx.strokeStyle = color;
            ctx.stroke();
        };
        stroke(0, 64, 253, 64, 3, '#34443e');
        for (let i = 0; i < 76; i++) {
            const x = i * 3.2,
                reach = 52 * (1 - x / 280) * (0.6 + random() * 0.4);
            for (const side of [-1, 1]) {
                const dx = Math.min(255 - x, reach * 0.85 + 5);
                stroke(x, 64, x + dx, 64 + side * reach, 2, '#324d46');
                for (let j = 0; j < 20; j++) {
                    const t = j / 20,
                        length = (1 - t * 0.7) * (5 + random() * 9);
                    const shade = ['#28463e', '#38554b', '#557365', '#789180', '#9faaa7'][
                        Math.floor(random() ** 1.6 * 5)
                    ];
                    stroke(
                        x + t * dx,
                        64 + side * reach * t,
                        x + t * dx + length,
                        64 + side * (reach * t + length * 0.65),
                        1.4,
                        shade,
                    );
                }
            }
        }
    });
}

export function buildSpruce(scene: T.Scene) {
    const random = randomSource(9712),
        vertices: number[] = [],
        uv: number[] = [],
        colors: number[] = [];
    const color = new T.Color();
    const trunk = new T.Mesh(
        new T.CylinderGeometry(0.19, 0.28, 2, 12),
        new T.MeshStandardMaterial({ color: 0x40363c }),
    );
    trunk.position.y = 1;
    scene.add(trunk);
    for (let layer = 0; layer < 49; layer++) {
        const y = 0.49 + layer * 0.2,
            count = Math.round(9 + radius(y) * 6);
        for (let b = 0; b < count; b++) {
            const angle = (b / count) * Math.PI * 2 + layer * 2.4 + random() * 0.19;
            const length = radius(y) * (0.82 + random() * 0.22);
            const width = length * (0.19 + random() * 0.08);
            const shade = 0.49 + 0.4 * random();
            for (const roll of [0.2, 1.16]) {
                function vertex(t: number, side: number) {
                    const r = (0.05 + 0.95 * t) * length,
                        lateral = side * width * (1 - 0.45 * t);
                    vertices.push(
                        Math.cos(angle) * r - Math.sin(angle) * lateral * Math.cos(roll),
                        y + 0.31 * (1 - t) - 0.21 * Math.sin(t * Math.PI) + lateral * Math.sin(roll),
                        Math.sin(angle) * r + Math.cos(angle) * lateral * Math.cos(roll),
                    );
                    uv.push(t, (side + 1) / 2);
                    const light = 0.20 + 0.14 * t + 0.08 * Math.cos(angle + 0.6);
                    color.setRGB(shade * light, shade * light, shade * (light + 0.025));
                    colors.push(color.r, color.g, color.b);
                }
                vertex(0, -1);
                vertex(1, -1);
                vertex(1, 1);
                vertex(0, -1);
                vertex(1, 1);
                vertex(0, 1);
            }
        }
    }
    const foliage = new T.BufferGeometry();
    foliage.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    foliage.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    foliage.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const branches = new T.Mesh(
        foliage,
        new T.MeshBasicMaterial({
            map: needles(),
            vertexColors: true,
            side: T.DoubleSide,
            alphaTest: 0.34,
        }),
    );
    branches.castShadow = true;
    scene.add(branches);
    const bulbs: number[] = [],
        wires: number[] = [],
        baubles: Instance[] = [];
    for (let i = 0; i < 910; i++) {
        const t = i / 910,
            a = t * Math.PI * 2 * 12,
            y = 0.75 + t * 9.5 + 0.12 * Math.sin(a * 3),
            r = radius(y) * 1.015;
        bulbs.push(Math.sin(a) * r, y, Math.cos(a) * r);
    }
    for (let strand = 0; strand < 29; strand++) {
        const a = (strand / 29) * Math.PI * 2;
        for (let i = 0; i <= 85; i++) {
            const t = i / 85,
                r = t * 25,
                y = 10.4 - 4.5 * t - 2.5 * Math.sin(t * Math.PI);
            const point = [Math.cos(a) * r, y, Math.sin(a) * r];
            if (i > 0) wires.push(...point);
            if (i < 85) wires.push(...point);
            bulbs.push(...point);
        }
    }
    const wire = new T.BufferGeometry();
    wire.setAttribute('position', new T.Float32BufferAttribute(wires, 3));
    scene.add(
        new T.LineSegments(
            wire,
            new T.LineBasicMaterial({ color: 0x4e464e, transparent: true, opacity: 0.48 }),
        ),
    );
    const sparkle = lightPoints(scene, bulbs, 0.135, 0xffdf91, false);
    lightPoints(scene, bulbs, 0.38, 0xf5a151, true).material.opacity = 0.72;
    lightPoints(scene, [0, 10.48, 0], 0.86, 0xffdd88, true);
    for (let i = 0; i < 74; i++) {
        const y = 0.95 + random() ** 1.32 * 8.8,
            r = radius(y) * 1.015,
            a = i * 2.399,
            size = 0.09 + random() * 0.1;
        baubles.push({
            x: Math.sin(a) * r,
            y,
            z: Math.cos(a) * r,
            width: size,
            height: size * 1.12,
            depth: size,
            color: i % 4 ? '#c8954d' : '#a79bac',
        });
    }
    const reflection = painted(256, 128, (ctx) => {
        ctx.fillStyle = '#45435b';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = '#bbb7ca';
        ctx.fillRect(0, 72, 256, 40);
        ctx.fillStyle = '#fff4ce';
        for (let i = 0; i < 46; i++) ctx.fillRect(random() * 256, random() * 72, 2 + random() * 6, 3);
    });
    reflection.mapping = T.EquirectangularReflectionMapping;
    scene.environment = reflection;
    instances(
        scene,
        new T.SphereGeometry(1, 12, 8),
        new T.MeshStandardMaterial({ metalness: 0.76, roughness: 0.21 }),
        baubles,
    );
    return sparkle.material;
}

function ornamentGeometry(id: string) {
    if (id === 'bell')
        return new T.LatheGeometry(
            [
                [0.05, 0.4],
                [0.16, 0.33],
                [0.19, 0.15],
                [0.24, -0.12],
                [0.35, -0.27],
                [0.34, -0.3],
                [0.22, -0.26],
            ].map(([x, y]) => new T.Vector2(x, y)),
            32,
        );
    if (id === 'snow') {
        const outline = new T.Shape();
        const halfArm = [
            [0.022, 0.07],
            [0.022, 0.22],
            [0.115, 0.3],
            [0.115, 0.34],
            [0.022, 0.275],
            [0.022, 0.42],
            [0, 0.49],
        ];
        const arm = [
            ...halfArm,
            ...halfArm
                .slice(0, -1)
                .reverse()
                .map(([x, y]) => [-x, y]),
        ];
        for (let ray = 0; ray < 6; ray++) {
            const angle = (ray * Math.PI) / 3;
            arm.forEach(([x, y], i) => {
                const px = x * Math.cos(angle) - y * Math.sin(angle),
                    py = x * Math.sin(angle) + y * Math.cos(angle);
                if (ray === 0 && i === 0) outline.moveTo(px, py);
                else outline.lineTo(px, py);
            });
        }
        outline.closePath();
        return new T.ExtrudeGeometry(outline, { depth: 0.04, bevelEnabled: false });
    }
    if (id === 'star') {
        const shape = new T.Shape();
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + Math.PI / 2,
                r = i % 2 ? 0.19 : 0.48;
            if (i === 0) shape.moveTo(r * Math.cos(a), r * Math.sin(a));
            else shape.lineTo(r * Math.cos(a), r * Math.sin(a));
        }
        shape.closePath();
        return new T.ExtrudeGeometry(shape, {
            depth: 0.075,
            bevelThickness: 0.025,
            bevelSize: 0.023,
            bevelSegments: 2,
        });
    }
    return new T.SphereGeometry(0.33, 20, 16);
}

export function storyOrnaments(scene: T.Scene) {
    const toys = new Map<string, { mesh: T.Mesh; y: number; age: number }>();
    function remove(id: string) {
        const toy = toys.get(id)!;
        scene.remove(toy.mesh);
        toy.mesh.geometry.dispose();
        (toy.mesh.material as T.Material).dispose();
        toys.delete(id);
    }
    return {
        sync(ids: readonly string[], restored: boolean) {
            for (const id of toys.keys()) if (!ids.includes(id)) remove(id);
            ids.forEach((id, i) => {
                if (toys.has(id)) return;
                const y = [3.35, 5.05, 6.75][i % 3] + Math.floor(i / 3) * 0.11;
                const a = [-0.58, 0.49, -0.16][i % 3] + Math.floor(i / 3) * 2.4;
                const mesh = new T.Mesh(
                    ornamentGeometry(id),
                    new T.MeshStandardMaterial({
                        color: id === 'snow' ? 0xe1e4ff : 0xfac979,
                        metalness: id === 'snow' ? 0.12 : 0.72,
                        roughness: 0.27,
                        side: T.DoubleSide,
                        emissive: id === 'snow' ? 0x38304e : 0x483218,
                    }),
                );
                mesh.position.set(Math.sin(a) * (radius(y) + 0.32), y, Math.cos(a) * (radius(y) + 0.32));
                mesh.name = 'ornament:' + id;
                scene.add(mesh);
                toys.set(id, { mesh, y, age: restored ? 2 : 0 });
            });
        },
        animate(dt: number, time: number, reduced: boolean) {
            for (const toy of toys.values()) {
                const { mesh, y } = toy;
                toy.age += dt;
                const t = reduced ? 1 : Math.min(1, toy.age / 1.15),
                    ease = 1 - (1 - t) ** 3;
                mesh.position.y = y + 1.4 * (1 - ease);
                mesh.scale.setScalar(0.01 + 0.99 * ease);
                mesh.rotation.z = reduced ? 0 : Math.sin(time * 1.4 + y) * 0.035 + (1 - ease) * 0.35;
            }
        },
    };
}
