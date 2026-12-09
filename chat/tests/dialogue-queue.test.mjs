import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../src/engine/index.ts';
import { createCharacterProfile } from '../src/engine/models/character.ts';
import { line } from '../src/engine/models/dialogue.ts';
import { winterConfig } from '../src/content/winter.ts';
import { createWinterGame } from '../src/content/scenarios/winter-rules.ts';

function tick(game, count) {
    for (let elapsed = 0; elapsed < count; elapsed++) {
        game.tick();
    }
}

test('первый входящий текст открывает ответ, обратный контакт заранее не возникает', () => {
    const config = winterConfig(true);
    assert.ok(config.people.player.contacts.includes('paplin'));
    assert.ok(!config.people.paplin.contacts.includes('player'));
    const { game } = createWinterGame(config, { seed: 42, start: 0 });
    assert.ok(game.reason('incoming/paplin-voice/player/how/3'));
    tick(game, 5);
    assert.deepEqual(game.history('paplin'), []);
    assert.ok(!game.state.actors.paplin.contacts.includes('player'));
    assert.ok(game.choose('paplin', 'intro', 0));
    assert.ok(game.state.actors.paplin.contacts.includes('player'));
    tick(game, 3);
    assert.equal(game.history('paplin').at(-1).text, 'ку!');
});

test('сюжетное приветствие занимает одно намерение и после него социальное недоступно', () => {
    const { game } = createWinterGame(winterConfig(true), { seed: 42, start: 0 });
    assert.equal(game.reason('intro'), '');
    assert.ok(game.reason('incoming/paplin-voice/player/hello'));
    assert.ok(game.choose('paplin', 'intro', 0));
    for (let step = 0; step < 6 && game.isStoryActive('paplin'); step++) {
        while (game.chat('paplin').phase !== 'idle') {
            game.tick();
        }
        const [choice] = game.choices('paplin');
        assert.ok(game.choose('paplin', choice.id, game.chat('paplin').revision));
        while (game.chat('paplin').phase !== 'idle') {
            game.tick();
        }
    }
    assert.equal(game.isStoryActive('paplin'), false);
    assert.equal(game.reason('incoming/paplin-voice/player/hello'), 'Намерение не подходит к состоянию разговора');
    assert.ok(game.reason('intro'));
});

test('составная отправка выдерживает длину текста и wait, переживает другой чат и загрузку', () => {
    const longText = 'Длинное сообщение, на ввод которого нужно несколько тиков.';
    const profiles = {
        player: createCharacterProfile('Игрок'),
        peer: createCharacterProfile('Первый'),
        other: createCharacterProfile('Второй'),
    };
    profiles.player.contacts = ['peer', 'other'];
    const config = {
        title: 'Проверка очереди',
        player: 'player',
        people: profiles,
        facts: {},
        social: {},
        nodes: {
            start: line('player', 'peer', `А |\\ ${longText} |\\ [wait: 4s] |\\ В`, {
                root: true, next: ['answer'],
            }),
            answer: line('peer', 'player', 'Ответ', { next: ['finish'] }),
            finish: line('player', 'peer', 'Конец'),
            fallback: line('player', 'peer', 'Другая тема', { root: true }),
            parallel: line('player', 'other', 'Другой чат', { root: true }),
        },
    };
    let game = createEngine(config, { seed: 42, start: 0 });
    assert.ok(game.choose('peer', 'start', 0));
    assert.equal(game.choose('peer', 'start', 0), false);
    assert.equal(game.choose('peer', 'fallback', game.chat('peer').revision), false);
    assert.deepEqual(game.choices('peer'), []);
    assert.ok(game.choose('other', 'parallel', 0));
    assert.equal(game.history('other').at(-1).text, 'Другой чат');
    tick(game, 2);
    assert.deepEqual(game.history('peer').map(({ text }) => text), ['А']);
    game = createEngine(config, { saved: game.save() });
    tick(game, 1);
    assert.equal(game.history('peer').at(-1).text, longText);
    tick(game, 3);
    assert.deepEqual(game.choices('peer'), []);
    assert.equal(game.history('peer').at(-1).text, longText);
    tick(game, 1);
    assert.equal(game.history('peer').at(-1).text, 'В');
    tick(game, 3);
    assert.deepEqual(game.choices('peer').map(({ id }) => id), ['finish']);
    assert.deepEqual(game.history('peer').map(({ time }) => time), [0, 3000, 7000, 10000]);
});
