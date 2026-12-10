import test from 'node:test';
import assert from 'node:assert/strict';
import { winterConfig } from '../src/content/winter.ts';
import { createWinterGame, inspectWinterConfig } from '../src/content/scenarios/winter-rules.ts';
import { pairKey } from '../src/engine/state/game-state.ts';
import { parseMessage } from '../src/engine/dialogues/message-format.ts';

const config = winterConfig();

function open(...contacts) {
    const world = createWinterGame(config, {
        seed: 42,
        start: 0
    });
    world.game.state.actors.player.contacts.push(...contacts);
    return world;
}

function until(game, ready) {
    for (let tick = 0; tick < 1000 && !ready(); tick++) {
        game.tick();
    }
    assert.ok(ready(), 'Сценарий не дошёл до нужного состояния');
}

function choose(game, peer, text) {
    let match;
    let page;
    until(game, () => {
        for (page = 0; page < Object.keys(config.nodes).length / 3; page++) {
            const choices = game.choices(peer, page);
            if (!choices.length) {
                return false;
            }
            match = choices.find((choice) => choice.id === text || choice.text === text);
            if (match) {
                return true;
            }
            if (page > 0 && choices[0].id === game.choices(peer)[0].id) {
                return false;
            }
        }
        return false;
    });
    assert.ok(game.choose(peer, match.id, game.chat(peer)?.revision ?? 0, page));
}

function startSneyrTask(game) {
    for (const text of [
        'demand',
        'Я тут новенький',
        'Ааа. А можешь какую то игрушку дать?',
        'Ахуеть за игрушки что то надо делать?',
        'Окей, что предложишь?',
    ]) {
        choose(game, 'sneyr', text);
    }
}

function history(game, first, second) {
    return game.state.logs[pairKey(first, second)] ?? [];
}

function event(game, first, second, name) {
    return game.state.occurred?.[pairKey(first, second)]?.[name];
}

test('блокировка запускает диалог NPC, угрозу и прощение в правильных чатах', () => {
    const { game } = open('sneyr');
    for (const text of [
        'demand',
        'Я тут новенький',
        'Ебать так я это и так знаю',
        'Дашь игрушку?',
        'Да бля почему?',
        'Ну и иди нахуй',
    ]) {
        choose(game, 'sneyr', text);
    }
    until(game, () => game.isBlocked('sneyr'));
    assert.deepEqual(game.choices('sneyr'), []);
    assert.ok(event(game, 'sneyr', 'player', 'writeKtsuperBecausePlayerHuesos'));
    until(game, () => game.history('ktsuper').some(({ text }) => text === 'все, забанят тебя'));
    assert.ok(game.isBlocked('sneyr'));
    assert.ok(
        history(game, 'sneyr', 'ktsuper').some(
            ({ text, sender, target }) =>
                text === 'ладно😔' && sender === 'ktsuper' && target === 'sneyr',
        ),
    );
    choose(game, 'ktsuper', 'А можно прощения попросить?');
    until(game, () => !game.isBlocked('sneyr'));
    assert.ok(event(game, 'ktsuper', 'player', 'ktsuperAskSneyr'));
    choose(game, 'sneyr', 'ооо спасибо!');
    until(game, () => game.isBlocked('sneyr'));
    assert.equal(game.state.blocked[pairKey('sneyr', 'ktsuper')], undefined);
    assert.ok(
        game
            .history('sneyr')
            .some(
                ({ text, sender, target }) =>
                    text === 'Ну ладно прощу тебя' && sender === 'sneyr' && target === 'player',
            ),
    );
    assert.ok(!history(game, 'sneyr', 'ktsuper').some(({ text }) => text === 'ооо спасибо!'));
});

test('клевета запускает два адресных события и меняет отношение Sneyr к игроку', () => {
    const { game, progress } = open('sneyr');
    startSneyrTask(game);
    until(game, () => event(game, 'sneyr', 'player', 'sneyrIntroduceKtsuper'));
    assert.ok(game.state.actors.player.contacts.includes('ktsuper'));
    assert.ok(!progress.collected.includes('sneyrToy'));
    const respect = game.state.actors.sneyr.relations.player.respect;
    const npcRespect = game.state.actors.ktsuper.relations.sneyr.respect;
    choose(game, 'ktsuper', 'introducedToKtsuper');
    choose(game, 'ktsuper', 'Он сказал то что ты тут главная мразь');
    until(game, () => game.choices('sneyr').some(({ text }) => text === 'Что случилось?'));
    assert.ok(event(game, 'ktsuper', 'player', 'ktsuperWriteSneyrBecausePlayerIsLying'));
    assert.ok(event(game, 'sneyr', 'ktsuper', 'sneyrWritePlayerWatafuckReally'));
    assert.equal(game.state.actors.sneyr.relations.player.respect, Math.max(0, respect - 20));
    assert.equal(game.state.actors.ktsuper.relations.sneyr.respect, npcRespect);
    choose(game, 'sneyr', 'Прости пж что подставил тебя...');
    until(game, () => game.history('sneyr').some(({ text }) => text.startsWith('Нет🫵')));
});

