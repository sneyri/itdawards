import test from 'node:test';
import assert from 'node:assert/strict';
import { winterConfig } from '../src/content/winter.ts';
import { createWinterGame, inspectWinterConfig } from '../src/content/scenarios/winter-rules.ts';
import { contextFor, pairKey } from '../src/engine/state/game-state.ts';
import { line } from '../src/engine/models/dialogue.ts';

const prefix = 'incoming/paplin-voice/player/';
const key = pairKey('player', 'paplin');

function tick(game, ticks) {
    for (let step = 0; step < ticks; step++) game.tick();
}

function choices(game, peer) {
    const found = new Set();
    const all = [];
    for (let page = 0; ; page++) {
        const batch = game.choices(peer, page);
        if (!batch.length || found.has(batch[0].id)) return all;
        for (const item of batch) {
            found.add(item.id);
            all.push({ ...item, page });
        }
    }
}

function send(game, peer, id) {
    const action = choices(game, peer).find((item) => item.id === id);
    assert.ok(action, 'Нет варианта ' + id);
    assert.ok(game.choose(peer, id, game.chat(peer)?.revision ?? 0, action.page));
    for (let step = 0; step < 90 && game.chat(peer).phase !== 'idle'; step++) game.tick();
    assert.equal(game.chat(peer).phase, 'idle');
}

function finishStory(game, peer) {
    while (game.isStoryActive(peer)) {
        send(game, peer, choices(game, peer)[0].id);
    }
}

test('смена темы предлагает конкретные вопросы и хранит ответы по обсуждаемому персонажу', () => {
    const config = winterConfig(true);
    config.social = {};
    let { game } = createWinterGame(config, { seed: 38, start: 0 });
    send(game, 'paplin', 'intro');
    finishStory(game, 'paplin');
    send(game, 'paplin', prefix + 'status');
    assert.ok(game.choices('paplin').some(({ id }) => id === prefix + 'known-person'));
    assert.ok(game.choices('paplin').some(({ id }) => id === 'question'));
    const offered = choices(game, 'paplin');
    assert.ok(offered.some(({ id }) => id === prefix + 'known-person'));
    assert.ok(offered.some(({ id }) => id === prefix + 'unknown-person'));
    assert.ok(offered.every(({ text }) => !['Сменю тему', 'Кстати', 'Ну кста'].includes(text)));
    assert.ok(game.reason(prefix + 'status'));

    send(game, 'paplin', prefix + 'known-person');
    const knownTopic = config.nodes[prefix + 'known-person'].discussion.topic;
    const unknownTopic = config.nodes[prefix + 'unknown-person'].discussion.topic;
    assert.equal(contextFor(game.state, key).topic, knownTopic);
    assert.ok(Object.hasOwn(contextFor(game.state, key).answeredTopics, knownTopic));
    send(game, 'paplin', prefix + 'unknown-person');
    assert.equal(contextFor(game.state, key).topic, unknownTopic);
    game = createWinterGame(config, { saved: game.save() }).game;
    assert.ok(Object.hasOwn(contextFor(game.state, key).answeredTopics, knownTopic));
    assert.ok(Object.hasOwn(contextFor(game.state, key).answeredTopics, unknownTopic));
    const answered = choices(game, 'paplin').map(({ id }) => id);
    assert.ok(!answered.includes(prefix + 'known-person') && !answered.includes(prefix + 'unknown-person'));
});

test('Паплин может обсудить знакомого персонажа без повторной рекомендации знакомства', () => {
    const config = winterConfig(true);
    const recommendation = Object.keys(config.nodes).find((id) =>
        id.startsWith(prefix + 'known-person/') && config.nodes[id].recommendContact === 'sneyr',
    );
    assert.ok(recommendation);
    const { game } = createWinterGame(config, { seed: 38, start: 0 });
    send(game, 'paplin', 'intro');
    finishStory(game, 'paplin');
    send(game, 'paplin', 'question');
    finishStory(game, 'paplin');
    assert.ok(game.state.actors.player.contacts.includes('sneyr'));
    send(game, 'paplin', prefix + 'known-person');
    assert.ok(game.reason(recommendation));
    assert.ok(!game.history('paplin').some(({ text }) => text === config.nodes[recommendation].text));
});

