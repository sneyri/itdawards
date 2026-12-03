const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const { User } = require('../src/engine/user.ts')
const { createMessage } = require('../src/engine/messages.ts')
const { defaultTiming } = require('../src/engine/types.ts')

function engine() {
    const random = Object.create(Math)
    random.random = () => 0
    const messageTiming = { ...defaultTiming }
    const users = new Map()
    const observers = []
    let nextId = 0
    const runtime = {
        getUser: id => users.get(id), nextMessageId: () => ++nextId,
        timing: messageTiming, random: () => random.random(),
        emit(event) { for (const observer of observers) observer(structuredClone(event)) } , schedule: setTimeout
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
        messageTiming.enabled = false
        function character(id, isPlayer = false) {
            const user = newUser(id, isPlayer)
            for (const other of ['a', 'b', 'c']) {
                if (other !== id) user.relations[other] = { respect: 50 }
            }
            return user
        }
    `, context)
    return context
}

test('вложенный ответ наследует тему, а явная тема переключает её у обоих участников', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b', true)
        const opening = createMessage({ text: 'начало', theme: 'greeting', replies: [
            { text: 'без темы', replies: [{ text: 'смена', theme: 'contacts' }] }
        ] })
        a.sendMessage(b, opening)
        if (a.getConversation(b).theme !== 'greeting') throw Error('не задана тема')
        if (a.getConversation(b) !== b.getConversation(a)) throw Error('состояние не общее')
        if (opening.replies[0].theme !== undefined) throw Error('ответу задана тема по умолчанию')
        b.chooseReply(a, 0)
        if (a.getConversation(b).theme !== 'contacts') throw Error('явная тема не применена')
    `, context)
})

test('ответы имеют приоритет, неподходящий участник не перебивает ветку', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b', true)
        a.dialogues = { topic: createMessage({ text: 'инициатива', theme: 'greeting' }) }
        const opening = createMessage({ text: 'начало', theme: 'greeting', replies: [{ text: 'ответ' }] })
        a.sendMessage(b, opening)
        b.getAvailableDialogue(a)
        if (b.availableReplies.a[0].text !== 'ответ') throw Error('ответ заменён инициативой')
        a.sendMessage(b, createMessage({ text: 'перебивание', theme: 'other' }))
        if (a.getConversation(b).theme !== 'greeting') throw Error('собеседник перебил ответ')
        b.chooseReply(a, 0)
        if (a.getConversation(b).theme !== 'greeting') throw Error('ответ потерял тему')
    `, context)
})

test('после ответа сначала выбирается текущая тема, затем другая, при исчерпании вариантов список пуст', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b', true)
        a.dialogues = {
            same: createMessage({ text: 'продолжение', theme: 'greeting' }),
            other: createMessage({ text: 'новая тема', theme: 'contacts' })
        }
        a.sendMessage(b, createMessage({ text: 'начало', theme: 'greeting', replies: [{ text: 'ответ' }] }))
        b.chooseReply(a, 0)
        b.getAvailableDialogue(a)
        if (b.availableReplies.a[0].text !== 'продолжение') throw Error('текущая тема пропущена')
        if (a.getConversation(b).theme !== 'greeting') throw Error('тема изменилась до отправки')
        b.chooseReply(a, 0)
        b.getAvailableDialogue(a)
        if (b.availableReplies.a[0].text !== 'новая тема') throw Error('новая тема недоступна')
        b.chooseReply(a, 0)
        if (a.getConversation(b).theme !== 'contacts') throw Error('новая тема не установлена')
        b.getAvailableDialogue(a)
        if (b.availableReplies.a.length !== 0) throw Error('исчерпанные реплики остаются')
    `, context)
})

