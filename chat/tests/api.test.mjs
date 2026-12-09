import { createWinterGame } from '../src/content/scenarios/winter-rules.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { compileDialogues } from '../src/engine/dialogues/compile.ts';
import { createEngine } from '../src/engine/index.ts';
import { inspect } from '../src/engine/validate.ts';
import { line } from '../src/engine/models/dialogue.ts';
import { createCharacterProfile } from '../src/engine/models/character.ts';
import { winterConfig } from '../src/content/winter.ts';
import { winterConfig as legacyConfig } from './fixtures/legacy/winter.ts';
function fixture() {
    return {
        title: 'Проверка движка',
        player: 'player',
        opening: 'opening',
        people: {
            player: {
                ...createCharacterProfile('Игрок'),
                contacts: [
                    'paplin',
                    'vika'
                ],
            },
            paplin: {
                ...createCharacterProfile('Паплин'),
                contacts: [
                    'nowkie'
                ],
            },
            vika: createCharacterProfile('Вика'),
            nowkie: createCharacterProfile('Илья'),
        },
        nodes: {
            opening: line('paplin', 'player', 'Привет!', {
                theme: 'Вступление',
                next: [
                    'welcome'
                ],
            }),
            welcome: line('player', 'paplin', 'Привет, Паплин!', {
                theme: 'Вступление',
                next: [
                    'thanks'
                ],
            }),
            thanks: line('paplin', 'player', 'Рад знакомству.', {
                theme: 'Вступление',
            }),
            askContact: line('player', 'paplin', 'Дашь контакт Ильи?', {
                root: true,
                next: [
                    'give'
                ],
            }),
            give: line('paplin', 'player', 'Вот его контакт.', {
                effects: {
                    contact: 'nowkie',
                },
            }),
            sayToVika: line('player', 'vika', 'Как дела?', {
                theme: 'Приветствие',
                root: true,
                next: [
                    'vikaReply'
                ],
            }),
            vikaReply: line('vika', 'player', 'Всё хорошо.', {
                theme: 'Приветствие',
            }),
        },
        facts: {},
        social: {},
    };
}
const choose = (game, peer, id) => game.choose(peer, id, game.chat(peer)?.revision ?? 0);
function advance(game) {
    game.tick();
    game.tick();
    game.tick();
    game.tick();
}
test('вступление проходит через чтение и набор, затем открывается инициатива', () => {
    const game = createEngine(fixture());
    assert.equal(game.history('paplin')[0].text, 'Привет!');
    assert.ok(choose(game, 'paplin', 'welcome'));
    assert.equal(game.chat('paplin').phase, 'read');
    game.tick();
    assert.equal(game.isOnline('paplin'), true);
    assert.equal(game.isTyping('paplin'), false);
    game.tick();
    assert.equal(game.chat('paplin').phase, 'type');
    game.tick();
    assert.equal(game.history('paplin').at(-1).text, 'Рад знакомству.');
    assert.deepEqual(
        game.choices('paplin').map(({ id }) => id),
        [
            'askContact'
        ],
    );
});
test('параллельные переписки сохраняют свои темы и состояние', () => {
    const game = createEngine(fixture());
    assert.ok(choose(game, 'paplin', 'welcome'));
    assert.ok(choose(game, 'vika', 'sayToVika'));
    advance(game);
    assert.equal(game.chat('paplin').theme, 'Вступление');
    assert.equal(game.chat('vika').theme, 'Приветствие');
    assert.equal(game.history('paplin').at(-1).sender, 'paplin');
    assert.equal(game.history('vika').at(-1).sender, 'vika');
});

