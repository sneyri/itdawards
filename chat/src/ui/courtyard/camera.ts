import { PerspectiveCamera, Vector3 } from 'three';

export type View = 'intro' | 'game' | 'tree' | 'paused';

export function cameraRig(camera: PerspectiveCamera) {
    const focus = new Vector3(),
        target = new Vector3(),
        destination = new Vector3();
    let initialized = false;
    return (view: View, age: number, dt: number, reduced: boolean) => {
        const portrait = camera.aspect < 0.82;
        if (view === 'intro') {
            const t = reduced ? 1 : Math.min(1, age / 5),
                ease = t * t * (3 - 2 * t);
            destination.set(-9 + 12 * ease, 2.1 + 1.1 * ease, 32 - 13 * ease);
            target.set(-9 + 9 * ease, 2 + 3.3 * ease, 0);
        } else if (view === 'tree') {
            destination.set(1.5, 3.4, portrait ? 23 : 17.7);
            target.set(portrait ? 0 : 3.4, portrait ? 2.2 : 5.15, 0);
        } else {
            destination.set(3.6, 3.2, portrait ? 24 : 21);
            target.set(portrait ? 0 : -4.1, portrait ? 3.8 : 5.3, 0);
        }
        const blend = !initialized || reduced ? 1 : 1 - Math.exp(-dt * 3.7);
        camera.position.lerp(destination, blend);
        focus.lerp(target, blend);
        camera.lookAt(focus);
        initialized = true;
    };
}