test('темы и список использованных сообщений не смешиваются между парами', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b')
        const c = character('c')
        const first = createMessage({ text: 'первая', theme: 'greeting' })
        const second = createMessage({ text: 'вторая', theme: 'contacts' })
        if (first.sent === second.sent) throw Error('общий массив sent')
        a.sendMessage(b, first)
        a.sendMessage(c, second)
        if (a.getConversation(b).theme !== 'greeting' || b.getConversation(a).theme !== 'greeting') throw Error('ошибка пары a-b')
        if (a.getConversation(c).theme !== 'contacts' || c.getConversation(a).theme !== 'contacts') throw Error('ошибка пары a-c')
        if (first.sent.includes('c') || second.sent.includes('b')) throw Error('записи sent смешались')
        if (b.availableReplies === c.availableReplies) throw Error('варианты разных пользователей смешались')
    `, context)
})

test('игрок получает до трёх реплик, NPC не отправляют инициативы бесконечно', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b', true)
        a.dialogues = {}
        for (let i = 0; i < 5; i++) a.dialogues[i] = createMessage({ text: 'тема ' + i, theme: 'casual' })
        b.getAvailableDialogue(a)
        if (b.availableReplies.a.length !== 3) throw Error('должно быть три варианта')
        const npc = character('c')
        npc.dialogues = { start: createMessage({ text: 'инициатива', theme: 'casual' }) }
        a.sendMessage(npc)
        if (npc.dialogues.start.sent.length !== 1) throw Error('неожиданное продолжение')
    `, context)
})

test('игрок получает две реплики текущей темы и одну другой, включая неполные наборы', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b', true)
        a.dialogues = {
            a: createMessage({ text: 'первая текущая', theme: 'casual' }),
            b: createMessage({ text: 'вторая текущая', theme: 'casual' }),
            c: createMessage({ text: 'третья текущая', theme: 'casual' }),
            d: createMessage({ text: 'другая тема', theme: 'contacts' }),
            used: { ...createMessage({ text: 'уже использовано', theme: 'contacts' }), sent: ['b'] }
        }
        b.getConversation(a).theme = 'casual'
        b.getAvailableDialogue(a)
        const choices = b.availableReplies.a
        if (choices.length !== 3) throw Error('ожидались три варианта')
        if (choices.filter(item => item.theme === 'casual').length !== 2) throw Error('ожидались две текущие')
        if (choices.filter(item => item.theme === 'contacts').length !== 1) throw Error('ожидалась одна другая')
        if (choices.some(item => item.text === 'уже использовано')) throw Error('показана использованная реплика')
        b.chooseReply(a, 2)
        if (a.getConversation(b).theme !== 'contacts') throw Error('тема не изменилась после выбора')

        const c = character('c', true)
        c.getConversation(a).theme = 'contacts'
        c.getAvailableDialogue(a)
        const next = c.availableReplies.a
        if (next.length !== 3 || next.filter(item => item.theme === 'contacts').length !== 2) {
            throw Error('свободные места не заполнены доступными темами')
        }
    `, context)
})

test('NPC может выбрать текущую или другую тему из общего набора', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b')
        b.dialogues = {
            one: createMessage({ text: 'первая', theme: 'casual' }),
            two: createMessage({ text: 'вторая', theme: 'casual' }),
            other: createMessage({ text: 'контакт', theme: 'contacts' })
        }
        a.getConversation(b).theme = 'casual'
        Math.random = () => 0
        if (a.getAvailableDialogue(b).theme !== 'casual') throw Error('не выбрана текущая тема')
        Math.random = () => 0.99
        if (a.getAvailableDialogue(b).theme !== 'contacts') throw Error('не выбрана другая тема')
    `, context)
})

test('события отладки отражают реальные выборы и не меняют случайный поток', () => {
    function simulate(withObserver) {
        const context = engine()
        context.withObserver = withObserver
        return vm.runInContext(`
            const observed = []
            if (withObserver) engineDebug.subscribe(event => observed.push(event))
            let seed = 17
            Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32)
            const a = character('a')
            const b = character('b', true)
            a.dialogues = {
                first: createMessage({ text: 'раз', theme: 'casual' }),
                second: createMessage({ text: 'два', theme: 'casual' }),
                third: createMessage({ text: 'три', theme: 'contacts' }),
                used: { ...createMessage({ text: 'использовано', theme: 'contacts' }), sent: ['b'] }
            }
            b.getConversation(a).theme = 'casual'
            b.getAvailableDialogue(a)
            const choices = b.availableReplies.a.map(item => item.text)
            if (withObserver) {
                const selection = observed.find(event => event.type === 'selection')
                if (!selection || selection.chosen.map(item => item.text).join('|') !== choices.join('|')) throw Error('журнал выбора неверен')
                if (!selection.considered.find(item => item.message.text === 'использовано').reasons.length) throw Error('нет причины исключения')
            }
            b.chooseReply(a, 2)
            if (withObserver) {
                const message = observed.find(event => event.type === 'message')
                const branch = observed.find(event => event.type === 'branch')
                if (!message || message.theme !== 'contacts' || message.previousTheme !== 'casual') throw Error('смена темы не записана')
                if (!branch || branch.reason !== 'Вложенная ветка завершена') throw Error('конец ветки не записан')
            }
            JSON.stringify({ choices, theme: b.getConversation(a).theme, seed })
        `, context)
    }
    assert.equal(simulate(true), simulate(false))
})

