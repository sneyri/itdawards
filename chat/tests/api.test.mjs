import test from 'node:test'
import assert from 'node:assert/strict'
import { compileDialogues } from '../src/engine/dialogues/compile.ts'
import { createEngine } from '../src/engine/index.ts'
import { line } from '../src/engine/models/dialogue.ts'
import { createCharacterProfile } from '../src/engine/models/character.ts'
import { winterConfig } from '../src/content/winter.ts'

function fixture() {
    return {
        title: 'Проверка движка',
        player: 'player',
        opening: 'opening',
        finale: 'Конец',
        people: {
            player: { ...createCharacterProfile('Игрок'), contacts: ['paplin', 'vika'] },
            paplin: { ...createCharacterProfile('Паплин'), contacts: ['nowkie'] },
            vika: createCharacterProfile('Вика'),
            nowkie: createCharacterProfile('Илья'),
        },
        nodes: {
            opening: line('paplin', 'player', 'Привет!', { theme: 'Вступление', next: ['welcome'] }),
            welcome: line('player', 'paplin', 'Привет, Паплин!', {
                theme: 'Вступление',
                next: ['thanks'],
            }),
            thanks: line('paplin', 'player', 'Рад знакомству.', { theme: 'Вступление' }),
            askContact: line('player', 'paplin', 'Дашь контакт Ильи?', { root: true, next: ['give'] }),
            give: line('paplin', 'player', 'Вот его контакт.', { effects: { contact: 'nowkie' } }),
            sayToVika: line('player', 'vika', 'Как дела?', {
                theme: 'Приветствие',
                root: true,
                next: ['vikaReply'],
            }),
            vikaReply: line('vika', 'player', 'Всё хорошо.', { theme: 'Приветствие' }),
        },
        facts: {},
        toys: {},
        social: {},
    }
}

const choose = (game, peer, id) => game.choose(peer, id, game.chat(peer)?.revision ?? 0)
function advance(game) {
    game.tick()
    game.tick()
}

test('вступление проходит через чтение и набор, затем открывается инициатива', () => {
    const game = createEngine(fixture())
    assert.equal(game.history('paplin')[0].text, 'Привет!')
    assert.ok(choose(game, 'paplin', 'welcome'))
    assert.equal(game.chat('paplin').phase, 'read')
    game.tick()
    assert.equal(game.chat('paplin').phase, 'type')
    game.tick()
    assert.equal(game.history('paplin').at(-1).text, 'Рад знакомству.')
    assert.deepEqual(
        game.choices('paplin').map(({ id }) => id),
        ['askContact'],
    )
})

test('параллельные переписки сохраняют свои темы и состояние', () => {
    const game = createEngine(fixture())
    assert.ok(choose(game, 'paplin', 'welcome'))
    assert.ok(choose(game, 'vika', 'sayToVika'))
    advance(game)
    assert.equal(game.chat('paplin').theme, 'Вступление')
    assert.equal(game.chat('vika').theme, 'Приветствие')
    assert.equal(game.history('paplin').at(-1).sender, 'paplin')
    assert.equal(game.history('vika').at(-1).sender, 'vika')
})

test('контакт появляется после ответа, использованная инициатива исчезает', () => {
    const game = createEngine(fixture())
    game.ignore('paplin')
    assert.equal(game.history('paplin').length, 1)
    assert.equal(game.state.actors.paplin.memory.at(-1).kind, 'пропуск')
    assert.ok(choose(game, 'paplin', 'askContact'))
    assert.ok(!game.state.actors.player.contacts.includes('nowkie'))
    advance(game)
    assert.equal(game.history('paplin').at(-1).contact.id, 'nowkie')
    assert.ok(game.state.actors.player.contacts.includes('nowkie'))
    assert.equal(choose(game, 'paplin', 'askContact'), false)
    assert.equal(choose(game, 'vika', 'askContact'), false)
})

test('доверие проверяется в указанном направлении', () => {
    const book = fixture()
    book.nodes.welcome.when = { relationshipOf: 'recipient', trust: 60 }
    book.people.player.relations.paplin = { trust: 100 }
    const game = createEngine(book)
    assert.equal(game.reason('welcome'), 'Отношения')
    assert.equal(choose(game, 'paplin', 'welcome'), false)
    book.people.paplin.relations.player = { trust: 60 }
    assert.ok(choose(createEngine(book), 'paplin', 'welcome'))
})

test('изменение порядка узлов совместимо с сохранением, изменение текста требует новой редакции', () => {
    const book = winterConfig()
    const game = createEngine(book, { seed: 42, start: 0 })
    assert.ok(choose(game, 'paplin', 'yes'))
    game.tick()
    const saved = game.save()
    const reordered = { ...book, nodes: Object.fromEntries(Object.entries(book.nodes).reverse()) }
    const loaded = createEngine(reordered, { saved })
    advance(game)
    advance(loaded)
    assert.deepEqual(loaded.state, game.state)
    book.nodes.opening.text += '!'
    assert.throws(() => createEngine(book, { saved }), /другой редакции/)
})

test('перенесённые авторские реплики достигаются через ключи узлов', () => {
    const book = winterConfig()
    book.opening = 'player.intro'
    const game = createEngine(book)
    const reply = game.choices('paplin').find((option) => option.id === 'player.intro.0')
    assert.equal(reply.text, 'Привет! Да, только осматриваюсь.')
    assert.ok(choose(game, 'paplin', reply.id))
    advance(game)
    assert.equal(game.history('paplin').at(-1).text, 'Тогда добро пожаловать! Если что, спрашивай.')
})

test('одну входящую реплику могут начать игрок и NPC, вложенные ответы меняют роли', () => {
    const config = fixture()
    config.people.paplin.contacts = ['vika']
    config.people.player.contacts.push('nowkie')
    const catalogs = {
        vika: {
            hello: { text: 'Как у тебя дела?', replies: [{ text: 'Всё хорошо.' }] },
        },
    }
    Object.assign(config.nodes, compileDialogues(catalogs, 'player', Object.keys(config.people)))
    const game = createEngine(config)
    assert.ok(choose(game, 'vika', 'vika.hello'))
    advance(game)
    assert.equal(game.history('vika').at(-1).sender, 'vika')
    for (let i = 0; i < 35; i++) game.tick()
    const npcChat = Object.values(game.state.logs).find(
        (rows) => rows[0]?.sender === 'paplin' && rows[0]?.target === 'vika',
    )
    assert.deepEqual(
        npcChat.map(({ sender, target, text }) => [sender, target, text]),
        [
            ['paplin', 'vika', 'Как у тебя дела?'],
            ['vika', 'paplin', 'Всё хорошо.'],
        ],
    )
})

test('NPC сам использует адресованный игроку диалог с указанным отправителем', () => {
    const config = fixture()
    config.people.vika.contacts = ['player']
    Object.assign(
        config.nodes,
        compileDialogues(
            {
                player: {
                    ping: { from: 'vika', text: 'Привет!', replies: [{ text: 'Привет, Вика!' }] },
                },
            },
            'player',
            Object.keys(config.people),
        ),
    )
    const game = createEngine(config)
    for (let i = 0; i < 5; i++) game.tick()
    assert.equal(game.history('vika')[0].sender, 'vika')
    assert.ok(choose(game, 'vika', 'ping.0'))
})
