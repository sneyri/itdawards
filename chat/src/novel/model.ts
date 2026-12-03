export type Metric = 'respect' | 'trust' | 'affinity'
export type Relation = Record<Metric, number>
export type Trait = 'curiosity' | 'sociability' | 'patience'
export type Intent = 'news' | 'ask' | 'help' | 'introduce' | 'befriend' | 'dispute' | 'repair'
export interface Person {
    name: string
    avatar: string
    contacts: string[]
    traits: Record<Trait, number>
    relations: Record<string, Partial<Relation>>
    knowledge: string[]
    memories: { kind: string; peer: string }[]
    voice: 'casual' | 'formal' | 'warm'
}
export interface Fact {
    topic: string
    text: string
    version: number
    expiresAt?: number
    rumorVariant?: string
}
export interface Toy {
    name: string
    icon: string
    description: string
    owner: string
}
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
export interface Line {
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
export interface Book {
    title: string
    player: string
    opening: string
    finale: string
    people: Record<string, Person>
    nodes: Record<string, Line>
    facts: Record<string, Fact>
    toys: Record<string, Toy>
    social: Partial<Record<Intent, number>>
    socialWhen?: Partial<Record<Intent, Conditions>>
}
export interface Belief {
    fact: string
    source: string
    origin: string
    tick: number
}
export interface Actor {
    contacts: string[]
    relations: Record<string, Relation>
    beliefs: Record<string, Belief>
    memory: { kind: string; peer: string; tick: number }[]
    energy: number
    mood: number
    goal: string
    reason: string
    ready: number
}
export const bound = (n: number) => Math.max(0, Math.min(100, n))
export const acts: Intent[] = ['news', 'ask', 'help', 'introduce', 'befriend', 'dispute', 'repair']
export function person(name: string, avatar = '🙂'): Person {
    return {
        name,
        avatar,
        contacts: [],
        traits: { curiosity: 55, sociability: 55, patience: 60 },
        relations: {},
        knowledge: [],
        memories: [],
        voice: 'casual',
    }
}
export function line(from: string, to: string, text: string, extra: Partial<Line> = {}): Line {
    return { from, to, text, theme: 'casual', root: false, next: [], when: {}, effects: {}, ...extra }
}
