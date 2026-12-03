import test from 'node:test'
import assert from 'node:assert/strict'
import { createEngine } from '../src/engine/index.ts'
import { content } from '../src/content/index.ts'

test('публичный API воспроизводит вступление, ответ и выход на инициативы', () => {
    const game = createEngine(content, { random: () => 0, timing: { enabled: false } })
    game.start()
    game.start()
    assert.equal(game.getChat('paplin').messages.length, 1)
    assert.equal(game.getChat('paplin').canIgnore, true)
    assert.equal(game.getChat('paplin').choices[0].text, 'Привет! Да, только осматриваюсь.')
    game.chooseReply('paplin', 0)
    game.prepareChoices('paplin')
    const chat = game.getChat('paplin')
    assert.equal(chat.messages.at(-1).text, 'Тогда добро пожаловать! Если что, спрашивай.')
    assert.equal(chat.canIgnore, false)
    assert.ok(chat.choices.length)
    assert.ok(game.getDebugState().events.some(event => event.type === 'read'))
    const untouched = createEngine(content).getDebugState()
    assert.equal(untouched.events.length, 0)
    assert.equal(untouched.conversations.some(pair => pair.initiatives.some(item => item.used.length)), false)
})

test('действие передаёт контакт через API, а игнорирование не попадает в переписку', () => {
    const game = createEngine({
        characters: {
            player: { name: 'Игрок', isPlayer: true, contacts: ['a'], dialogues: {
                offer: { text: 'Держи', actions: { giveContact: 'b' }, replies: [{ text: 'Спасибо' }] }
            } },
            a: { name: 'А', contacts: ['b'], dialogues: { next: { text: 'Продолжим?' } } },
            b: { name: 'Б' }
        }
    }, { timing: { enabled: false } })
    game.sendDialogue('a', 'player', 'offer')
    assert.deepEqual(game.getContacts().map(item => item.id), ['a', 'b'])
    assert.deepEqual(game.getChat('a').messages[0].contact, { id: 'b', name: 'Б' })
    game.ignore('a')
    game.prepareChoices('a')
    assert.equal(game.getChat('a').messages.length, 1)
    assert.deepEqual(game.getChat('a').choices, [{ index: 0, text: 'Продолжим?' }])
    assert.deepEqual(game.getDebugState().events.filter(event => event.type === 'ignore').map(event => event.sender), ['player'])
})

test('ошибка сценарной реплики указывает участников и ключ', () => {
    assert.throws(() => createEngine({ ...content, opening: { ...content.opening, dialogue: 'missing' } }),
        /paplin → player.*missing/)
})

test('персонажи передают свои контакты при выборе соответствующих ответов', () => {
    const game = createEngine(content, { random: () => 0, timing: { enabled: false } })
    game.sendDialogue('player', 'paplin', 'askStatus')
    assert.ok(game.getContacts().some(contact => contact.id === 'itdStatus'))
    assert.equal(game.getChat('paplin').messages.at(-1).contact?.id, 'itdStatus')
    game.sendDialogue('player', 'itdStatus', 'askNowkie')
    assert.ok(game.getContacts().some(contact => contact.id === 'nowkie'))
    assert.equal(game.getChat('itdStatus').messages.at(-1).contact?.id, 'nowkie')
    assert.equal(game.getDebugState().events.filter(event => event.type === 'action' && event.success).length, 2)
})

test('игрок проходит через контакты и общается с каждым персонажем без повторных инициатив', () => {
    for (const random of [() => 0, () => 0.999]) {
        const game = createEngine(content, { random, timing: { enabled: false } })
        game.start()
        game.chooseReply('paplin', 0)
        for (const [id, goal] of [['paplin', 'itdStatus'], ['itdStatus', 'nowkie'], ['nowkie', null]]) {
            const initiatives = new Set()
            for (let step = 0; step < 60; step++) {
                if (goal && game.getContacts().some(contact => contact.id === goal)) break
                game.prepareChoices(id)
                const chat = game.getChat(id)
                if (!chat.choices.length) break
                if (!chat.canIgnore) {
                    for (const choice of chat.choices) assert.ok(!initiatives.has(choice.text), choice.text)
                }
                const contactChoice = chat.choices.find(choice => choice.text.includes('дать контакт'))
                const choice = contactChoice ?? chat.choices[0]
                if (!chat.canIgnore) initiatives.add(choice.text)
                game.chooseReply(id, choice.index)
            }
            if (goal) assert.ok(game.getContacts().some(contact => contact.id === goal), goal)
            else assert.ok(game.getChat(id).messages.some(message => message.sender === id))
        }
        assert.equal(game.getDebugState().events.filter(event => event.type === 'error').length, 0)
    }
})
