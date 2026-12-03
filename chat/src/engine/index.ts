import { createMessage } from './messages.ts'
import { User } from './user.ts'
import type { Runtime } from './user.ts'
import { defaultTiming } from './types.ts'
import type { EngineEvent, EngineOptions, HistoryMessage, Message, WorldConfig } from './types.ts'

export type { Dialogue, Dialogues, CharacterConfig, WorldConfig, EngineOptions } from './types.ts'

export function createEngine(config: WorldConfig, options: EngineOptions = {}) {
    const users = new Map<string, User>()
    const events: EngineEvent[] = []
    const messages: HistoryMessage[] = []
    const listeners = new Set<() => void>()
    let messageId = 0
    let version = 0
    let started = false
    let notificationQueued = false

    const emit: Runtime['emit'] = event => {
        const record = structuredClone({ ...event, time: Date.now() }) as EngineEvent
        events.push(record)
        if (record.type === 'message') messages.push(record as HistoryMessage)
        version++
        if (notificationQueued) return
        notificationQueued = true
        queueMicrotask(() => {
            notificationQueued = false
            for (const listener of listeners) listener()
        })
    }
    const runtime: Runtime = {
        emit, getUser: id => users.get(id), nextMessageId: () => ++messageId,
        timing: { ...defaultTiming, ...options.timing },
        random: options.random ?? Math.random,
        schedule: options.schedule ?? ((callback, delay) => { setTimeout(callback, delay) })
    }

    for (const [id, character] of Object.entries(config.characters)) {
        const user = new User(id, character, runtime)
        const dialogues = { ...config.common, ...character.dialogues }
        for (const [key, dialogue] of Object.entries(dialogues)) {
            user.dialogues[key] = createMessage(dialogue)
        }
        users.set(id, user)
    }
    for (const user of users.values()) {
        for (const id of [...user.contacts, ...Object.keys(user.relations)]) {
            if (id === user.id || !users.has(id)) throw new Error(`${user.id}: неверный ID контакта или отношения «${id}»`)
        }
        for (const other of users.values()) {
            if (other !== user) user.relations[other.id] ??= { respect: user.friendliness }
        }
    }
    const players = [...users.values()].filter(user => user.isPlayer)
    if (players.length !== 1) throw new Error('Укажите ровно одного персонажа с isPlayer: true')
    const player = players[0]
    const opening = config.opening
    if (opening && (opening.sender === opening.target || !users.has(opening.sender) ||
        !users.get(opening.target)?.dialogues[opening.dialogue])) {
        throw new Error(`Неверное вступление: ${opening.sender} → ${opening.target}, реплика «${opening.dialogue}»`)
    }

    function start() {
        if (started) return
        started = true
        emit({ type: 'initialization', text: 'Персонажи инициализированы' })
        if (opening) sendDialogue(opening.sender, opening.target, opening.dialogue)
    }

    function sendDialogue(sender: string, target: string, dialogue?: string) {
        const from = users.get(sender), to = users.get(target)
        if (!from || !to || from === to) throw new Error(`Неверные участники: ${sender} → ${target}`)
        if (dialogue === undefined) from.sendMessage(to)
        else {
            const message = to.dialogues[dialogue]
            if (!message) throw new Error(`${target}: реплика «${dialogue}» отсутствует`)
            from.sendMessage(to, message)
        }
    }

    function contact(id: string) {
        const user = users.get(id)
        return user && { id, name: user.name }
    }

    function getChat(id: string) {
        const target = users.get(id)
        if (!target || target === player) return
        const conversation = player.peekConversation(target)
        const processing = conversation?.processing
        return {
            contact: { id, name: target.name }, theme: conversation?.theme,
            waiting: Boolean(processing), typing: processing?.phase === 'typing' && processing.reader === id,
            canIgnore: !processing && conversation?.pending?.user === player,
            choices: processing ? [] : (player.availableReplies[id] ?? []).flatMap((message, index) =>
                message.text === '%ignore%' ? [] : [{ index, text: message.text }]),
            messages: structuredClone(messages.filter(message =>
                (message.sender === id && message.target === player.id) ||
                (message.sender === player.id && message.target === id)))
        }
    }

    function prepareChoices(id: string) {
        const target = users.get(id)
        if (!target || target === player || player.availableReplies[id] !== undefined) return
        if (!player.peekConversation(target)?.processing && !player.peekConversation(target)?.pending) {
            player.getAvailableDialogue(target)
        }
    }

    function getDebugState() {
        const characters = [...users.values()].map(user => ({
            id: user.id, name: user.name, friendliness: user.friendliness, isPlayer: user.isPlayer,
            contacts: user.contacts, relations: user.relations
        }))
        const perPair = new Map<string,EngineEvent[]>()
        const key = (a:string,b:string)=>JSON.stringify([a,b].sort())
        for(const event of events){
            if(!event.sender||!event.target)continue
            const pair=key(event.sender,event.target)
            if(!perPair.has(pair))perPair.set(pair,[])
            perPair.get(pair)!.push(event)
        }
        const conversations = [...users.values()].flatMap((first, index, roster) => roster.slice(index + 1).map(second => {
            const state = first.peekConversation(second)
            const pair = perPair.get(key(first.id,second.id))??[]
            const used = (messages: Message[]): Message[] => messages.flatMap(message =>
                [...(message.sent.length ? [message] : []), ...used(message.replies)])
            return {
                first: first.id, second: second.id, theme: state?.theme, processing: state?.processing,
                pending: state?.pending && { user: state.pending.user.id, replies: state.pending.replies },
                lastMessage: pair.findLast(event => event.type === 'message'),
                lastBranch: pair.findLast(event => event.type === 'branch'),
                lastThemeChange: pair.findLast(event => event.type === 'message' && event.theme !== event.previousTheme),
                lastSelection: pair.findLast(event => event.type === 'selection'),
                initiatives: [first, second].map((sender, i) => {
                    const target = i === 0 ? second : first
                    const { pending: _, ...diagnostics } = sender.getDialogueDiagnostics(target)
                    return { sender: sender.id, ...diagnostics, used: used(Object.values(target.dialogues))
                        .filter(message => message.sent.includes(sender.id)) }
                })
            }
        }))
        return structuredClone({ characters, conversations, events })
    }

    return {
        playerId: player.id, start, sendDialogue, getChat,
        getContacts: () => [...new Set([...player.contacts, ...messages.flatMap(message =>
            message.target === player.id ? [message.sender] : message.sender === player.id ? [message.target] : [])])]
            .flatMap(id => { const item = contact(id); return item ? [item] : [] }),
        prepareChoices,
        chooseReply(id: string, index: number) {
            const target = users.get(id)
            if (target && target !== player && !player.peekConversation(target)?.processing) player.chooseReply(target, index)
        },
        ignore(id: string) { const target = users.get(id); if (target && target !== player) player.ignoreMessage(target) },
        getDebugState,
        getVersion: () => version,
        subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } }
    }
}

export type Engine = ReturnType<typeof createEngine>
export type Chat = NonNullable<ReturnType<Engine['getChat']>>