test('привет Хероки, ожидание, поздравление и единственный подарок переживают загрузку', () => {
    const { game } = open('sneyr');
    startSneyrTask(game);
    until(game, () => game.state.actors.player.contacts.includes('heroka'));
    choose(game, 'heroka', 'relaySneyrGreeting');
    choose(game, 'heroka', 'Можешь игрушку дать?');
    choose(game, 'heroka', 'Почему вы такие однотипные задания даете😔');
    choose(game, 'heroka', 'Уважаю, но хочется что то интереснее');
    choose(game, 'heroka', 'Давай');
    choose(game, 'heroka', 'Так не честно');
    until(game, () => game.history('sneyr').some(({ text }) => text === 'респект'));
    assert.ok(event(game, 'player', 'heroka', 'herokaWriteSneyr'));
    assert.ok(event(game, 'heroka', 'sneyr', 'WritePlayerBecauseHeMolodec'));
    until(game, () =>
        history(game, 'heroka', 'sneyr').some(({ text }) => text === 'Ну не хочешь не надо'),
    );
    const npcHistory = history(game, 'heroka', 'sneyr');
    const offer = npcHistory.find(({ text }) => text === 'давай я тебе денег на булочку скину');
    const withdrawal = npcHistory.find(({ text }) => text === 'Ну не хочешь не надо');
    assert.ok(withdrawal.time - offer.time >= 20_000);
    assert.ok(
        game.state.actors.player.memory.some(
            ({ peer, kind }) => peer === 'heroka' && kind === 'playerIsPuppy',
        ),
    );
    choose(game, 'zyska', 'relayHerokaLove');
    until(game, () => event(game, 'zyska', 'player', 'WriteHerokaBecauseSheTheBest'));
    const loaded = createWinterGame(config, {
        saved: game.save()
    });
    until(loaded.game, () => loaded.progress.collected.includes('herokaToy'));
    assert.ok(event(loaded.game, 'zyska', 'heroka', 'SendToyToPlayer'));
    assert.ok(loaded.game.history('heroka').some(({ text }) => text === 'Послушный песик'));
    for (let tick = 0; tick < 500; tick++) {
        loaded.game.tick();
    }
    assert.equal(loaded.progress.collected.filter((id) => id === 'herokaToy').length, 1);
    assert.equal(
        Object.values(loaded.ornamentMessages).filter((id) => id === 'herokaToy').length,
        1,
    );
    assert.equal(loaded.game.history('sneyr').filter(({ text }) => text === 'респект').length, 1);
});

test('чужие варианты из повреждённой очереди недоступны для показа и отправки', () => {
    const { game } = open('heroka', 'sneyr');
    choose(game, 'heroka', 'relaySneyrGreeting');
    until(game, () => game.choices('heroka').length);
    const conversation = game.chat('heroka');
    const foreignIds = [
        'ktsuperAskSneyr',
        'herokaWriteSneyr',
        'demand',
        'missing'
    ];
    conversation.next.push(...foreignIds);
    for (const id of foreignIds) {
        assert.ok(!game.choices('heroka').some((choice) => choice.id === id));
        assert.equal(game.choose('heroka', id, conversation.revision), false);
    }
    assert.deepEqual(
        game.choices('heroka').map(({ text }) => text),
        [
            'Можешь игрушку дать?'
        ],
    );
});

test('все адреса, переходы и ссылки событий зимней конфигурации существуют', () => {
    assert.deepEqual(
        inspectWinterConfig(config).filter(({ level }) => level === 'error'),
        [],
    );
    const events = new Set(
        Object.values(config.nodes).flatMap(({ text, effects }) => [
            effects.event,
            ...parseMessage(text).map((part) => part.effects?.event),
        ]),
    );
    function check(condition) {
        if (!condition) {
            return;
        }
        if (condition.event) {
            assert.ok(events.has(condition.event), condition.event);
        }
        for (const child of [
            ...(condition.all ?? []),
            ...(condition.any ?? []),
            condition.not
        ]) {
            check(child);
        }
    }
    for (const dialogue of Object.values(config.nodes)) {
        check(dialogue.when.requires);
    }
});

test('сохранение предыдущего сценария восстанавливает адресную разблокировку', () => {
    const { game } = open('sneyr', 'ktsuper');
    const old = JSON.parse(game.save());
    const playerPair = pairKey('sneyr', 'player');
    const npcPair = pairKey('sneyr', 'ktsuper');
    old.signature = '[158483,1248965434,3885886098]';
    old.state.actors.sneyr.contacts.push('player');
    old.state.actors.heroka.contacts = [
        'ktsuper'
    ];
    old.state.blocked = {
        [playerPair]: true,
        [npcPair]: true
    };
    old.state.used['ktsuperAskSneyr.0.0.0.0'] = true;
    old.state.logs[npcPair] = [
        {
            sender: 'sneyr',
            target: 'ktsuper',
            text: 'Ладно прощу гада',
            time: 0,
            messageId: 1
        },
    ];
    const { game: restored } = createWinterGame(config, {
        saved: JSON.stringify(old)
    });
    assert.equal(restored.isBlocked('sneyr'), false);
    assert.equal(restored.state.blocked[npcPair], undefined);
    assert.ok(restored.state.actors.heroka.contacts.includes('sneyr'));
    choose(restored, 'sneyr', 'ооо спасибо!');
    until(restored, () => restored.isBlocked('sneyr'));
});

test('чужая пара с таким же именем события не запускает сцену', () => {
    const { game } = open('sneyr', 'ktsuper');
    game.state.occurred = {
        [pairKey('paplin', 'player')]: {
            writeKtsuperBecausePlayerHuesos: 0,
            ktsuperAskSneyr: 0,
            ktsuperWriteSneyrBecausePlayerIsLying: 0,
        },
    };
    for (let tick = 0; tick < 150; tick++) {
        game.tick();
    }
    assert.equal(game.state.used.writeKtsuperBecausePlayerHuesos, undefined);
    assert.equal(game.state.used.ktsuperAskSneyr, undefined);
    assert.equal(game.state.used.ktsuperWriteSneyrBecausePlayerIsLying, undefined);
});