test('недостающие варианты заполняются, а при отсутствии других тем доступны три текущие', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b', true)
        const c = character('c', true)
        a.dialogues = {
            current: createMessage({ text: 'текущая', theme: 'casual' }),
            other1: createMessage({ text: 'другая 1', theme: 'contacts' }),
            other2: createMessage({ text: 'другая 2', theme: 'contacts' }),
            other3: createMessage({ text: 'другая 3', theme: 'greeting' })
        }
        b.getConversation(a).theme = 'casual'
        b.getAvailableDialogue(a)
        if (b.availableReplies.a.length !== 3 ||
            b.availableReplies.a.filter(item => item.theme === 'casual').length !== 1) {
            throw Error('не заполнены места другими темами')
        }

        a.dialogues = {
            one: createMessage({ text: 'один', theme: 'casual' }),
            two: createMessage({ text: 'два', theme: 'casual' }),
            three: createMessage({ text: 'три', theme: 'casual' })
        }
        c.getConversation(a).theme = 'casual'
        c.getAvailableDialogue(a)
        if (c.availableReplies.a.length !== 3 || c.availableReplies.a.some(item => item.theme !== 'casual')) {
            throw Error('текущая тема не заполнила все места')
        }
    `, context)
})

test('игрок может игнорировать вложенную ветку, сохраняя тему и эффекты настроенной реплики', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b', true)
        a.dialogues = { next: createMessage({ text: 'новая инициатива', theme: 'greeting' }) }
        const events = []
        engineDebug.subscribe(event => events.push(event))
        a.sendMessage(b, createMessage({ text: 'вопрос', theme: 'greeting', replies: [
            { text: 'ответ', threshold: 0 },
            { text: '%ignore%', threshold: 0, respect: -7, theme: 'conflict', replies: [{ text: 'не отправлять' }] }
        ] }))
        b.ignoreMessage(a)
        if (a.getConversation(b).theme !== 'greeting') throw Error('игнорирование изменило тему')
        if (a.relations.b.respect !== 43) throw Error('эффект настроенного игнорирования потерян')
        if (a.getConversation(b).pending) throw Error('ветка не завершена')
        if (events.filter(event => event.type === 'ignore').length !== 1) throw Error('игнорирование не записано')
        if (events.some(event => event.type === 'message' && event.text === '%ignore%')) throw Error('игнорирование стало сообщением')
        if (events.some(event => event.text === 'не отправлять')) throw Error('ветка продолжилась')
        b.getAvailableDialogue(a)
        if (b.availableReplies.a[0]?.text !== 'новая инициатива') throw Error('после игнорирования нет инициатив')
    `, context)
})

test('сообщение без доступных ответов завершает ветку и открывает инициативы', () => {
    const context = engine()
    vm.runInContext(`
        const a = character('a')
        const b = character('b', true)
        a.dialogues = {
            one: createMessage({ text: 'один', theme: 'casual' }),
            two: createMessage({ text: 'два', theme: 'casual' }),
            other: createMessage({ text: 'другая тема', theme: 'other' })
        }
        a.sendMessage(b, createMessage({ text: 'сообщение без ответов', theme: 'casual' }))
        if (b.getConversation(a).pending) throw Error('пустая ветка не завершена')
        b.getAvailableDialogue(a)
        if (b.availableReplies.a.length !== 3 || b.availableReplies.a.filter(item => item.theme === 'casual').length !== 2)
            throw Error('не сформированы инициативы по текущей и другой теме')
        if (b.getConversation(a).theme !== 'casual') throw Error('тема потеряна')
        a.sendMessage(b, createMessage({ text: 'ответы недоступны', theme: 'casual', replies: [
            { text: 'скрыто', threshold: 101 }, { text: '%ignore%' }
        ] }))
        if (b.getConversation(a).pending) throw Error('ветка только с игнорированием не завершена')
        b.getAvailableDialogue(a)
        if (b.availableReplies.a.length !== 3) throw Error('инициативы после закрытия ветки недоступны')
    `, context)
})
