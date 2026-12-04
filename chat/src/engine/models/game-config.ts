import type { CharacterProfile } from './character.ts'
import type { Conditions, DialogueLine } from './dialogue.ts'
import type { PhraseOverrides } from './phrases.ts'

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
export type Intent = 'news' | 'ask' | 'help' | 'introduce' | 'befriend' | 'dispute' | 'repair'
export interface GameConfig {
    title: string
    player: string
    opening: string
    finale: string
    people: Record<string, CharacterProfile>
    nodes: Record<string, DialogueLine>
    facts: Record<string, Fact>
    toys: Record<string, Toy>
    social: Partial<Record<Intent, number>>
    phrases?: PhraseOverrides
    socialWhen?: Partial<Record<Intent, Conditions>>
}
export const acts: Intent[] = ['news', 'ask', 'help', 'introduce', 'befriend', 'dispute', 'repair']
