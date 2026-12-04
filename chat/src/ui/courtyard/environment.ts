import * as T from 'three';
import { instances, lightPoints, painted, randomSource } from './details';
import type { Instance } from './details';

function facade(seed: number) {
    const random = randomSource(seed);
    const litWindows: { x: number; y: number; tint: string }[] = [];
    const surface = painted(1536, 640, (ctx) => {
        ctx.fillStyle = '#524e65';
        ctx.fillRect(0, 0, 1536, 640);
        for (let floor = 0; floor < 5; floor++)
            for (let bay = 0; bay < 16; bay++) {
                const x = bay * 96,
                    y = floor * 128;
                ctx.fillStyle = ['#555065', '#625969', '#565369', '#5f576c'][Math.floor(random() * 4)];
                ctx.fillRect(x + 1, y + 2, 94, 124);
                ctx.fillStyle = '#29283c';
                ctx.fillRect(x + 14, y + 29, 66, 61);
                const lit = random() < 0.26;
                const tint = lit
                    ? ['#ffc481', '#ffdd9e', '#afc9ec', '#ed9b73'][Math.floor(random() * 4)]
                    : '#303448';
                if (lit) litWindows.push({ x, y, tint });
                const glass = ctx.createLinearGradient(x, y + 30, x + 50, y + 88);
                glass.addColorStop(0, tint);
                glass.addColorStop(1, lit ? '#997444' : '#23263b');
                ctx.fillStyle = glass;
                ctx.fillRect(x + 17, y + 32, 60, 54);
                ctx.fillStyle = lit ? '#8e755fa0' : '#46455c';
                ctx.fillRect(x + 17, y + 32, 7 + random() * 16, 50);
                ctx.fillRect(x + 17, y + 32, 60, random() * 12);
                ctx.fillStyle = '#403b48';
                ctx.fillRect(x + 49, y + 31, 3, 55);
                ctx.fillStyle = '#afa7ba';
                ctx.fillRect(x + 13, y + 88, 68, 3);
            }
        for (let i = 0; i < 42000; i++) {
            ctx.fillStyle = random() < 0.5 ? '#fff1' : '#0002';
            ctx.fillRect(random() * 1536, random() * 640, 1, 1 + random() * 3);
        }
    });
    const emission = painted(1536, 640, (ctx) => {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 1536, 640);
        for (const { x, y, tint } of litWindows) {
            const light = ctx.createLinearGradient(x, y + 32, x + 50, y + 86);
            light.addColorStop(0, tint);
            light.addColorStop(1, '#332536');
            ctx.fillStyle = light;
            ctx.fillRect(x + 18, y + 33, 59, 52);
            ctx.fillStyle = '#08070b';
            ctx.fillRect(x + 49, y + 33, 3, 52);
        }
    });
    return new T.MeshStandardMaterial({
        map: surface,
        emissiveMap: emission,
        emissive: 0xffffff,
        emissiveIntensity: 0.38,
        roughness: 1,
    });
}

