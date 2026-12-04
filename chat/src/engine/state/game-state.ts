import { isSharedNpcLine } from '../dialogues/compile.ts'
import type { CharacterState } from '../models/character.ts'
import type { DialogueLine } from '../models/dialogue.ts'
import type { GameConfig } from '../models/game-config.ts'
import type { HistoryMessage } from '../models/message.ts'

export type Pair = {
    suspended?: { next: string[]; theme: string }[]
    trail?: string[]
    from: string
    to: string
    theme: string
    next: string[]
    due: number
    phase: 'read' | 'type' | 'idle'
    revision: number
}
export interface GameState {
    tick: number
    seed: number
    seq: number
    start: number
    actors: Record<string, CharacterState>
    pairs: Record<string, Pair>
    used: Record<string, boolean>
    generated: Record<string, DialogueLine>
    logs: Record<string, HistoryMessage[]>
    events: string[]
    collected: string[]
    placed: string[]
}
export const pairKey = (a: string, b: string) => JSON.stringify([a, b].sort())
function initialState(config: GameConfig, seed: number, start: number): GameState {
    const actors: GameState['actors'] = {}
    for (const [id, p] of Object.entries(config.people)) {
        const relations: CharacterState['relations'] = {}
        for (const peer of Object.keys(config.people))
            if (peer !== id)
                relations[peer] = { respect: 50, trust: 50, affinity: 50, ...p.relations[peer] }
        actors[id] = {
            contacts: [...p.contacts],
            relations,
            beliefs: {},
            energy: 75,
            mood: 55,
            goal: 'Отдых',
            reason: 'Начало вечера',
            ready: 5,
            memory: p.memories.map((m) => ({ ...m, tick: 0 })),
        }
        for (const fact of p.knowledge)
            actors[id].beliefs[config.facts[fact].topic] = { fact, source: id, origin: id, tick: 0 }
    }
    return {
        actors,
        tick: 0,
        seed,
        seq: 0,
        start,
        pairs: {},
        logs: {},
        used: {},
        generated: {},
        events: [],
        collected: [],
        placed: [],
    }
}

// Reorganising source files can change object key order. Continuation arrays retain their order.
function canonicalJson(value: unknown): string {
    return JSON.stringify(value, (_key, item) =>
        item && typeof item === 'object' && !Array.isArray(item)
            ? Object.fromEntries(
                  Object.keys(item)
                      .sort()
                      .map((id) => [id, item[id]]),
              )
            : item,
    )
}

function matchesConfig(signature: string, config: GameConfig) {
    const previous = JSON.parse(signature)
    if (canonicalJson(previous) === canonicalJson(config)) return true
    if (!previous?.nodes || previous.phrases || Object.keys(previous.nodes).some(isSharedNpcLine))
        return false

    // The previous release stored only the original player dialogue pairs.
    const { phrases, ...previousFormat } = config
    previousFormat.nodes = Object.fromEntries(
        Object.entries(config.nodes).filter(([id]) => !isSharedNpcLine(id)),
    )
    return canonicalJson(previous) === canonicalJson(previousFormat)
}

export function openState(config: GameConfig, seed: number, start: number, saved?: string) {
    const signature = JSON.stringify(config)
    const record = saved ? JSON.parse(saved) : null
    if (
        record &&
        (record.format !== 1 ||
            !record.state ||
            (record.signature !== signature && !matchesConfig(record.signature, config)))
    ) {
        throw Error('Сохранение относится к другой редакции игры')
    }
    const state: GameState = record?.state ?? initialState(config, seed, start)
    return {
        state,
        save: () => JSON.stringify({ format: 1, signature, state }),
    }
}

export function roll(s: GameState) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
    return s.seed / 4294967296
}

export function note(s: GameState, message: string) {
    s.events.push(s.tick + ' · ' + message)
    if (s.events.length > 160) s.events.shift()
}

export function remember(s: GameState, id: string, peer: string, kind: string) {
    s.actors[id].memory.push({ kind, peer, tick: s.tick })
}

export function expireFacts(config: GameConfig, state: GameState) {
    for (const a of Object.values(state.actors))
        for (const [topic, b] of Object.entries(a.beliefs)) {
            const expiry = config.facts[b.fact].expiresAt
            if (expiry !== undefined && state.tick >= expiry) delete a.beliefs[topic]
        }
}
