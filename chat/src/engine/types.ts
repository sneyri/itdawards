export interface Actions { giveContact?: string }

export interface Dialogue {
    speaker?: string
    text: string
    theme?: string
    respect?: number
    threshold?: number
    actions?: Actions
    replies?: readonly Dialogue[]
}

export type Dialogues = Readonly<Record<string, Dialogue>>

export interface CharacterConfig {
    name: string
    friendliness?: number
    isPlayer?: boolean
    contacts?: readonly string[]
    relations?: Readonly<Record<string, { respect: number }>>
    dialogues?: Dialogues
}

export interface WorldConfig {
    characters: Readonly<Record<string, CharacterConfig>>
    common?: Dialogues
    opening?: { sender: string; target: string; dialogue: string }
}

export interface Message extends Omit<Dialogue, 'replies'> {
    respect: number
    threshold: number
    actions: Actions
    replies: Message[]
    sent: string[]
}

export interface Contact { id: string; name: string }

export interface Processing { reader: string; sender: string; phase: 'reading' | 'typing'; messageId: number }

export interface EngineEvent {
    type: 'message' | 'ignore' | 'branch' | 'read' | 'typing' | 'processing' | 'action' |
        'choice' | 'selection' | 'warning' | 'error' | 'initialization' | 'parameter'
    time: number
    sender?: string
    target?: string
    messageId?: number
    text?: string
    contact?: Contact
    reason?: string
    [detail: string]: unknown
}

export type HistoryMessage = EngineEvent & { type: 'message'; sender: string; target: string; text: string; messageId: number }

export const defaultTiming = {
    enabled: true, readMin: 500, readMax: 2000,
    typingBase: 400, typingPerCharacter: 35, typingVariation: 250, typingMax: 6000
}

export interface EngineOptions {
    timing?: Partial<typeof defaultTiming>
    random?: () => number
    schedule?: (callback: () => void, delay: number) => void
}
