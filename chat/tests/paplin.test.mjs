import test from 'node:test';
import assert from 'node:assert/strict';
import { winterConfig } from '../src/content/winter.ts';
import { createWinterGame, inspectWinterConfig } from '../src/content/scenarios/winter-rules.ts';
import { restartSession } from '../src/ui/progress.ts';

function tick(game, count = 2) {
    for (let i = 0; i < count; i++) {
        game.tick();
    }
}

function say(game, peer, text, advance = 'idle') {
    for (let page = 0; ; page++) {
        const choices = game.choices(peer, page);
        assert.ok(choices.length, 'Недоступная реплика: ' + text);
        const choice = choices.find((item) => item.text === text);
        if (choice) {
            assert.ok(game.choose(peer, choice.id, game.chat(peer)?.revision ?? 0, page));
            if (advance === 'idle') {
                for (let elapsed = 0; elapsed < 90 && game.chat(peer)?.phase !== 'idle'; elapsed++) {
                    game.tick();
                }
                assert.equal(game.chat(peer)?.phase, 'idle');
            } else {
                tick(game, advance);
            }
            return;
        }
    }
}

function meetSneyr(game, alternative = false) {
    say(game, 'paplin', 'Привет');
    say(game, 'paplin', 'А можешь рассказать что вообще ща происходит в итд?');
    say(game, 'paplin', 'А что за игрушки?');
    say(game, 'paplin', 'А ты можешь пж мне ее дать?');
    say(game, 'paplin', 'А кто может объяснить про ивент?');
    if (alternative) {
        say(game, 'paplin', 'А кто то другой может?');
        say(game, 'paplin', 'А ну ладно, давай');
    } else {
        say(game, 'paplin', 'О, да давай');
        say(game, 'paplin', 'Спасибо!');
    }
    assert.ok(game.state.actors.player.contacts.includes('sneyr'));
    assert.ok(game.history('paplin').some((message) => message.contact?.id === 'sneyr'));
}

test('интро Паплина сохраняет реплики и выдаёт игрушку', () => {
    const config = winterConfig();
    assert.deepEqual(inspectWinterConfig(config), []);
    const { game, progress, place } = createWinterGame(config);
    assert.deepEqual(game.choices('paplin').map(({ id }) => id), ['intro']);
    assert.ok(game.reason('question'));
    say(game, 'paplin', 'Привет');
    say(game, 'paplin', 'А можешь рассказать что вообще ща происходит в итд?');
    assert.deepEqual(
        game
            .history('paplin')
            .slice(-3)
            .map((message) => message.text),
        [
            'Ты про новогодний ивент?',
            'хахаха, я сам не знаю',
            'Какие то игрушки надо собирать для елки',
        ],
    );
    say(game, 'paplin', 'А что за игрушки?');
    assert.ok(game.reason('question'));
    say(game, 'paplin', 'А ты можешь пж мне ее дать?', 1);
    assert.ok(game.reason('question'));
    assert.deepEqual(progress.collected, []);
    tick(game, 2);
    assert.equal(game.reason('question'), '');
    const restored = createWinterGame(config, { saved: game.save() }).game;
    assert.ok(restored.choices('paplin').some(({ id }) => id === 'question'));
    assert.deepEqual(progress.collected, [
        'paplinToy'
    ]);
    place('paplinToy');
    assert.deepEqual(progress.placed, [
        'paplinToy'
    ]);
});

test('знакомство через Паплина и подарок Sneyr через пять тиков, в том числе после загрузки', () => {
    const config = winterConfig();
    const { game } = createWinterGame(config);
    meetSneyr(game, true);
    say(game, 'sneyr', 'Привет!');
    say(game, 'sneyr', 'Мне паплин сказал то что ты можешь про ивент рассказать.');
    say(game, 'sneyr', 'Я ничего не понял', 3);
    assert.equal(game.history('sneyr').at(-1).text, 'бля ща');
    const restored = createWinterGame(config, {
        saved: game.save(),
    });
    tick(restored.game, 4);
    assert.deepEqual(restored.progress.collected, ['paplinToy']);
    assert.equal(restored.game.isTyping('sneyr'), false);
    tick(restored.game, 1);
    assert.ok(restored.game.isTyping('sneyr'));
    tick(restored.game, 1);
    assert.equal(restored.game.history('sneyr').at(-1).text, 'Короче лень объяснять держи');
    assert.equal(restored.game.isTyping('sneyr'), false);
    assert.deepEqual(restored.progress.collected, ['paplinToy']);
    assert.deepEqual(restored.game.choices('sneyr'), []);
    tick(restored.game, 2);
    assert.equal(restored.game.history('sneyr').at(-1).text, 'подарок на новый год');
    assert.deepEqual(restored.progress.collected, [
        'paplinToy',
        'sneyrToy'
    ]);
    assert.ok(restored.game.choices('sneyr').some(({ text }) => text === 'Как дела?'));
    say(restored.game, 'sneyr', 'Как дела?');
    assert.ok(restored.game.choices('sneyr').some(({ text }) => text.includes('Ктсупер')));
});

