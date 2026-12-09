import test from 'node:test';
import assert from 'node:assert/strict';
import { winterConfig } from './fixtures/legacy/winter.ts';
import {
    inspectWinterConfig as inspect,
    createWinterGame,
} from '../src/content/scenarios/winter-rules.ts';
const book = winterConfig();
function openGame(config, options) {
    const { game, progress, place } = createWinterGame(config, options);
    return Object.assign(game, {
        progress,
        place,
    });
}
test('a social choice from outside the story is rejected even after reload', () => {
    const g = openGame(book, {
        seed: 42,
        start: 0,
    });
    const options = g.choices('paplin');
    assert.ok(options.some((choice) => choice.id === 'yes'));
    const freeConfig = structuredClone(book);
    delete freeConfig.opening;
    const free = openGame(freeConfig, {
        seed: 42,
        start: 0,
    });
    const interruption = free.choices('paplin').find((choice) => choice.id.startsWith('social/'));
    assert.ok(interruption);
    assert.equal(g.choose('paplin', interruption.id, g.chat('paplin').revision), false);
    const restored = openGame(book, {
        saved: g.save(),
    });
    assert.equal(restored.choose('paplin', interruption.id, restored.chat('paplin').revision), false);
    assert.ok(restored.choices('paplin').some((choice) => choice.id === 'yes'));
    assert.ok(restored.choose('paplin', 'yes', restored.chat('paplin').revision));
});
test('story pagination includes only replies from the current node', () => {
    const cfg = structuredClone(book);
    cfg.nodes.opening.next.push('extra1', 'extra2');
    cfg.nodes.extra1 = {
        ...cfg.nodes.yes,
        text: 'Ещё ответ 1',
    };
    cfg.nodes.extra2 = {
        ...cfg.nodes.yes,
        text: 'Ещё ответ 2',
    };
    const g = openGame(cfg, {
        seed: 1,
        start: 0,
    });
    const first = g.choices('paplin');
    assert.equal(first.length, 3);
    assert.ok(first.every((choice) => cfg.nodes.opening.next.includes(choice.id)));
    const all = [
        ...first,
        ...g.choices('paplin', 1)
    ];
    for (const id of cfg.nodes.opening.next)
        assert.ok(
            all.some((choice) => choice.id === id),
            id,
        );
});
test('winter book validates, dangling links and missing awards fail', () => {
    assert.deepEqual(
        inspect(book).filter((i) => i.level === 'error'),
        [],
    );
    const broken = structuredClone(book);
    broken.nodes.mic.next = [
        'no-such-line'
    ];
    assert.ok(inspect(broken).some((i) => i.level === 'error'));
    const orphan = structuredClone(book);
    delete orphan.nodes.snowGift.effects.toy;
    assert.ok(inspect(orphan).some((i) => i.level === 'error'));
});
test('intro is private; pending turns survive reload and stale tokens expire', () => {
    const g = openGame(book, {
        seed: 42,
        start: 0,
    });
    assert.equal(g.state.actors.player.beliefs['эфир'], undefined);
    assert.equal(g.choose('nowkie', 'opening', 0), false);
    const old = g.chat('paplin').revision;
    assert.ok(g.choose('paplin', 'yes', old));
    g.tick();
    assert.equal(g.choose('paplin', 'grumble', old), false);
    const h = openGame(book, {
        saved: g.save(),
    });
    g.tick();
    h.tick();
    assert.deepEqual(g.state, h.state);
});
test('idle world talks and shares evidence; bounded rate and recoverable conflicts', () => {
    // Для спора о новости нужен реально доставленный повод от Вики.
    const config = structuredClone(book);
    config.facts.vikaNews = { topic: 'перерыв', text: 'перерыв перенесли', version: 1 };
    config.people.vika.knowledge = ['vikaNews', ...config.people.vika.knowledge];
    const g = openGame(config, {
        seed: 2,
        start: 0,
    });
    for (let t = 0; t < 1200; t++) g.tick();
    const npc = Object.values(g.state.logs)
        .flat()
        .filter((m) => m.sender !== 'player' && m.target !== 'player');
    assert.ok(npc.length > 6 && npc.length < 400);
    assert.ok(
        Object.values(g.state.actors).some((a) =>
            Object.values(a.beliefs).some(
                (b) =>
                    b.source !== b.origin ||
                    b.source !== Object.keys(g.state.actors).find((k) => g.state.actors[k] === a),
            ),
        ),
    );
    assert.ok(
        Object.values(g.state.actors).some((a) => a.memory.some((m) => m.kind === 'помирились')),
    );
});
test('300 complete campaigns with skips, reloads, alternate routes and hostile choices', () => {
    let totalTicks = 0,
        maxTicks = 0,
        conflict = 0,
        fast = 0;
    for (let seed = 1; seed <= 300; seed++) {
        const cfg = structuredClone(book);
        cfg.people.vika.relations.player = {
            trust: seed % 2 ? 30 : 75,
            affinity: 50,
        };
        let g = openGame(cfg, {
                seed: seed,
                start: 0,
            }),
            turn = 0,
            skips = 0;
        let rand = seed;
        const random = () => {
            rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0;
            return rand / 4294967296;
        };
        for (; turn < 600 && g.progress.placed.length < 3; turn++) {
            if (turn === 12)
                g = openGame(cfg, {
                    saved: g.save(),
                });
            g.tick();
            if (turn % 3 === 0) continue;
            const options = g.state.actors.player.contacts.flatMap((peer) =>
                g
                    .choices(peer)
                    .filter((c) => !c.id.startsWith('social/'))
                    .map((c) => ({
                        ...c,
                        peer,
                    })),
            );
            if (!options.length) continue;
            const c =
                (seed % 3 === 0 && options.find((o) => o.id === 'rush')) ||
                options[Math.floor(random() * options.length)];
            if (
                skips < 4 &&
                seed % 4 === 0 &&
                g.chat(c.peer)?.to === 'player' &&
                g.chat(c.peer)?.next.length
            ) {
                g.ignore(c.peer);
                skips++;
                continue;
            }
            if (g.choose(c.peer, c.id, g.chat(c.peer)?.revision ?? 0)) {
                if (c.id === 'rush') conflict++;
                if (c.id === 'friendSnow' || c.id === 'scoop') fast++;
            }
            for (const k of g.progress.collected) g.place(k);
        }
        assert.equal(
            g.progress.placed.length,
            3,
            'seed ' + seed + ' · ' + JSON.stringify(g.progress.collected),
        );
        assert.equal(new Set(g.progress.collected).size, 3);
        totalTicks += turn;
        maxTicks = Math.max(maxTicks, turn);
    }
    console.log({
        runs: 300,
        meanTicks: totalTicks / 300,
        maxTicks,
        conflict,
        fast,
    });
});
test('automatic cyclic scene concludes without replaying the same node', () => {
    const cfg = structuredClone(book);
    cfg.social = {};
    cfg.nodes = {};
    cfg.nodes.a = {
        from: 'paplin',
        to: 'vika',
        text: 'Раз',
        root: false,
        theme: 'цикл',
        when: {},
        effects: {},
        next: [
            'b'
        ],
        repeat: true,
    };
    cfg.nodes.b = {
        ...cfg.nodes.a,
        from: 'vika',
        to: 'paplin',
        text: 'Два',
        next: [
            'a'
        ],
    };
    cfg.opening = 'a';
    assert.ok(inspect(cfg).some((e) => e.message.includes('цикл')));
    const g = openGame(cfg, {
        seed: 1,
        start: 0,
    });
    for (let i = 0; i < 40; i++) g.tick();
    assert.equal(Object.values(g.state.logs).flat().length, 2);
    assert.ok(g.state.events.some((e) => e.includes('цикл')));
});
test('missing contact is excluded before sending; pending social claims expire with their evidence', () => {
    const cfg = structuredClone(book);
    cfg.people.paplin.contacts = cfg.people.paplin.contacts.filter((p) => p !== 'vika');
    cfg.people.vika.knowledge = [
        'rumor'
    ];
    cfg.facts.rumor.expiresAt = 1;
    const g = openGame(cfg, {
        seed: 1,
        start: 0,
    });
    assert.equal(g.reason('vikaCard'), 'Контакт недоступен');
    assert.ok(g.reason('vikaContact'));
    g.tick();
    assert.equal(g.state.actors.vika.beliefs['эфир'], undefined);
});
