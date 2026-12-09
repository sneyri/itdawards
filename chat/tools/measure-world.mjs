import { performance } from 'node:perf_hooks';
import { winterConfig } from '../src/content/winter.ts';
import { createCharacterProfile } from '../src/engine/models/character.ts';
import { createWinterGame } from '../src/content/scenarios/winter-rules.ts';
function median(samples) {
    return samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)];
}
for (const count of [
    5,
    25,
    100
]) {
    const b = winterConfig();
    for (let i = 5; i < count; i++) {
        const id = 'guest' + i;
        b.people[id] = {
            ...createCharacterProfile('Гость ' + i),
            contacts: [
                i === 5 ? 'paplin' : 'guest' + (i - 1)
            ],
        };
    }
    const start = [],
        ticks = [],
        playerView = [],
        save = [];
    let messages = 0;
    for (let n = 0; n < 8; n++) {
        let t = performance.now();
        const { game: g } = createWinterGame(b, {
            seed: 17,
            start: 0,
        });
        const init = performance.now() - t;
        t = performance.now();
        for (let i = 0; i < 600; i++) g.tick();
        const sim = performance.now() - t;
        t = performance.now();
        for (let i = 0; i < 100; i++)
            for (const id of g.state.actors.player.contacts) {
                g.choices(id);
                g.history(id);
            }
        const view = performance.now() - t;
        t = performance.now();
        g.save();
        const serialize = performance.now() - t;
        if (n) {
            start.push(init);
            ticks.push(sim);
            playerView.push(view);
            save.push(serialize);
        }
        messages = Object.values(g.state.logs).reduce((total, rows) => total + rows.length, 0);
    }
    console.log({
        count,
        messages,
        ms: Object.fromEntries(
            Object.entries({
                init: start,
                sim600: ticks,
                view100: playerView,
                save,
            }).map(([
                k,
                v
            ]) => [
                k,
                +median(v).toFixed(2)
            ]),
        ),
    });
}
