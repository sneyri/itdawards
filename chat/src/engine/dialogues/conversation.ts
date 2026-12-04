import type { DialogueLine } from '../models/dialogue.ts'
import type { GameConfig } from '../models/game-config.ts'
import { unavailable } from './conditions.ts'
import { applyEffects } from './effects.ts'
import { note, pairKey, remember, roll } from '../state/game-state.ts'
import type { Pair, GameState } from '../state/game-state.ts'

export function createConversations(config: GameConfig, s: GameState) {
    const player = config.player
    const node = (id: string) => config.nodes[id] ?? s.generated[id]
    const blocked = (n: DialogueLine, previous?: DialogueLine) => unavailable(config, s, n, previous)
    function reason(id: string) {
        const n = node(id)
        if (!n) return 'Нет узла'
        if (!n.repeat && s.used[id]) return 'Уже сказано'
        const denied = blocked(n)
        if (denied) return denied
        if (
            n.next.length &&
            !n.next.some((k) => node(k) && (node(k).repeat || !s.used[k]) && !blocked(node(k), n))
        )
            return 'Нет доступного продолжения'
        return ''
    }
    function transmit(id: string, trail: string[] = []) {
        if (reason(id)) return false
        const n = node(id),
            e = n.effects,
            key = pairKey(n.from, n.to)
        const previous = s.pairs[key]
        const suspended = previous?.suspended ?? []
        const interrupted =
            previous?.to === player &&
            previous.phase === 'idle' &&
            previous.next.some((candidate) => !reason(candidate)) &&
            !previous.next.includes(id)
        if (interrupted) suspended.push({ next: [...previous.next], theme: previous.theme })
        applyEffects(config, s, n)
        if (!n.repeat) s.used[id] = true
        const messageId = ++s.seq
        ;(s.logs[key] ??= []).push({
            type: 'message',
            time: s.start + s.tick * 1000,
            messageId,
            sender: n.from,
            target: n.to,
            text: n.text,
            ...(e.contact ? { contact: { id: e.contact, name: config.people[e.contact].name } } : {}),
        })
        s.pairs[key] = {
            from: n.from,
            to: n.to,
            theme: n.theme,
            next: [...n.next],
            revision: messageId,
            suspended,
            trail: n.to === player || n.from === player ? [] : [...trail, id],
            phase: n.to === player ? 'idle' : 'read',
            due: s.tick + 1,
        }
        if (n.to === player && !n.next.length) resume(s.pairs[key])
        for (const who of [s.actors[n.from], s.actors[n.to]])
            who.ready = Math.max(who.ready, s.tick + 12)
        return true
    }
    function install(
        from: string,
        to: string,
        kind: string,
        first: DialogueLine,
        replies: DialogueLine[],
    ) {
        const key = '@' + (s.seq + 1),
            ids = replies.map((_, i) => key + '/' + i)
        s.generated[key] = { ...first, next: ids }
        replies.forEach((r, i) => (s.generated[ids[i]] = r))
        if (transmit(key)) {
            remember(s, from, to, kind)
            return true
        }
        return false
    }
    function resume(pair: Pair) {
        while (pair.suspended?.length) {
            const previous = pair.suspended.pop()!
            const available = previous.next.filter((id) => !reason(id))
            if (!available.length) continue
            pair.next = available
            pair.theme = previous.theme
            pair.from = node(available[0]).to
            pair.to = player
            pair.phase = 'idle'
            pair.revision = ++s.seq
            return
        }
    }
    function advance() {
        for (const p of Object.values(s.pairs)) {
            if (p.phase === 'idle' || s.tick < p.due) continue
            if (p.phase === 'read' && p.next.some((id) => !reason(id))) {
                p.phase = 'type'
                p.due = s.tick + 1
                continue
            }
            p.phase = 'idle'
            const allowed = p.next.filter((id) => !reason(id) && !p.trail?.includes(id))
            if (!allowed.length && p.next.some((id) => p.trail?.includes(id)))
                note(s, 'Завершён цикл реплик: ' + p.from + ' ↔ ' + p.to)
            if (allowed.length) {
                const me = s.actors[p.to],
                    rel = me.relations[p.from]
                const ranked = allowed.map((id) => ({
                    id,
                    score:
                        (node(id).priority ?? 0) +
                        ((node(id).effects.trust ?? 0) * rel.trust) / 100 +
                        ((node(id).effects.affinity ?? 0) * me.mood) / 100 +
                        (node(id).effects.memory === 'поддержка'
                            ? (config.people[p.to].traits.patience + rel.affinity + me.energy - 120) / 10
                            : 0) +
                        roll(s),
                }))
                ranked.sort((a, b) => b.score - a.score)
                transmit(ranked[0].id, p.trail)
            } else {
                p.next = []
                resume(p)
            }
        }
    }
    function ignore(peer: string) {
        const p = s.pairs[pairKey(player, peer)]
        if (p?.to === player && p.next.length) {
            p.next = []
            p.revision = ++s.seq
            remember(s, peer, player, 'пропуск')
            resume(p)
        }
    }
    function removeFinishedReplies() {
        const pending = new Set(
            Object.values(s.pairs).flatMap((p) => [
                ...p.next,
                ...(p.suspended ?? []).flatMap((interruption) => interruption.next),
            ]),
        )
        for (const key of Object.keys(s.generated))
            if (!pending.has(key)) {
                delete s.generated[key]
                delete s.used[key]
            }
    }
    return { removeFinishedReplies, node, reason, transmit, blocked, install, advance, ignore }
}
