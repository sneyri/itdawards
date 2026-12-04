import * as T from 'three';

export function randomSource(seed: number) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}

export function painted(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d')!);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
}

export type Instance = {
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    depth: number;
    angle?: number;
    color?: string;
};
export function instances(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    material: T.Material,
    items: Instance[],
) {
    const mesh = new T.InstancedMesh(geometry, material, items.length);
    const transform = new T.Object3D();
    items.forEach((item, index) => {
        transform.position.set(item.x, item.y, item.z);
        transform.scale.set(item.width, item.height, item.depth);
        transform.rotation.y = item.angle ?? 0;
        transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix);
        if (item.color) mesh.setColorAt(index, new T.Color(item.color));
    });
    parent.add(mesh);
    return mesh;
}

// A radial sprite gives each bulb a soft halo without blurring the whole framebuffer.
export function lightPoints(
    parent: T.Object3D,
    coordinates: number[],
    size: number,
    color: number,
    glow: boolean,
) {
    const texture = painted(64, 64, (ctx) => {
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(0.14, glow ? '#ffffffad' : '#fff');
        gradient.addColorStop(0.42, glow ? '#ffffff23' : '#ffffffdc');
        gradient.addColorStop(1, '#ffffff00');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 64, 64);
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(coordinates, 3));
    const material = new T.PointsMaterial({
        map: texture,
        size,
        color,
        transparent: true,
        depthWrite: false,
        blending: glow ? T.AdditiveBlending : T.NormalBlending,
        toneMapped: false,
    });
    const points = new T.Points(geometry, material);
    parent.add(points);
    return points;
}
