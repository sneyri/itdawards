import { createMessage, defaultTheme } from './messages.ts'
import type { Actions, CharacterConfig, Contact, EngineEvent, Message, Processing } from './types.ts'
import { defaultTiming } from './types.ts'

interface Conversation {
    theme?: string
    pending: { user: User; replies: Message[] } | null
    processing: Processing | null
}

export interface Runtime {
    emit(event: Omit<EngineEvent, 'time'> & { type: EngineEvent['type'] }): void
    getUser(id: string): User | undefined
    nextMessageId(): number
    timing: typeof defaultTiming
    random(): number
    schedule(callback: () => void, delay: number): void
}

export class User {
    #conversations = new WeakMap<User, Conversation>()
    name: string
    friendliness: number
    isPlayer: boolean
    contacts: string[]
    relations: Record<string, { respect: number }>
    dialogues: Record<string, Message> = {}
    availableReplies: Partial<Record<string, Message[]>> = {}

    readonly id: string
    private runtime: Runtime

    constructor(id: string, config: CharacterConfig, runtime: Runtime) {
        this.id = id
        this.runtime = runtime
        this.name = config.name
        this.friendliness = config.friendliness ?? 50
        this.isPlayer = config.isPlayer ?? false
        this.contacts = [...(config.contacts ?? [])]
        this.relations = structuredClone(config.relations ?? {})
    }
    getConversation(target: User) {
        let conversation = this.#conversations.get(target)
        if (!conversation) {
            conversation = { theme: undefined, pending: null, processing: null }
            this.#conversations.set(target, conversation)
            target.#conversations.set(this, conversation)
        }
        return conversation
    }

    peekConversation(target: User) {
        return this.#conversations.get(target)
    }

    getDialogueDiagnostics(target: User) {
        const conversation = this.peekConversation(target)
        const considered = Object.values(target.dialogues).map(message => {
            const reasons = []
            if(message.speaker && message.speaker!==this.id)reasons.push('Другой автор')
            if((this.relations[target.id]?.respect??0)<message.threshold)reasons.push('Недостаточно уважения')
            if(this.contactProblem(target,message.actions))reasons.push('Нельзя передать контакт')
            if (message.sent.includes(this.id)) reasons.push('Уже отправлено этим персонажем')
            if (conversation?.pending) reasons.push('Ожидается вложенный ответ')
            if (conversation?.processing) reasons.push('Собеседник обрабатывает сообщение')
            return { message, reasons }
        })
        const available = considered.filter(item => item.reasons.length === 0).map(item => item.message)
        return { theme: conversation?.theme, pending: conversation?.pending, considered, available }
    }

    changeRespect(user: string, value = 0) {
        const relation = this.relations[user]

        relation.respect = Math.min(100, Math.max(0, relation.respect + value))
    }

