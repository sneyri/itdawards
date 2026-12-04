export interface Conditions {
    relationshipOf?: 'recipient'
    trust?: number
    respect?: number
    affinity?: number
    maxTrust?: number
    knows?: string
    remembers?: string
    missingToy?: string
}
export interface Effects {
    respect?: number
    trust?: number
    affinity?: number
    contact?: string
    toy?: string
    memory?: string
    fact?: string
}
export interface DialogueLine {
    from: string
    to: string
    text: string
    theme: string
    root: boolean
    next: string[]
    when: Conditions
    effects: Effects
    repeat?: boolean
    priority?: number
}
export function line(
    from: string,
    to: string,
    text: string,
    extra: Partial<DialogueLine> = {},
): DialogueLine {
    return { from, to, text, theme: 'casual', root: false, next: [], when: {}, effects: {}, ...extra }
}

// A folder entry describes an incoming message. Each nested reply swaps the two roles.
export interface DialogueText {
    id?: string
    text: string
    theme?: string
    when?: Conditions
    effects?: Effects
    repeat?: boolean
    priority?: number
    replies?: readonly (DialogueText | string)[]
}
export type DialogueCatalog = Record<string, DialogueText & { from?: string; root?: boolean }>