test('весь список NPC участвует в обычном общении, стартовый контакт игрока остаётся сюжетным', () => {
    const config = winterConfig();
    const { game } = createWinterGame(config, { seed: 42 });
    assert.equal(Object.keys(config.people).length, 23);
    assert.equal(config.people.heroka.avatar, '👩‍❤️‍💋‍👩');
    tick(game, 120);
    const active = new Set(Object.values(game.state.logs).flat()
        .filter(({ sender, target }) => sender !== 'player' && target !== 'player')
        .flatMap(({ sender, target }) => [sender, target]));
    assert.deepEqual([...active].sort(), Object.keys(config.people).filter((id) => id !== 'player').sort());
    assert.deepEqual(game.state.actors.player.contacts, ['paplin']);
    assert.deepEqual(game.choices('paplin').map(({ id }) => id), ['intro']);
});

test('игнорирование оставляет возможность написать Ау?, уважение уменьшается', () => {
    const { game } = createWinterGame(winterConfig());
    meetSneyr(game);
    say(game, 'sneyr', 'Объясни что за ивент.');
    assert.equal(game.state.actors.sneyr.relations.player.respect, 45);
    say(game, 'sneyr', 'какая разница?', 0);
    assert.equal(game.isTyping('sneyr'), false);
    tick(game, 1);
    assert.equal(game.isTyping('sneyr'), false);
    assert.equal(game.state.actors.sneyr.relations.player.respect, 35);
    assert.equal(game.history('sneyr').at(-1).text, 'какая разница?');
    say(game, 'sneyr', 'Ау?');
    assert.equal(game.history('sneyr').at(-1).text, 'Собирать игрушки');
});

test('после Ау? обе новые авторские ветки сохраняют ответы и эффекты', () => {
    for (const polite of [true, false]) {
        const { game, progress } = createWinterGame(winterConfig());
        meetSneyr(game);
        say(game, 'sneyr', 'Объясни что за ивент.');
        say(game, 'sneyr', 'какая разница?');
        say(game, 'sneyr', 'Ау?');
        say(game, 'sneyr', 'А дашь игрушку?');
        assert.equal(game.history('sneyr').at(-1).text, 'Думаю нет');
        say(game, 'sneyr', polite ? 'А если пожалуйста' : 'Гандон');
        if (polite) {
            assert.deepEqual(progress.collected, ['paplinToy', 'sneyrToy']);
        } else {
            assert.deepEqual(progress.collected, ['paplinToy']);
            assert.deepEqual(game.history('sneyr').slice(-3).map(({ text }) => text),
                ['ЭЙ', 'не обижай меня', 'нюхайхуй']);
        }
        assert.ok(game.reason('greet'));
        assert.ok(game.reason('demand'));
    }
});

function demand(game) {
    meetSneyr(game);
    say(game, 'sneyr', 'Объясни что за ивент.');
    say(game, 'sneyr', 'Я тут новенький');
}

test('отказ ведёт к блокировке или игрушке в зависимости от ответа', () => {
    for (const polite of [
        true,
        false
    ]) {
        const { game, progress } = createWinterGame(winterConfig());
        demand(game);
        say(game, 'sneyr', 'Ебать так я это и так знаю');
        say(game, 'sneyr', 'Дашь игрушку?');
        if (polite) {
            say(game, 'sneyr', 'А если пожалуйста?');
            assert.deepEqual(progress.collected, [
                'paplinToy',
                'sneyrToy'
            ]);
        } else {
            say(game, 'sneyr', 'Да бля почему?');
            say(game, 'sneyr', 'Ну и иди нахуй');
            assert.equal(game.state.actors.sneyr.relations.player.respect, 5);
            assert.equal(game.isBlocked('sneyr'), true);
            assert.deepEqual(game.choices('sneyr'), []);
            assert.equal(
                createWinterGame(winterConfig(), {
                    saved: game.save(),
                }).game.isBlocked('sneyr'),
                true,
            );
        }
    }
});