    sendMessage(target: User, message = this.getAvailableDialogue(target)): void {
        if (!message) return

        const conversation = this.getConversation(target)
        if (conversation.processing) {
            this.runtime.emit({ type: 'warning', sender: this.id, target: target.id,
                text: 'Сообщение отклонено: собеседник ещё отвечает' })
            return
        }
        if(message.speaker && message.speaker!==this.id || message.sent.includes(this.id) || (this.relations[target.id]?.respect??0)<message.threshold)return
        const problem=this.contactProblem(target,message.actions)
        if(problem){
            if(conversation.pending?.user===this && conversation.pending.replies.includes(message))conversation.pending=null
            this.runtime.emit({type:'action',sender:this.id,target:target.id,action:'giveContact',success:false,reason:problem})
            return
        }
        const pending = conversation.pending
        if (pending) {
            const playerIgnore = this.isPlayer && message.text === '%ignore%'
            if (pending.user !== this || (!pending.replies.includes(message) && !playerIgnore)) {
                this.runtime.emit({ type: 'warning', sender: this.id, target: target.id,
                    text: 'Сообщение отклонено: ожидается другой вложенный ответ' })
                return
            }
            conversation.pending = null
        }

        const previousTheme = conversation.theme
        if (message.text !== '%ignore%' && (!pending || message.theme !== undefined)) {
            conversation.theme = message.theme ?? defaultTheme
        }

        delete this.availableReplies[target.id]
        message.sent.push(this.id)

        const previousRespect = target.relations[this.id].respect
        target.changeRespect(this.id, message.respect)
        const respectAfter = target.relations[this.id].respect
        if (previousRespect !== respectAfter) this.runtime.emit({
            type: 'parameter', sender: target.id, target: this.id, text: 'respect',
            before: previousRespect, after: respectAfter
        })
        const contact = this.executeActions(target, message.actions)
        const messageId = this.runtime.nextMessageId()
        this.runtime.emit({
            type: message.text === '%ignore%' ? 'ignore' : 'message',
            messageId,
            sender: this.id,
            target: target.id,
            text: message.text,
            contact,
            theme: conversation.theme,
            previousTheme,
            isReply: Boolean(pending),
            respectBefore: previousRespect,
            respectAfter,
            themeReason: previousTheme === conversation.theme ? 'Тема сохранена' :
                pending ? 'Тема указана во вложенном ответе' : 'Тема отправленной инициативы'
        })
        if (message.text === '%ignore%') {
            this.runtime.emit({ type: 'branch', sender: this.id, target: target.id,
                reason: 'Вложенная ветка завершена игнорированием' })
            return
        }
        if (target.isPlayer) {
            target.receiveMessage(this, message)
            return
        }

        conversation.processing = { reader: target.id, sender: this.id, phase: 'reading', messageId }
        this.runtime.emit({ type: 'processing', sender: target.id, target: this.id, active: true, phase: 'reading' })
        const delay = this.runtime.timing.enabled
            ? this.runtime.timing.readMin + this.runtime.random() * (this.runtime.timing.readMax - this.runtime.timing.readMin)
            : 0
        this.#wait(conversation, delay, () => {
            this.runtime.emit({ type: 'read', sender: target.id, target: this.id, messageId })
            target.receiveMessage(this, message)
        })
    }

    #wait(conversation: Conversation, delay: number, action: () => void) {
        const run = () => {
            try {
                action()
            } catch (error) {
                const processing = conversation.processing
                conversation.processing = null
                this.runtime.emit({ type: 'error', sender: processing?.reader, target: processing?.sender,
                    text: String(error) })
                this.runtime.emit({ type: 'processing', sender: processing?.reader, target: processing?.sender, active: false })
            }
        }
        if (!this.runtime.timing.enabled) run()
        else this.runtime.schedule(run, Math.max(0, delay))
    }

    getAvailableReplies(message: Message, respect = 100) {
        const replies = message.replies ?? []
        const result: Message[] = []

        for (const reply of replies) {
            if (respect >= reply.threshold) {
                result.push(reply)
            }
        }

        return result
    }

    getAvailableDialogue(target: User): Message | undefined {
        const conversation = this.getConversation(target)
        const diagnostics = this.getDialogueDiagnostics(target)
        if (conversation.processing) return
        if (conversation.pending) {
            this.runtime.emit({ type: 'selection', sender: this.id, target: target.id,
                theme: conversation.theme, considered: diagnostics.considered,
                available: [], chosen: [], reason: 'Приоритет вложенного ответа' })
            return
        }

        const available = diagnostics.available
        if (available.length === 0) {
            if (this.isPlayer) this.availableReplies[target.id] = []
            this.runtime.emit({ type: 'selection', sender: this.id, target: target.id,
                theme: conversation.theme, considered: diagnostics.considered,
                available: [], chosen: [], reason: 'Доступных инициатив нет' })
            return
        }

        const current = available.filter(dialogue => dialogue.theme === conversation.theme)
        const other = available.filter(dialogue => dialogue.theme !== conversation.theme)
        const result: Message[] = []
        const take = (pool: Message[], count: number) => {
            while (result.length < 3 && count > 0 && pool.length > 0) {
                const index = Math.floor(this.runtime.random() * pool.length)
                result.push(pool.splice(index, 1)[0])
                count--
            }
        }
        const currentPool = [...current]
        const otherPool = [...other]
        take(currentPool, other.length ? 2 : 3)
        take(otherPool, 3 - result.length)
        take(currentPool, 3 - result.length)

        const reason = !conversation.theme ? 'Начало разговора' :
            !current.length ? 'Текущая тема исчерпана, доступны другие темы' :
            !other.length ? 'Доступны только сообщения текущей темы' :
            'Текущая тема приоритетна, добавлен вариант другой темы'

        if (this.isPlayer) {
            this.availableReplies[target.id] = result
            this.runtime.emit({ type: 'selection', sender: this.id, target: target.id,
                theme: conversation.theme, considered: diagnostics.considered,
                available, chosen: result, reason })
            return
        } else {
            const selected = result[Math.floor(this.runtime.random() * result.length)]
            this.runtime.emit({ type: 'selection', sender: this.id, target: target.id,
                theme: conversation.theme, considered: diagnostics.considered,
                available, chosen: [selected], candidates: result, reason })
            return selected
        }
    }

    selectReply(replies: Message[]): Message | undefined {
        if (replies.length === 0) return

        const index = Math.floor(this.runtime.random() * replies.length)

        return replies[index]
    }

    chooseReply(target: User, index: number) {
        const replies = this.availableReplies[target.id]
        const reply = replies?.[index]

        if (!reply) return

        this.runtime.emit({ type: 'choice', sender: this.id, target: target.id, text: reply.text,
            reason: this.getConversation(target).pending ? 'Выбран вложенный ответ' : 'Выбрана инициатива' })
        delete this.availableReplies[target.id]

        this.sendMessage(target, reply)
    }

    ignoreMessage(target: User) {
        const conversation = this.peekConversation(target)
        if (!this.isPlayer || conversation?.processing || conversation?.pending?.user !== this) return

        const ignore = conversation.pending.replies.find(reply => reply.text === '%ignore%')
            ?? createMessage({ text: '%ignore%' }, true)
        delete this.availableReplies[target.id]
        this.sendMessage(target, ignore)
    }

    receiveMessage(sender: User, message: Message) {
        const respect = this.relations[sender.id].respect
        const conversation = this.getConversation(sender)

        {
            const replies = this.getAvailableReplies(message, respect).filter(r=>(!r.speaker||r.speaker===this.id)&&!this.contactProblem(sender,r.actions))
            const reply = this.selectReply(replies)
            const hasReplies = this.isPlayer ? replies.some(item => item.text !== '%ignore%') : replies.length > 0
            conversation.pending = hasReplies ? { user: this, replies } : null
            this.runtime.emit({ type: 'branch', sender: this.id, target: sender.id, text: message.text,
                considered: (message.replies ?? []).map(item => ({
                    message: item,
                    reasons: respect >= item.threshold ? [] : [`Уважение ниже порога ${item.threshold}`]
                })),
                available: replies, chosen: this.isPlayer ? [] : reply ? [reply] : [],
                reason: hasReplies ? (this.isPlayer ? 'Ожидается выбор игрока' : 'NPC выбрал вложенный ответ') :
                    message.replies?.length ? 'Нет ответов, доступных по уважению' : 'Вложенная ветка завершена' })

            if (this.isPlayer) {
                if (hasReplies) this.availableReplies[sender.id] = replies
                else delete this.availableReplies[sender.id]

                return
            }

            if (!reply) {
                conversation.processing = null
                this.runtime.emit({ type: 'processing', sender: this.id, target: sender.id, active: false })
                return
            }

            if (reply.text === '%ignore%') {
                conversation.processing = null
                this.runtime.emit({ type: 'processing', sender: this.id, target: sender.id, active: false })
                this.sendMessage(sender, reply)
                return
            }

            if (conversation.processing) conversation.processing.phase = 'typing'
            this.runtime.emit({ type: 'typing', sender: this.id, target: sender.id, active: true })
            const duration = this.runtime.timing.enabled
                ? Math.min(this.runtime.timing.typingMax, this.runtime.timing.typingBase +
                    reply.text.length * this.runtime.timing.typingPerCharacter + this.runtime.random() * this.runtime.timing.typingVariation)
                : 0
            this.#wait(conversation, duration, () => {
                this.runtime.emit({ type: 'typing', sender: this.id, target: sender.id, active: false })
                conversation.processing = null
                this.runtime.emit({ type: 'processing', sender: this.id, target: sender.id, active: false })
                this.sendMessage(sender, reply)
            })
        }
    }
    private contactProblem(target: User, actions: Actions) {
        const id=actions.giveContact
        if(id===undefined)return
        if(!this.runtime.getUser(id))return 'Персонаж не найден'
        if(!this.contacts.includes(id))return 'У отправителя нет контакта'
        if(id===target.id)return 'Нельзя передать собственный контакт'
        if(target.contacts.includes(id))return 'Контакт уже есть у получателя'
    }

    private executeActions(target: User, actions: Actions): Contact | undefined {
        const contactId = actions.giveContact
        if (contactId === undefined) return
        const contact=this.runtime.getUser(contactId)
        const reason=this.contactProblem(target,actions)
        if (!reason) {
            const before = [...target.contacts]
            target.contacts.push(contactId)
            this.runtime.emit({ type: 'parameter', sender: target.id, text: 'contacts', before, after: target.contacts })
        }
        this.runtime.emit({
            type: 'action',
            sender: this.id,
            target: target.id,
            action: 'giveContact',
            contactId,
            success: !reason,
            reason: reason ?? 'Контакт передан'
        })
        if (!reason && contact) return { id: contact.id, name: contact.name }
    }
}
