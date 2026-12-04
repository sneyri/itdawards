import { bound } from '../models/character.ts'
import type { DialogueLine } from '../models/dialogue.ts'
import type { GameConfig } from '../models/game-config.ts'
import type { GameState } from '../state/game-state.ts'

export function unavailable(
    config: GameConfig,
    s: GameState,
    n: DialogueLine,
    previous?: DialogueLine,
): string {
    const me = s.actors[n.from],
        target = s.actors[n.to],
        w = n.when,
        e = n.effects
    const base = w.relationshipOf === 'recipient' ? target.relations[n.from] : me.relations[n.to]
    const delta = w.relationshipOf === 'recipient' ? undefined : previous?.effects
    const r = {
        respect: bound(base.respect + (delta?.respect ?? 0)),
        trust: bound(base.trust + (delta?.trust ?? 0)),
        affinity: bound(base.affinity + (delta?.affinity ?? 0)),
    }
    if (
        r.trust < (w.trust ?? 0) ||
        r.respect < (w.respect ?? 0) ||
        r.affinity < (w.affinity ?? 0) ||
        r.trust > (w.maxTrust ?? 100)
    )
        return 'Отношения'
    if (
        w.knows &&
        previous?.effects.fact !== w.knows &&
        !Object.values(me.beliefs).some((b) => b.fact === w.knows)
    )
        return 'Нет знания'
    if (
        w.remembers &&
        previous?.effects.memory !== w.remembers &&
        !me.memory.some((m) => m.kind === w.remembers && m.peer === n.to)
    )
        return 'Нет воспоминания'
    if (w.missingToy && s.collected.includes(w.missingToy)) return 'Награда уже получена'
    if (
        e.contact &&
        ((!me.contacts.includes(e.contact) && previous?.effects.contact !== e.contact) ||
            target.contacts.includes(e.contact) ||
            e.contact === n.to)
    )
        return 'Контакт недоступен'
    if (
        e.toy &&
        (config.toys[e.toy].owner !== n.from || n.to !== config.player || s.collected.includes(e.toy))
    )
        return 'Награда недоступна'
    if (
        e.fact &&
        previous?.effects.fact !== e.fact &&
        !Object.values(me.beliefs).some(
            (b) =>
                b.fact === e.fact ||
                (b.source !== n.from && config.facts[b.fact].rumorVariant === e.fact),
        )
    )
        return 'Источник не знает факта'
    return ''
}
