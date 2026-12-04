import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { buildCourtyard } from './environment';
import { buildSpruce, storyOrnaments } from './spruce';
import { cameraRig } from './camera';
import type { View } from './camera';
import { snowfall } from './snow';
import { softBloom } from './bloom';
import { treeRadiance } from './radiance';

export function Courtyard({ view, placed }: { view: View; placed: readonly string[] }) {
    const host = useRef<HTMLDivElement>(null);
    const current = useRef({ view, placed });
    current.current = { view, placed };
    const [live, setLive] = useState(false);
    useEffect(() => {
        const element = host.current!;
        let renderer: T.WebGLRenderer;
        try {
            renderer = new T.WebGLRenderer({
                antialias: innerWidth > 720,
                alpha: false,
                powerPreference: 'low-power',
            });
        } catch {
            return;
        } // The photographic backdrop also works without WebGL.
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.96;
        // Static geometry and a fixed moon share a single shadow render across all camera positions.
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = true;
        const canvas = renderer.domElement;
        element.append(canvas);
        const scene = new T.Scene();
        const moonShadow = buildCourtyard(scene);
        const lamps = buildSpruce(scene),
            toys = storyOrnaments(scene);
        toys.sync(current.current.placed, true);
        const compact = innerWidth <= 720,
            snow = snowfall(scene, compact),
            radiance = treeRadiance(scene, compact);
        const camera = new T.PerspectiveCamera(45, 1, 0.1, 180),
            move = cameraRig(camera);
        let bloom =
            !compact && renderer.extensions.has('EXT_color_buffer_float')
                ? softBloom(renderer, scene, camera)
                : null;
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        let resolution = Math.min(devicePixelRatio, compact ? 1 : 1.45);
        function resize() {
            camera.aspect = element.clientWidth / Math.max(1, element.clientHeight);
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(resolution);
            renderer.setSize(element.clientWidth, element.clientHeight, false);
            bloom?.resize(element.clientWidth, element.clientHeight, resolution);
        }
        const observer = new ResizeObserver(resize);
        observer.observe(element);
        resize();
        let frame = 0,
            previous = 0,
            time = 0,
            previousView: View | undefined,
            viewTime = 0,
            slow = 0,
            painted = false,
            lost = false;
        function lostContext(event: Event) {
            event.preventDefault();
            lost = true;
            setLive(false);
        }
        function restoredContext() {
            lost = false;
            painted = false;
            previous = 0;
            renderer.shadowMap.needsUpdate = true;
        }
        canvas.addEventListener('webglcontextlost', lostContext);
        canvas.addEventListener('webglcontextrestored', restoredContext);
        function render(now: number) {
            frame = requestAnimationFrame(render);
            const { view, placed } = current.current;
            if (document.hidden || view === 'paused' || lost) {
                previous = 0;
                return;
            }
            const interval = now - previous;
            if (previous && interval < (compact ? 32 : 24)) return;
            const dt = previous ? Math.min(0.16, interval / 1000) : 0;
            previous = now;
            time += dt;
            if (view !== previousView) {
                viewTime = 0;
                previousView = view;
            } else if (dt > 0) viewTime += interval / 1000;
            if (interval > 78 && dt > 0) slow++;
            else slow = Math.max(0, slow - 1);
            if (slow > 5 && bloom) {
                bloom.dispose();
                bloom = null;
                slow = 0;
            } else if (slow > 9 && resolution > 0.66) {
                resolution = Math.max(0.65, resolution * 0.78);
                resize();
                slow = 0;
            }
            move(view, viewTime, dt, motion.matches);
            toys.sync(placed, false);
            toys.animate(dt, time, motion.matches);
            if (!motion.matches) {
                snow(time, dt);
                radiance(time);
                lamps.opacity = 0.94 + 0.06 * Math.sin(time * 1.2);
            }
            if (bloom) bloom.render();
            else renderer.render(scene, camera);
            if (!painted) {
                setLive(true);
                painted = true;
            }
        }
        frame = requestAnimationFrame(render);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            canvas.removeEventListener('webglcontextlost', lostContext);
            canvas.removeEventListener('webglcontextrestored', restoredContext);
            const textures = new Set<T.Texture>();
            scene.traverse((object) => {
                const mesh = object as T.Mesh;
                mesh.geometry?.dispose();
                if (mesh instanceof T.InstancedMesh) mesh.dispose();
                for (const material of [mesh.material].flat()) {
                    if (!material) continue;
                    for (const value of Object.values(material))
                        if (value instanceof T.Texture) textures.add(value);
                    material.dispose();
                }
            });
            textures.forEach((texture) => texture.dispose());
            scene.environment?.dispose();
            moonShadow.dispose();
            bloom?.dispose();
            renderer.dispose();
            canvas.remove();
        };
    }, []);
    return <div ref={host} className="courtyard" data-view={view} data-live={live} aria-hidden="true" />;
}