test('новый контакт даёт повод вернуться к уже заданному вопросу', () => {
    const config = winterConfig(true);
    config.social = {};
    const topic = config.nodes[prefix + 'unknown-person'].discussion.topic;
    const contact = topic.slice('person:'.length);
    config.people.player.contacts.push(contact);
    config.nodes.shareTestContact = line('player', 'paplin', '[giveContact: "' + contact + '"]', {
        root: true,
    });
    const { game } = createWinterGame(config, { seed: 38, start: 0 });
    send(game, 'paplin', 'intro');
    finishStory(game, 'paplin');
    send(game, 'paplin', prefix + 'unknown-person');
    const followup = prefix + 'known-person/' + contact;
    assert.ok(game.reason(followup));
    send(game, 'paplin', 'shareTestContact');
    assert.equal(game.reason(followup), '');
    send(game, 'paplin', followup);
    assert.equal(contextFor(game.state, key).answeredTopics[topic], 1);
    assert.ok(game.reason(followup));
});

test('seed 38: после прощания таймер не открывает выпад и знакомство', () => {
    const config = winterConfig(true);
    let { game } = createWinterGame(config, { seed: 38, start: 0 });
    send(game, 'paplin', 'intro');
    while (game.isStoryActive('paplin')) {
        send(game, 'paplin', choices(game, 'paplin')[0].id);
    }
    send(game, 'paplin', prefix + 'status');
    assert.equal(contextFor(game.state, key).lastIntent, 'status-answer');
    assert.equal(contextFor(game.state, key).lastAuthor, 'paplin');
    assert.ok(game.reason(prefix + 'meet'));
    send(game, 'paplin', prefix + 'bye');
    assert.equal(contextFor(game.state, key).phase, 'closed');
    game = createWinterGame(config, { saved: game.save() }).game;
    const count = game.history('paplin').length;
    tick(game, 200);
    assert.equal(contextFor(game.state, key).endedBy, 'farewell');
    assert.equal(game.history('paplin').length, count);
    for (const id of ['insult', 'meet', 'status']) assert.ok(game.reason(prefix + id));
    // Осознанный сюжетный вход является отдельным поводом продолжить общение.
    send(game, 'paplin', 'question');
    assert.equal(contextFor(game.state, key).phase, 'story');
    assert.deepEqual(choices(game, 'paplin').map(({ id }) => id), ['question.0.0', 'question.0.1']);
});

test('выражения работают в узлах, проверяют посещение ветки и сохраняют историю', () => {
    const config = winterConfig();
    config.nodes.branch = line('player', 'paplin', 'Начать проверку', {
        root: true,
        effects: { event: 'начали', respect: 5 },
        next: ['chooseBranch', 'otherBranch'],
    });
    config.nodes.chooseBranch = line('paplin', 'player', 'Открыть ветку', {
        when: { requires: { all: [
            { visited: 'branch' },
            { event: 'начали' },
            { phase: 'story' },
            { respect: 55, max: 60 },
        ] } },
        next: ['take'],
    });
    config.nodes.otherBranch = line('paplin', 'player', 'Другая ветка', {
        when: { requires: { not: { visited: 'branch' } } },
    });
    config.nodes.take = line('player', 'paplin', 'Получить игрушку', { next: ['award'] });
    config.nodes.award = line('paplin', 'player', '[giveToy: "paplinToy"]', {
        next: ['finishWithToy'],
    });
    config.nodes.finishWithToy = line('player', 'paplin', 'Игрушка получена', {
        when: { requires: { toy: 'paplinToy' } },
    });
    config.nodes.followup = line('player', 'paplin', 'Вернуться к результату', {
        root: true,
        when: { requires: { all: [
            { completed: 'branch' },
            { visited: 'chooseBranch' },
            { not: { visited: 'otherBranch' } },
            { contact: 'paplin' },
            { toy: 'paplinToy' },
            { any: [{ tick: 200 }, { sinceMessage: 3 }] },
        ] } },
    });
    let { game, ornamentMessages } = createWinterGame(config, { seed: 1, start: 0 });
    assert.ok(game.reason('followup'));
    send(game, 'paplin', 'branch');
    assert.equal(game.history('paplin').at(-1).text, 'Открыть ветку');
    send(game, 'paplin', 'take');
    send(game, 'paplin', 'finishWithToy');
    ({ game, ornamentMessages } = createWinterGame(config, { saved: game.save() }));
    assert.ok(game.reason('followup'));
    tick(game, 3);
    send(game, 'paplin', 'followup');
    assert.ok(game.reason('branch'));
    assert.deepEqual(Object.values(ornamentMessages), ['paplinToy']);
    const broken = structuredClone(config);
    broken.nodes.followup.when.requires = { not: { visited: 'missing-node' } };
    assert.ok(inspectWinterConfig(broken).some(({ level, message }) =>
        level === 'error' && message.includes('requires')));
});