test('перед набором NPC появляется в сети, длительность зависит от букв', () => {
    const config = fixture();
    config.nodes.thanks.text = 'Да' + '!? '.repeat(20) + '🙂';
    config.nodes.vikaReply.text = 'я'.repeat(25);
    const game = createEngine(config);
    assert.ok(choose(game, 'paplin', 'welcome'));
    assert.ok(choose(game, 'vika', 'sayToVika'));
    game.tick();
    assert.ok(game.isOnline('paplin') && game.isOnline('vika'));
    assert.ok(!game.isTyping('paplin') && !game.isTyping('vika'));
    game.tick();
    assert.ok(game.isTyping('paplin') && game.isTyping('vika'));
    game.tick();
    assert.equal(game.history('paplin').at(-1).sender, 'paplin');
    assert.ok(game.isTyping('vika'));
    game.tick();
    assert.equal(game.history('vika').at(-1).sender, 'vika');
    assert.equal(game.isTyping('vika'), false);
});

test('присутствие учитывает переписку между NPC и сохраняется после доставки', () => {
    const config = fixture();
    delete config.opening;
    config.people.vika.contacts = ['nowkie'];
    config.nodes = {
        ping: line('vika', 'nowkie', 'Привет', { root: true }),
    };
    let game = createEngine(config, { seed: 42, start: 0 });
    assert.equal(game.isOnline('vika'), false);
    for (let elapsed = 0; elapsed < 5; elapsed++) {
        game.tick();
    }
    assert.equal(game.isOnline('vika'), true);
    assert.equal(game.isTyping('vika'), false);
    assert.deepEqual(game.history('vika'), []);
    game.tick();
    game.tick();
    assert.equal(game.isOnline('vika'), true);
    assert.equal(game.isOnline('nowkie'), true);
    game = createEngine(config, { saved: game.save() });
    for (let elapsed = 0; elapsed < 19; elapsed++) {
        game.tick();
    }
    assert.equal(game.isOnline('vika'), true);
    game.tick();
    assert.equal(game.isOnline('vika'), false);
    assert.equal(game.isOnline('nowkie'), false);
});
test('контакт появляется после ответа, использованная инициатива исчезает', () => {
    const game = createEngine(fixture());
    assert.ok(choose(game, 'paplin', 'welcome'));
    advance(game);
    assert.ok(choose(game, 'paplin', 'askContact'));
    assert.ok(!game.state.actors.player.contacts.includes('nowkie'));
    game.tick();
    const delay = game.chat('paplin').due - game.state.tick;
    assert.ok(delay >= 2 && delay <= 4);
    assert.equal(game.isTyping('paplin'), false);
    for (let elapsed = 0; elapsed < delay; elapsed++) {
        assert.ok(!game.state.actors.player.contacts.includes('nowkie'));
        game.tick();
    }
    assert.ok(game.isTyping('paplin'));
    assert.ok(!game.state.actors.player.contacts.includes('nowkie'));
    game.tick();
    assert.equal(game.history('paplin').at(-1).contact.id, 'nowkie');
    assert.ok(game.state.actors.player.contacts.includes('nowkie'));
    assert.equal(choose(game, 'paplin', 'askContact'), false);
    assert.equal(choose(game, 'vika', 'askContact'), false);
});
test('доверие проверяется в указанном направлении', () => {
    const book = fixture();
    book.nodes.welcome.when = {
        relationshipOf: 'recipient',
        trust: 60,
    };
    book.people.player.relations.paplin = {
        trust: 100,
    };
    const game = createEngine(book);
    assert.equal(game.reason('welcome'), 'Отношения');
    assert.equal(choose(game, 'paplin', 'welcome'), false);
    book.people.paplin.relations.player = {
        trust: 60,
    };
    assert.ok(choose(createEngine(book), 'paplin', 'welcome'));
});
test('изменение порядка узлов совместимо с сохранением, изменение текста требует новой редакции', () => {
    const book = legacyConfig();
    const { game } = createWinterGame(book, {
        seed: 42,
        start: 0,
    });
    assert.ok(choose(game, 'paplin', 'yes'));
    game.tick();
    const saved = game.save();
    const reordered = {
        ...book,
        nodes: Object.fromEntries(Object.entries(book.nodes).reverse()),
    };
    const { game: loaded } = createWinterGame(reordered, {
        saved,
    });
    advance(game);
    advance(loaded);
    assert.deepEqual(loaded.state, game.state);
    book.nodes.opening.text += '!';
    assert.throws(
        () =>
            createWinterGame(book, {
                saved,
            }),
        /другой редакции/,
    );
});
test('перенесённые авторские реплики достигаются через ключи узлов', () => {
    const book = legacyConfig();
    book.opening = 'player.intro';
    const { game } = createWinterGame(book);
    const reply = game.choices('paplin').find((option) => option.id === 'player.intro.0');
    assert.equal(reply.text, 'Привет! Да, только осматриваюсь.');
    assert.ok(choose(game, 'paplin', reply.id));
    advance(game);
    assert.equal(
        game.history('paplin').at(-1).text,
        'Тогда добро пожаловать! Если что, спрашивай.',
    );
});
test('одну входящую реплику могут начать игрок и NPC, вложенные ответы меняют роли', () => {
    const config = fixture();
    config.people.paplin.contacts = [
        'vika'
    ];
    config.people.player.contacts.push('nowkie');
    const catalogs = {
        vika: {
            hello: {
                text: 'Как у тебя дела?',
                replies: [
                    {
                        text: 'Всё хорошо.',
                    },
                ],
            },
        },
    };
    Object.assign(config.nodes, compileDialogues(catalogs, 'player', Object.keys(config.people)));
    const game = createEngine(config);
    assert.ok(choose(game, 'vika', 'vika.hello'));
    advance(game);
    assert.equal(game.history('vika').at(-1).sender, 'vika');
    for (let i = 0; i < 35; i++) game.tick();
    const npcChat = Object.values(game.state.logs).find(
        (rows) => rows[0]?.sender === 'paplin' && rows[0]?.target === 'vika',
    );
    assert.deepEqual(
        npcChat.map(({ sender, target, text }) => [
            sender,
            target,
            text
        ]),
        [
            [
                'paplin',
                'vika',
                'Как у тебя дела?'
            ],
            [
                'vika',
                'paplin',
                'Всё хорошо.'
            ],
        ],
    );
});
test('NPC сам использует адресованный игроку диалог с указанным отправителем', () => {
    const config = fixture();
    config.people.vika.contacts = [
        'player'
    ];
    Object.assign(
        config.nodes,
        compileDialogues(
            {
                player: {
                    ping: {
                        from: 'vika',
                        text: 'Привет!',
                        replies: [
                            {
                                text: 'Привет, Вика!',
                            },
                        ],
                    },
                },
            },
            'player',
            Object.keys(config.people),
        ),
    );
    const game = createEngine(config);
    for (let i = 0; i < 5; i++) game.tick();
    assert.ok(game.isOnline('vika'));
    assert.equal(game.isTyping('vika'), false);
    game.tick();
    assert.ok(game.isTyping('vika'));
    game.tick();
    assert.equal(game.history('vika')[0].sender, 'vika');
    assert.ok(choose(game, 'vika', 'ping.0'));
});
test('движок запускает самостоятельный сценарий без зимних полей и вступления', () => {
    const config = fixture();
    delete config.opening;
    assert.equal('toys' in config, false);
    assert.equal('finale' in config, false);
    assert.deepEqual(
        inspect(config).filter((issue) => issue.level === 'error'),
        [],
    );
    const game = createEngine(config);
    assert.equal(game.history('paplin').length, 0);
    assert.ok(choose(game, 'paplin', 'askContact'));
    for (let elapsed = 0; elapsed < 7 && game.chat('paplin').phase !== 'idle'; elapsed++) {
        game.tick();
    }
    assert.equal(game.history('paplin').at(-1).contact.id, 'nowkie');
});
test('отправитель и адресат выбирают фразы из собственных карточек', () => {
    const config = fixture();
    config.social = {
        ask: 50,
    };
    config.people.player.phrases = {
        question: 'Что нового в редакции?',
    };
    config.people.paplin.phrases = {
        noNews: 'Сводка пока пуста.',
    };
    const game = createEngine(config);
    assert.ok(choose(game, 'paplin', 'welcome'));
    advance(game);
    const question = game
        .choices('paplin')
        .find((choice) => choice.text === 'Что нового в редакции?');
    assert.ok(question);
    assert.ok(choose(game, 'paplin', question.id));
    advance(game);
    assert.equal(game.history('paplin').at(-1).text, 'Сводка пока пуста.');
});
test('повреждённые данные возвращают ошибки с именами полей', () => {
    const config = fixture();
    config.facts = {
        source: {
            text: 'Проверка',
            topic: 'Эфир',
            version: 1,
            rumorVariant: 'broken',
        },
        broken: null,
    };
    config.nodes.welcome.next = [
        'missing'
    ];
    config.people.paplin.phrases = {
        noNews: 7,
    };
    const messages = inspect(config).map((issue) => issue.message);
    assert.ok(
        messages.some((message) => message.includes('source') && message.includes('пересказ')),
    );
    assert.ok(
        messages.some((message) => message.includes('welcome') && message.includes('missing')),
    );
    assert.ok(messages.some((message) => message.includes('paplin') && message.includes('фразы')));
    assert.throws(() => createEngine(config), /Некорректная конфигурация/);
});
test('API не позволяет пропустить сюжет, сменить ветку или отправить реплику раньше времени', () => {
    const config = fixture();
    config.people.paplin.contacts.push('player');
    config.nodes.interruption = line('paplin', 'player', 'Другая сцена', {
        root: true,
    });
    const game = createEngine(config);
    const revision = game.chat('paplin').revision;
    game.ignore('paplin');
    assert.equal(game.chat('paplin').revision, revision);
    for (let tick = 0; tick < 20; tick++) {
        game.tick();
    }
    assert.deepEqual(game.history('paplin').map(({ text }) => text), ['Привет!']);
    assert.equal(game.choose('paplin', 'askContact', revision), false);
    assert.equal(game.choose('paplin', 'give', revision), false);
    assert.ok(choose(game, 'paplin', 'welcome'));
    assert.equal(choose(game, 'paplin', 'askContact'), false);
    game.tick();
    assert.equal(choose(game, 'paplin', 'askContact'), false);
    assert.ok(choose(game, 'vika', 'sayToVika'));
    const restored = createEngine(config, {
        saved: game.save(),
    });
    assert.equal(choose(restored, 'paplin', 'askContact'), false);
    advance(restored);
    assert.equal(restored.choose('paplin', 'askContact', revision), false);
    assert.ok(choose(restored, 'paplin', 'askContact'));
    assert.equal(restored.history('vika').at(-1).text, 'Всё хорошо.');
});
test('другой сценарий подключает собственный эффект, который сохраняется и блокирует повтор', () => {
    const config = fixture();
    delete config.opening;
    config.nodes.askContact.next = [
        'give'
    ];
    config.nodes.give.effects = {
        issuePass: 'archive',
    };
    config.nodes.askContact.repeat = true;
    config.nodes.give.repeat = true;
    const scenario = {
        effectFields: [
            'issuePass'
        ],
        checkMessage(state, dialogue) {
            if (dialogue.effects.issuePass && state.scenario.pass) {
                return 'Пропуск уже выдан';
            }
            return '';
        },
        applyMessage(state, dialogue) {
            if (dialogue.effects.issuePass) {
                state.scenario.pass = dialogue.effects.issuePass;
            }
        },
    };
    const game = createEngine(config, {
        scenario,
    });
    assert.ok(choose(game, 'paplin', 'askContact'));
    advance(game);
    assert.equal(game.state.scenario.pass, 'archive');
    const restored = createEngine(config, {
        scenario,
        saved: game.save(),
    });
    assert.equal(restored.state.scenario.pass, 'archive');
    assert.equal(restored.reason('give'), 'Пропуск уже выдан');
    assert.equal(choose(restored, 'paplin', 'askContact'), false);
});
