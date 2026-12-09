import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { winterConfig } from '../src/content/winter.ts';
import { createWinterGame, inspectWinterConfig } from '../src/content/scenarios/winter-rules.ts';
import { pairKey } from '../src/engine/state/game-state.ts';
import { parseMessage } from '../src/engine/dialogues/message-format.ts';

const prefix = 'incoming/paplin-voice/player/';

function completeIntro(game) {
    choose(game, 'intro');
    while (game.isStoryActive('paplin')) {
        const next = game.choices('paplin')[0];
        assert.ok(next);
        choose(game, next.id);
    }
}

function choose(game, id) {
    const visited = new Set();
    for (let page = 0; ; page++) {
        const choices = game.choices('paplin', page);
        const signature = choices.map((choice) => choice.id).join(',');
        assert.ok(choices.length && !visited.has(signature), 'Нет варианта ' + id);
        visited.add(signature);
        if (choices.some((choice) => choice.id === id)) {
            assert.ok(game.choose('paplin', id, game.chat('paplin')?.revision ?? 0, page));
            for (let elapsed = 0; elapsed < 90 && game.chat('paplin')?.phase !== 'idle'; elapsed++) {
                game.tick();
            }
            assert.equal(game.chat('paplin')?.phase, 'idle');
            return;
        }
    }
}

test('ручная редакция сохраняет сюжетные узлы и реакции по уважению', () => {
    const regular = winterConfig();
    const config = winterConfig(true);
    assert.deepEqual(inspectWinterConfig(config).filter((issue) => issue.level === 'error'), []);
    for (const [id, dialogue] of Object.entries(regular.nodes)) {
        assert.deepEqual(config.nodes[id], dialogue);
    }
    const { game } = createWinterGame(config, { seed: 42 });
    assert.ok(game.reason(prefix + 'hello/0'));
    assert.equal(game.reason(prefix + 'hello/4'), '');
    assert.deepEqual(game.choices('paplin').map(({ id }) => id), ['intro']);
    completeIntro(game);
    choose(game, prefix + 'known-person');
    choose(game, prefix + 'thanks');
    assert.equal(game.state.actors.paplin.relations.player.respect, 80);
    assert.ok(game.history('paplin').some(({ text }) => text === 'ку!'));
    assert.equal(game.isStoryActive('paplin'), false);
});

test('оскорбления открывают блокировку, социальные контакты ходят между НПС', () => {
    const config = winterConfig(true);
    config.nodes[prefix + 'known-person'].effects.event = 'провокация';
    const { game } = createWinterGame(config, { seed: 42 });
    completeIntro(game);
    assert.ok(game.reason(prefix + 'insult'));
    choose(game, prefix + 'known-person');
    choose(game, prefix + 'insult');
    choose(game, prefix + 'insult-again');
    assert.equal(game.state.actors.paplin.relations.player.respect, 15);
    choose(game, prefix + 'escalate');
    assert.equal(game.isBlocked('paplin'), true);
    assert.deepEqual(game.choices('paplin'), []);

    for (let tick = 0; tick < 150; tick++) {
        game.tick();
    }
    assert.ok(game.state.logs[pairKey('paplin', 'sneyr')]?.length);
    assert.ok(Object.entries(game.state.logs).some(([key, messages]) =>
        !JSON.parse(key).includes('player') && messages.some((message) => message.contact),
    ));
    assert.ok(!game.state.actors.player.contacts.includes('sneyr'));
});

test('при низком уважении приветствие может остаться без ответа', () => {
    const config = winterConfig(true);
    // Проверяем социальное приветствие отдельно от приоритетного сюжетного входа.
    delete config.nodes.intro.socialIntent;
    config.nodes[prefix + 'hello'].when = {};
    config.people.paplin.relations.player.respect = 35;
    const responses = new Set();
    for (const seed of [1, 20, 42, 120, 1000, 2026, 65535]) {
        const { game } = createWinterGame(config, { seed });
        const before = game.history('paplin').length;
        choose(game, prefix + 'hello');
        const reply = game.history('paplin').slice(before + 1);
        responses.add(reply.map((message) => message.text).join(''));
        assert.equal(game.isBlocked('paplin'), false);
    }
    assert.deepEqual(responses, new Set(['?', '']));
});

test('активная обычная ветка изолирована, а после прощания пара выдерживает паузу', () => {
    const config = winterConfig(true);
    delete config.social.befriend;
    config.people.paplin.contacts = ['sneyr'];
    let { game } = createWinterGame(config, { seed: 42, start: 0 });
    completeIntro(game);
    choose(game, prefix + 'known-person');
    for (let tick = 0; tick < 200 && !game.choices('paplin').some(({ id }) =>
        id.startsWith(prefix + 'how/')); tick++) {
        game.tick();
    }
    assert.ok(game.isStoryActive('paplin'));
    const previous = structuredClone(game.chat('paplin'));
    assert.deepEqual(game.choices('paplin'), [{ id: previous.next[0], text: 'Норм' }]);
    assert.equal(game.choose('paplin', 'intro', previous.revision), false);
    assert.equal(game.choose('paplin', prefix + 'bye', previous.revision), false);
    assert.equal(game.choose('paplin', 'social/invalid', previous.revision), false);
    game.ignore('paplin');
    const npcBefore = Object.values(game.state.logs).flat().filter((message) =>
        message.sender !== 'player' && message.target !== 'player').length;
    for (let tick = 0; tick < 150; tick++) {
        game.tick();
        game.choices('sneyr');
    }
    const npcAfter = Object.values(game.state.logs).flat().filter((message) =>
        message.sender !== 'player' && message.target !== 'player').length;
    assert.ok(npcAfter > npcBefore);
    assert.deepEqual(game.chat('paplin'), previous);
    game = createWinterGame(config, { saved: game.save() }).game;
    assert.deepEqual(game.chat('paplin'), previous);
    choose(game, previous.next[0]);
    choose(game, prefix + 'bye');
    const count = game.history('paplin').length;
    for (let tick = 0; tick < 170; tick++) {
        game.tick();
    }
    assert.equal(game.history('paplin').length, count);
});

