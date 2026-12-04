import { bound } from '../models/character.ts'
import type { DialogueLine } from '../models/dialogue.ts'
import type { GameConfig } from '../models/game-config.ts'
import { note, remember } from '../state/game-state.ts'
import type { GameState } from '../state/game-state.ts'

export function applyEffects(config: GameConfig, s: GameState, n: DialogueLine) {
    const a = s.actors[n.from],
        b = s.actors[n.to],
        e = n.effects
    if (!b.contacts.includes(n.from)) b.contacts.push(n.from)
    const r = b.relations[n.from]
    for (const metric of ['respect', 'trust', 'affinity'] as const)
        r[metric] = bound(r[metric] + (e[metric] ?? 0))
    b.mood = bound(b.mood + (e.affinity ?? 0))
    if (e.contact) {
        b.contacts.push(e.contact)
        remember(s, n.to, n.from, 'знакомство: ' + e.contact)
        remember(s, n.from, n.to, 'представил ' + e.contact)
    }
    if (e.memory) {
        remember(s, n.to, n.from, e.memory)
        if (e.memory === 'помирились') remember(s, n.from, n.to, e.memory)
    }
    if (e.fact) {
        const topic = config.facts[e.fact].topic,
            prior = b.beliefs[topic]
        if (!prior || config.facts[prior.fact].version < config.facts[e.fact].version) {
            b.beliefs[topic] = {
                fact: e.fact,
                origin: a.beliefs[topic].origin,
                source: n.from,
                tick: s.tick,
            }
            note(s, n.to + ' узнал от ' + n.from + ': ' + config.facts[e.fact].text)
        }
        remember(s, n.from, n.to, 'рассказал ' + e.fact)
    }
    if (e.toy) {
        s.collected.push(e.toy)
        note(s, 'Получена игрушка ' + config.toys[e.toy].name)
    }
}