test('обе ветки партии в шахматы доставляют контакты и игрушку в заданные тики', () => {
    for (const indirect of [
        true,
        false
    ]) {
        const { game, progress } = createWinterGame(winterConfig());
        demand(game);
        say(game, 'sneyr', 'Ааа. А можешь какую то игрушку дать?');
        if (indirect) {
            say(game, 'sneyr', 'Ахуеть за игрушки что то надо делать?');
            say(game, 'sneyr', 'Окей, что предложишь?', 3);
        } else {
            say(game, 'sneyr', 'Ну а что предложишь?', 3);
        }
        assert.equal(game.history('sneyr').at(-1).text, 'хммм');
        tick(game, 4);
        assert.ok(!game.state.actors.player.contacts.includes('ktsuper'));
        tick(game, 1);
        const firstContactDelay = game.chat('sneyr').due - game.state.tick;
        assert.ok(firstContactDelay >= 2 && firstContactDelay <= 4);
        assert.equal(game.isTyping('sneyr'), false);
        tick(game, firstContactDelay);
        assert.ok(game.isTyping('sneyr'));
        tick(game, 2);
        assert.equal(game.history('sneyr').at(-1).contact.id, 'ktsuper');
        tick(game, 29);
        assert.deepEqual(progress.collected, ['paplinToy']);
        tick(game, 1);
        assert.ok(game.isTyping('sneyr'));
        tick(game, 1);
        assert.equal(game.history('sneyr').at(-1).text, 'БЛЯЯ');
        tick(game, 2);
        assert.equal(game.history('sneyr').at(-1).text, 'проебал');
        tick(game, 2);
        assert.deepEqual(progress.collected, [
            'paplinToy',
            'sneyrToy'
        ]);
        tick(game, 1);
        assert.ok(!game.state.actors.player.contacts.includes('heroka'));
        tick(game, 1);
        assert.ok(game.isTyping('sneyr'));
        tick(game, 3);
        assert.equal(game.history('sneyr').at(-1).text, 'Но тебе надо попросить хероку передать мне пламенный привет');
        const secondContactDelay = game.chat('sneyr').due - game.state.tick;
        assert.ok(secondContactDelay >= 2 && secondContactDelay <= 4);
        assert.equal(game.isTyping('sneyr'), false);
        tick(game, secondContactDelay);
        assert.ok(game.isTyping('sneyr'));
        tick(game, 1);
        assert.equal(game.history('sneyr').at(-1).contact.id, 'heroka');
        say(game, 'sneyr', 'Спасибо');
    }
});

test('сброс во время паузы заменяет сессию и очищает только прогресс мессенджера', () => {
    const config = winterConfig();
    const { game } = createWinterGame(config);
    demand(game);
    say(game, 'sneyr', 'Ааа. А можешь какую то игрушку дать?');
    say(game, 'sneyr', 'Ну а что предложишь?', 2);
    assert.ok(game.chat('sneyr').pending);
    const saved = new Map([
        [
            'itd.winter.progress.test',
            game.save()
        ],
        [
            'itd.winter.edition.1',
            'edition'
        ],
        [
            'account',
            'account-data'
        ],
    ]);
    const storage = {
        get length() {
            return saved.size;
        },
        key(index) {
            return [
                ...saved.keys()
            ][index] ?? null;
        },
        removeItem(key) {
            saved.delete(key);
        },
    };
    const reset = restartSession(config, storage);
    tick(reset.game, 45);
    assert.deepEqual(reset.game.history('sneyr'), []);
    assert.deepEqual(reset.game.state.actors.player.contacts, [
        'paplin'
    ]);
    assert.equal(reset.game.state.actors.sneyr.relations.player.respect, 50);
    assert.deepEqual(reset.progress.collected, []);
    assert.deepEqual([
        ...saved.keys()
    ], [
        'itd.winter.edition.1',
        'account'
    ]);
});