test('возобновление требует явного приветствия, условия используют предыдущее намерение и cooldown', () => {
    const config = winterConfig(true);
    config.nodes[prefix + 'bye'].when = {
        requires: { all: [
            { previous: 'status-answer', by: 'recipient' },
            { phase: 'open' },
        ] },
    };
    config.nodes[prefix + 'hello'].when = {
        requires: { cooldown: 'farewell', ticks: 200 },
    };
    const { game } = createWinterGame(config, { seed: 38, start: 0 });
    assert.ok(game.reason(prefix + 'bye'));
    send(game, 'paplin', 'intro');
    while (game.isStoryActive('paplin')) {
        send(game, 'paplin', choices(game, 'paplin')[0].id);
    }
    send(game, 'paplin', prefix + 'status');
    send(game, 'paplin', prefix + 'bye');
    const before = game.history('paplin').length;
    tick(game, 185);
    assert.ok(game.reason(prefix + 'hello'));
    tick(game, 15);
    assert.equal(game.history('paplin').length, before);
    send(game, 'paplin', prefix + 'hello');
    assert.equal(contextFor(game.state, key).phase, 'open');
    assert.equal(contextFor(game.state, key).lastIntent, 'greet');
    assert.equal(contextFor(game.state, key).lastAuthor, 'paplin');
});

test('свободные прогоны используют реальные доступные ходы и сохраняют изоляцию пары', () => {
    const config = winterConfig(true);
    let messagesBetweenNpcs = 0;
    let acceptedMoves = 0;
    for (const seed of Array.from({ length: 24 }, (_, index) => index + 1).concat(38)) {
        const { game, progress } = createWinterGame(config, { seed, start: 0 });
        let random = seed;
        for (let step = 0; step < 500; step++) {
            game.tick();
            if (step % 4) continue;
            const available = game.state.actors.player.contacts.flatMap((peer) =>
                choices(game, peer).map((option) => ({ ...option, peer })),
            );
            if (!available.length) continue;
            random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
            const action = available[random % available.length];
            const conversation = game.chat(action.peer);
            if (game.isStoryActive(action.peer)) assert.ok(conversation.next.includes(action.id));
            assert.ok(game.choose(action.peer, action.id, conversation?.revision ?? 0, action.page));
            acceptedMoves++;
        }
        assert.equal(new Set(progress.collected).size, progress.collected.length);
        assert.ok(Object.values(game.state.pairs).every(({ pending, due }) => !pending || due > game.state.tick));
        messagesBetweenNpcs += Object.entries(game.state.logs)
            .filter(([pair]) => !JSON.parse(pair).includes('player'))
            .reduce((total, [, log]) => total + log.length, 0);
    }
    assert.ok(messagesBetweenNpcs > 100);
    assert.ok(acceptedMoves > 100);
    console.log({ simulationRuns: 25, ticksPerRun: 500, acceptedMoves, messagesBetweenNpcs });
});
