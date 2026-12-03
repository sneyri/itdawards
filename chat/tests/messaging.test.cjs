const test = require('node:test')
const vm = require('node:vm')
const { User } = require('../src/engine/user.ts')
const { createMessage } = require('../src/engine/messages.ts')
const { defaultTiming } = require('../src/engine/types.ts')

function engine() {
    let now = 0
    const timers = []
    const random = Object.create(Math)
    random.random = () => 0
    const messageTiming = { ...defaultTiming }
    const users = new Map()
    const observers = []
    let nextId = 0
    const runtime = {
        getUser: id => users.get(id), nextMessageId: () => ++nextId,
        timing: messageTiming, random: () => random.random(),
        emit(event) { for (const observer of observers) observer(structuredClone(event)) }, schedule(fn, delay) { timers.push({ fn, at: now + delay }) }
    }
    const context = vm.createContext({ Math: random, messageTiming, createMessage,
        newUser(id, isPlayer) {
            const user = new User(id, { name: id, isPlayer }, runtime)
            users.set(id, user)
            return user
        },
        engineDebug: { subscribe(listener) { observers.push(listener) } }
    })
    vm.runInContext(`
        messageTiming.readMin = messageTiming.readMax = 500
        messageTiming.typingBase = 100
        messageTiming.typingPerCharacter = 10
        messageTiming.typingVariation = 0
        const events = []
        engineDebug.subscribe(event => events.push(event))
        function character(id, isPlayer = false) {
            const user = newUser(id, isPlayer)
            for (const other of ['a', 'b', 'c', 'd']) if (other !== id) user.relations[other] = { respect: 50 }
            return user
        }
        function check(condition, message) { if (!condition) throw Error(message) }
    `, context)
    return {
        run(code) { return vm.runInContext(code, context) },
        advance(duration) {
            const end = now + duration
            while (true) {
                timers.sort((a, b) => a.at - b.at)
                if (!timers.length || timers[0].at > end) break
                const timer = timers.shift()
                now = timer.at
                timer.fn()
            }
            now = end
        }
    }
}

test('прочтение и набор происходят последовательно, пары не блокируют друг друга', () => {
    const e = engine()
    e.run(`
        const a = character('a', true), b = character('b'), c = character('c', true), d = character('d')
        a.sendMessage(b, createMessage({ text: 'первое', replies: [{ text: 'ответ' }] }))
        c.sendMessage(d, createMessage({ text: 'другое', replies: [{ text: 'длинный ответ' }] }))
        a.sendMessage(b, createMessage({ text: 'повтор' }))
        check(events.filter(e => e.type === 'message').length === 2, 'повтор не заблокирован')
        check(!events.some(e => e.type === 'read' || e.type === 'typing'), 'раннее прочтение')
    `)
    e.advance(500)
    e.run(`check(events.filter(e => e.type === 'read').length === 2, 'не прочитаны оба сообщения')
        check(events.filter(e => e.type === 'typing' && e.active).length === 2, 'нет индикатора')`)
    e.advance(150)
    e.run(`check(events.some(e => e.type === 'message' && e.text === 'ответ'), 'короткий ответ отсутствует')
        check(!events.some(e => e.type === 'message' && e.text === 'длинный ответ'), 'длинный ответ слишком быстрый')`)
    e.advance(80)
    e.run(`check(events.some(e => e.type === 'message' && e.text === 'длинный ответ'), 'длинный ответ отсутствует')`)
})

test('игнорирование NPC и игрока не создаёт сообщений, сохраняет тему и эффекты', () => {
    const e = engine()
    e.run(`
        const a = character('a', true), b = character('b')
        a.sendMessage(b, createMessage({ text: 'вопрос', theme: 'topic', replies: [{ text: '%ignore%', respect: -5 }] }))
    `)
    e.advance(500)
    e.run(`
        check(!events.some(e => e.type === 'typing'), 'игнорирование показывает печать')
        check(events.filter(e => e.type === 'message').length === 1, 'игнорирование записано как сообщение')
        check(events.some(e => e.type === 'ignore'), 'нет события игнорирования')
        check(a.relations.b.respect === 45, 'эффект игнорирования потерян')
        check(a.getConversation(b).theme === 'topic', 'тема изменена')
        b.sendMessage(a, createMessage({ text: 'входящее', theme: 'topic', replies: [{ text: 'ответить' }] }))
        a.ignoreMessage(b)
        check(events.filter(e => e.type === 'message').length === 2, 'игнор игрока попал в историю')
        check(events.filter(e => e.type === 'ignore').length === 2, 'нет события игнорирования игроком')
        check(a.getConversation(b).pending === null, 'ветка не завершена')
        check(a.getConversation(b).theme === 'topic', 'тема не сохранена')
    `)
})

test('действия выполняются только при отправке, проверяют права и не дублируют контакт', () => {
    const e = engine()
    e.run(`
        messageTiming.enabled = false
        const a = character('a', true), b = character('b', true), c = character('c'), d = character('d')
        a.contacts.push('c')
        const transfer = createMessage({ text: 'контакт', actions: { giveContact: 'c' } })
        b.dialogues = { transfer }
        a.getAvailableDialogue(b)
        check(!b.contacts.includes('c'), 'действие выполнено при подборе')
        a.chooseReply(b, 0)
        check(b.contacts.includes('c'), 'контакт не передан')
        check(events.some(e => e.type === 'message' && e.contact?.id === 'c'), 'карточка не передана интерфейсу')
        b.ignoreMessage(a)
        a.sendMessage(b, createMessage({ text: 'снова', actions: { giveContact: 'c' } }))
        check(b.contacts.filter(id => id === 'c').length === 1, 'контакт продублирован')
        b.ignoreMessage(a)
        a.sendMessage(b, createMessage({ text: 'нет', actions: { giveContact: 'd' } }))
        check(!b.contacts.includes('d'), 'передан отсутствующий у отправителя контакт')
        b.ignoreMessage(a)
        a.contacts.push('b')
        a.sendMessage(b, createMessage({ text: 'сам', actions: { giveContact: 'b' } }))
        check(!b.contacts.includes('b'), 'добавлен собственный контакт')
        b.ignoreMessage(a)
        a.sendMessage(b, createMessage({ text: 'ошибка', actions: { giveContact: 'missing' } }))
        check(events.filter(e => e.type === 'action' && !e.success).length === 4, 'пропущена ошибка действия')
    `)
})

test('NPC передаёт контакт игроку и действие изолировано у каждого сообщения', () => {
    const e = engine()
    e.run(`
        messageTiming.enabled = false
        const a = character('a'), b = character('b', true), c = character('c')
        a.contacts.push('c')
        const first = createMessage({ text: 'держи', actions: { giveContact: 'c' } })
        const second = createMessage({ text: 'без действия' })
        first.actions.extra = true
        check(!second.actions.extra, 'объекты действий общие')
        a.sendMessage(b, first)
        check(b.contacts.includes('c'), 'NPC не передал контакт')
        check(events.some(e => e.type === 'action' && e.sender === 'a' && e.success), 'нет события действия NPC')
    `)
})
