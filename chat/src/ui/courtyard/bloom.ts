import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function softBloom(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    const composer = new EffectComposer(renderer);
    const glow = new UnrealBloomPass(new T.Vector2(1, 1), 0.28, 0.48, 0.91);
    const output = new OutputPass();
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(glow);
    composer.addPass(output);
    return {
        render: () => composer.render(),
        resize(width: number, height: number, scale: number) {
            composer.setPixelRatio(scale);
            composer.setSize(width, height);
            glow.setSize(width * scale * 0.5, height * scale * 0.5);
        },
        dispose() {
            glow.dispose();
            output.dispose();
            composer.dispose();
        },
    };
}