export function buildCourtyard(scene: T.Scene) {
    const random = randomSource(202112);
    scene.background = new T.Color(0x151c3d);
    scene.fog = new T.FogExp2(0x111026, 0.024);
    const sky = new T.Mesh(
        new T.SphereGeometry(130, 32, 16),
        new T.ShaderMaterial({
            side: T.BackSide,
            depthWrite: false,
            vertexShader:
                'varying float altitude; void main(){altitude=position.y/130.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
            fragmentShader: `varying float altitude;
                void main(){
                    vec3 twilight=mix(vec3(.14,.105,.245),vec3(.035,.052,.14),smoothstep(-.08,.56,altitude));
                    gl_FragColor=vec4(pow(twilight,vec3(2.0)),1.);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`,
        }),
    );
    scene.add(sky);
    scene.add(new T.HemisphereLight(0x899fe9, 0x5b4b76, 0.52));
    const moon = new T.DirectionalLight(0x91a6e5, 0.63);
    moon.position.set(-20, 23, -12);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    Object.assign(moon.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 70 });
    moon.shadow.camera.updateProjectionMatrix();
    moon.shadow.normalBias = 0.08;
    moon.shadow.intensity = 0.76;
    moon.shadow.radius = 2.5;
    scene.add(moon);
    const lilac = new T.PointLight(0xe382d1, 55, 16, 2);
    lilac.position.set(9.82, 4.67, -5);
    scene.add(lilac);
    const lantern = new T.PointLight(0xffc785, 33, 12, 2);
    lantern.position.set(-7.18, 4.67, 5);
    scene.add(lantern);
    const groundTexture = painted(1024, 1024, (ctx) => {
        ctx.fillStyle = '#a4a8c0';
        ctx.fillRect(0, 0, 1024, 1024);
        for (let i = 0; i < 60000; i++) {
            ctx.fillStyle = random() < 0.5 ? '#51476c22' : '#fff3';
            ctx.fillRect(random() * 1024, random() * 1024, 1 + random() * 5, 1);
        }
        for (let lane = 0; lane < 2; lane++) {
            ctx.beginPath();
            ctx.moveTo(485 + lane * 16, 1024);
            ctx.bezierCurveTo(570 + lane * 16, 760, 410 + lane * 16, 630, 476 + lane * 16, 500);
            ctx.strokeStyle = '#6a5d8166';
            ctx.lineWidth = 4;
            ctx.stroke();
        }
    });
    const ground = new T.Mesh(
        new T.PlaneGeometry(120, 120),
        new T.MeshStandardMaterial({ map: groundTexture }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const shadowTexture = painted(128, 128, (ctx) => {
        const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        shade.addColorStop(0, '#1c203ee0');
        shade.addColorStop(0.4, '#28243a8c');
        shade.addColorStop(1, '#42344400');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, 128, 128);
    });
    const treeShadow = new T.Mesh(
        new T.PlaneGeometry(11, 9),
        new T.MeshBasicMaterial({
            map: shadowTexture,
            transparent: true,
            depthWrite: false,
        }),
    );
    treeShadow.rotation.x = -Math.PI / 2;
    treeShadow.position.set(0.3, 0.035, -0.2);
    scene.add(treeShadow);
    const rearFacade = facade(202111);
    const sideFacade = facade(202112);
    const boxes: Instance[] = [];
    const box = (
        x: number,
        y: number,
        z: number,
        width: number,
        height: number,
        depth: number,
        color: string,
        angle = 0,
    ) => boxes.push({ x, y, z, width, height, depth, color, angle });
    function apartment(x: number, z: number, width: number, height: number, angle: number) {
        const building = new T.Mesh(new T.BoxGeometry(width, height, 8), angle === 0 ? rearFacade : sideFacade);
        building.position.set(x, height / 2, z);
        building.rotation.y = angle;
        building.receiveShadow = true;
        scene.add(building);
        const detail = (dx: number, y: number, dz: number, w: number, h: number, d: number, c: string) =>
            box(
                x + dx * Math.cos(angle) + dz * Math.sin(angle),
                y,
                z - dx * Math.sin(angle) + dz * Math.cos(angle),
                w,
                h,
                d,
                c,
                angle,
            );
        detail(0, height + 0.1, 0, width + 0.45, 0.26, 8.5, '#c0b5ce');
        for (let i = 0; i < 4; i++) {
            const dx = width * ((i + 0.5) / 4 - 0.5);
            for (let f = 1; f < 5; f++) {
                const y = ((f + 0.06) * height) / 5;
                detail(dx, y, 4.46, width * 0.062, 0.78, 0.88, '#736879');
                detail(dx, y + 0.42, 4.46, width * 0.065, 0.09, 0.98, '#c1bacb');
            }
            detail(dx, 0.95, 4.03, 1.25, 1.9, 0.12, '#333344');
            detail(dx, 2.12, 4.48, 2.1, 0.15, 1.18, '#bab2c6');
            detail(dx, height + 0.52, -1, 1.1, 0.82, 0.8, '#534c61');
        }
    }
    apartment(-5, -24, 49, 12, 0);
    apartment(-28, 4, 44, 14, Math.PI / 2);
    apartment(29, 1, 46, 15, -Math.PI / 2);
    apartment(27, -42, 55, 20, 0.13);
    const drifts: Instance[] = [];
    for (let i = 0; i < 180; i++) {
        const x = random() * 64 - 32,
            z = random() * 67 - 29;
        if (Math.abs(x) < 7 && z > -5) continue;
        drifts.push({
            x,
            y: -0.31,
            z,
            width: 1 + random() * 3,
            height: 0.32 + random() * 0.32,
            depth: 1 + random() * 2.6,
            color: '#aaa3c3',
        });
    }
    const snowbanks = instances(
        scene,
        new T.IcosahedronGeometry(1, 1),
        new T.MeshStandardMaterial({ flatShading: false }),
        drifts,
    );
    snowbanks.receiveShadow = true;
    const limbs: number[] = [];
    function branch(x: number, y: number, z: number, length: number, az: number, tilt: number, depth: number) {
        const endX = x + Math.sin(tilt) * Math.cos(az) * length,
            endY = y + Math.cos(tilt) * length,
            endZ = z + Math.sin(tilt) * Math.sin(az) * length;
        limbs.push(x, y, z, endX, endY, endZ);
        if (depth > 0)
            for (const turn of [-1, 1])
                branch(
                    endX,
                    endY,
                    endZ,
                    length * (0.64 + random() * 0.17),
                    az + turn * (0.4 + random()),
                    tilt * 0.7 + random() * 0.72,
                    depth - 1,
                );
    }
    for (const [x, z] of [
        [-10, -6],
        [9, -10],
        [-15, 5],
        [17, 4],
        [-8, -17],
        [18, -18],
        [-17, 19],
        [17, 23],
    ]) {
        box(x, 2, z, 0.24, 4, 0.24, '#403b50');
        for (let b = 0; b < 15; b++)
            branch(x, 1.4 + random() * 2.6, z, 2 + random() * 2, b * 2.4, 0.12 + random() * 0.88, 5);
    }
    const twigGeometry = new T.BufferGeometry();
    twigGeometry.setAttribute('position', new T.Float32BufferAttribute(limbs, 3));
    const twigs = new T.LineSegments(twigGeometry, new T.LineBasicMaterial({ color: 0x342f43 }));
    twigs.castShadow = true;
    scene.add(twigs);
    const bulbs: number[] = [];
    for (const [x, z] of [
        [-8, 5],
        [9, -5],
        [12, 10],
        [-13, -10],
    ]) {
        box(x, 2.45, z, 0.12, 4.9, 0.12, '#4e485d');
        box(x + 0.39, 4.88, z, 0.9, 0.1, 0.11, '#4e485d');
        box(x + 0.82, 4.8, z, 0.55, 0.12, 0.31, '#e7cddb');
        bulbs.push(x + 0.82, 4.67, z);
        // Baked light pool, independent of the number of active point lights on mobile.
        const pool = painted(64, 64, (ctx) => {
            const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
            const violet = x > 0;
            gradient.addColorStop(0, violet ? '#e89cd753' : '#ffe0a43d');
            gradient.addColorStop(0.55, violet ? '#ac68c026' : '#dbac7822');
            gradient.addColorStop(1, violet ? '#ac68c000' : '#dbac7800');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, 64, 64);
        });
        const patch = new T.Mesh(
            new T.PlaneGeometry(11, 10),
            new T.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false }),
        );
        patch.rotation.x = -Math.PI / 2;
        patch.position.set(x, 0.025, z);
        scene.add(patch);
        box(x + 2, 0.51, z - 1, 2, 0.13, 0.54, '#756474');
        box(x + 2, 0.85, z - 1.23, 2, 0.42, 0.1, '#736273');
        for (const offset of [-0.76, 0.76]) box(x + 2 + offset, 0.25, z - 1, 0.11, 0.47, 0.4, '#44404e');
    }
    const streetFurniture = instances(scene, new T.BoxGeometry(), new T.MeshStandardMaterial(), boxes);
    streetFurniture.castShadow = true;
    streetFurniture.receiveShadow = true;
    lightPoints(scene, bulbs, 0.95, 0xffbadb, true).material.opacity = 0.66;
    lightPoints(scene, bulbs, 0.34, 0xfff0dc, false);
    return moon.shadow;
}