test('после завершения сюжетной ветки входы и награда недоступны даже после загрузки', () => {
    const config = winterConfig(true);
    let { game } = createWinterGame(config, { seed: 42 });
    choose(game, 'intro');
    while (game.isStoryActive('paplin')) {
        const next = game.choices('paplin')[0];
        assert.ok(next);
        choose(game, next.id);
    }
    game = createWinterGame(config, { saved: game.save() }).game;
    assert.equal(game.choose('paplin', 'intro', game.chat('paplin').revision), false);
    assert.equal(game.history('paplin').filter((message) => message.text === 'Да, держи').length, 1);

    // Открытый сюжетным способом контакт получает два входа в одну сцену.
    const path = ['question', 'question.0.0', 'question.0.0.0.0'];
    for (const id of path) {
        choose(game, id);
    }
    assert.ok(game.state.actors.player.contacts.includes('sneyr'));
    function greet(id) {
        assert.ok(game.choices('sneyr').some((choice) => choice.id === id));
        assert.ok(game.choose('sneyr', id, game.chat('sneyr')?.revision ?? 0));
        game.tick();
        game.tick();
        game.tick();
        game.tick();
    }
    greet('greet');
    greet('greet.0.0');
    greet('greet.0.0.0.0');
    for (let tick = 0; tick < 10 && game.chat('sneyr').phase !== 'idle'; tick++) {
        game.tick();
    }
    game = createWinterGame(config, { saved: game.save() }).game;
    assert.ok(game.reason('demand'));
    assert.equal(game.choose('sneyr', 'demand', game.chat('sneyr').revision), false);
    assert.equal(game.history('sneyr').filter(({ text }) => text === 'подарок на новый год').length, 1);
});

test('свободное общение и варианты игрока используют только авторский банк', () => {
    const config = winterConfig(true);
    const source = readFileSync(new URL('../PHRASES/Sneyr.md', import.meta.url), 'utf8')
        .split('## Базовое общение')[1];
    const expected = new Set();
    const choices = new Set();
    for (const match of source.matchAll(/^- (.+)$/gm)) {
        for (const name of Object.values(config.people).map((profile) => profile.name)) {
            const parts = parseMessage(match[1].replaceAll('{recipient}', name)
                .replaceAll('{target}', name).replaceAll('[ingore]', '[ignore]'));
            const texts = parts.map((part) => part.text).filter(Boolean);
            texts.forEach((text) => expected.add(text));
            choices.add(texts.join(' '));
        }
    }
    for (const [id, dialogue] of Object.entries(config.nodes)) {
        if (id.startsWith('incoming/paplin-voice/')) {
            for (const part of parseMessage(dialogue.text)) {
                if (part.text) {
                    assert.ok(expected.has(part.text), id + ': ' + part.text);
                }
            }
        }
    }
    for (const seed of [17, 42, 2026]) {
        const { game } = createWinterGame(config, { seed, start: 0 });
        for (let tick = 0; tick < 600; tick++) {
            game.tick();
            game.choices('paplin').filter(({ id }) => id.startsWith(prefix)).forEach(({ text }) => {
                assert.ok(choices.has(text));
            });
        }
        const npcLogs = Object.values(game.state.logs).filter((messages) =>
            messages.every(({ sender, target }) => sender !== 'player' && target !== 'player'),
        );
        assert.ok(npcLogs.length > 0);
        for (const messages of npcLogs) {
            const sent = new Map();
            let lastFarewell = -Infinity;
            for (const { sender, text, contact, time } of messages) {
                assert.ok(expected.has(text));
                if (text === 'Все связь') {
                    assert.ok(time - lastFarewell >= 180_000);
                    lastFarewell = time;
                    continue;
                }
                if (text === 'Спасибо') {
                    continue;
                }
                const key = JSON.stringify([sender, text, contact?.id]);
                const previous = sent.get(key);
                if (previous !== undefined) {
                    assert.ok(['Как дела?', 'Норм'].includes(text) && time - previous >= 180_000,
                        'Повтор без нового повода: ' + text);
                }
                sent.set(key, time);
            }
        }
    }
});

test('социальное действие без авторского ответа не предлагается и не выполняется', () => {
    const config = winterConfig(true);
    config.nodes = {};
    config.social = { ask: 100, befriend: 100, help: 100 };
    for (const profile of Object.values(config.people)) {
        delete profile.phrases?.befriendAnswer;
    }
    const { game } = createWinterGame(config, { seed: 42, start: 0 });
    assert.deepEqual(game.choices('paplin'), []);
    for (let tick = 0; tick < 300; tick++) {
        game.tick();
    }
    assert.deepEqual(game.state.logs, {});
});
