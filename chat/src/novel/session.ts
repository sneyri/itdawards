import { bound, line } from './model.ts'
import type { Actor, Book, Line } from './model.ts'
import { unavailable } from './conditions.ts'
import type { Exchange } from './social.ts'
import { proposals } from './social.ts'
import type { HistoryMessage } from '../engine/types.ts'

type Pair = {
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
export interface State {
    tick: number
    seed: number
    seq: number
    start: number
    actors: Record<string, Actor>
    pairs: Record<string, Pair>
    used: Record<string, boolean>
    generated: Record<string, Line>
    logs: Record<string, HistoryMessage[]>
    events: string[]
    collected: string[]
    placed: string[]
}
const pairKey = (a: string, b: string) => JSON.stringify([a, b].sort())
export function session(book: Book, seed = 1, saved?: string, start = Date.now()) {
    const signature = JSON.stringify(book)
    function initial(): State {
        const actors: State['actors'] = {}
        for (const [id, p] of Object.entries(book.people)) {
            const relations: Actor['relations'] = {}
            for (const peer of Object.keys(book.people))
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
                actors[id].beliefs[book.facts[fact].topic] = { fact, source: id, origin: id, tick: 0 }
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
    const record = saved ? JSON.parse(saved) : null
    if (record && (record.format !== 1 || record.signature !== signature))
        throw Error('Сохранение относится к другой редакции игры')
    const s: State = record?.state ?? initial()
    const player = book.player
    const node = (id: string) => book.nodes[id] ?? s.generated[id]
    function roll() {
        s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
        return s.seed / 4294967296
    }
    function note(msg: string) {
        s.events.push(s.tick + ' · ' + msg)
        if (s.events.length > 160) s.events.shift()
    }
    function remember(id: string, peer: string, kind: string) {
        s.actors[id].memory.push({ kind, peer, tick: s.tick })
    }
    const blocked = (n: Line, previous?: Line) => unavailable(book, s, n, previous)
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
            a = s.actors[n.from],
            b = s.actors[n.to],
            e = n.effects,
            key = pairKey(n.from, n.to)
        const previous = s.pairs[key]
        const suspended = previous?.suspended ?? []
        const interrupted = previous?.to === player && previous.phase === 'idle' &&
            previous.next.some((candidate) => !reason(candidate)) && !previous.next.includes(id)
        if (interrupted) suspended.push({ next: [...previous.next], theme: previous.theme })
        if (!b.contacts.includes(n.from)) b.contacts.push(n.from)
        const r = b.relations[n.from]
        for (const metric of ['respect', 'trust', 'affinity'] as const)
            r[metric] = bound(r[metric] + (e[metric] ?? 0))
        b.mood = bound(b.mood + (e.affinity ?? 0))
        if (e.contact) {
            b.contacts.push(e.contact)
            remember(n.to, n.from, 'знакомство: ' + e.contact)
            remember(n.from, n.to, 'представил ' + e.contact)
        }
        if (e.memory) {
            remember(n.to, n.from, e.memory)
            if (e.memory === 'помирились') remember(n.from, n.to, e.memory)
        }
        if (e.fact) {
            const topic = book.facts[e.fact].topic,
                prior = b.beliefs[topic]
            if (!prior || book.facts[prior.fact].version < book.facts[e.fact].version) {
                b.beliefs[topic] = {
                    fact: e.fact,
                    origin: a.beliefs[topic].origin,
                    source: n.from,
                    tick: s.tick,
                }
                note(n.to + ' узнал от ' + n.from + ': ' + book.facts[e.fact].text)
            }
            remember(n.from, n.to, 'рассказал ' + e.fact)
        }
        if (e.toy) {
            s.collected.push(e.toy)
            note('Получена игрушка ' + book.toys[e.toy].name)
        }
        if (!n.repeat) s.used[id] = true
        const messageId = ++s.seq
        ;(s.logs[key] ??= []).push({
            type: 'message',
            time: s.start + s.tick * 1000,
            messageId,
            sender: n.from,
            target: n.to,
            text: n.text,
            ...(e.contact ? { contact: { id: e.contact, name: book.people[e.contact].name } } : {}),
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
        for (const who of [a, b]) who.ready = Math.max(who.ready, s.tick + 12)
        return true
    }
    if (!record) transmit(book.opening)
    function candidates(peer: string) {
        const p = s.pairs[pairKey(player, peer)]
        if (p && p.phase !== 'idle') return []
        return Object.keys(book.nodes)
            .filter((id) => {
                const n = node(id)
                return n.root && n.from === player && n.to === peer && !reason(id)
            })
            .sort(
                (a, b) =>
                    (node(b).priority ?? 0) - (node(a).priority ?? 0) ||
                    Number(node(b).theme === p?.theme) - Number(node(a).theme === p?.theme),
            )
    }
    function install(from: string, to: string, kind: string, first: Line, replies: Line[]) {
        const key = '@' + (s.seq + 1),
            ids = replies.map((_, i) => key + '/' + i)
        s.generated[key] = { ...first, next: ids }
        replies.forEach((r, i) => (s.generated[ids[i]] = r))
        if (transmit(key)) {
            remember(from, to, kind)
            return true
        }
        return false
    }
    function socialOptions(from: string, to: string) {
        return proposals(book, s.actors, from, to, s.tick).filter((o) => !blocked(o.first))
    }
    function tick() {
        s.tick++
        for (const a of Object.values(s.actors))
            for (const [topic, b] of Object.entries(a.beliefs)) {
                const expiry = book.facts[b.fact].expiresAt
                if (expiry !== undefined && s.tick >= expiry) delete a.beliefs[topic]
            }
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
                note('Завершён цикл реплик: ' + p.from + ' ↔ ' + p.to)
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
                            ? (book.people[p.to].traits.patience + rel.affinity + me.energy - 120) / 10
                            : 0) +
                        roll(),
                }))
                ranked.sort((a, b) => b.score - a.score)
                transmit(ranked[0].id, p.trail)
            } else {
                p.next = []
                resume(p)
            }
        }
        if (s.tick % 5) return
        const pending = new Set(Object.values(s.pairs).flatMap((p) => [
            ...p.next, ...(p.suspended ?? []).flatMap((interruption) => interruption.next),
        ]))
        for (const key of Object.keys(s.generated))
            if (!pending.has(key)) {
                delete s.generated[key]
                delete s.used[key]
            }
        for (const [from, me] of Object.entries(s.actors)) {
            if (from === player || me.ready > s.tick) continue
            if (me.energy < 30) {
                me.energy = bound(me.energy + 30)
                me.goal = 'Отдохнуть'
                me.reason = 'Мало энергии'
                me.ready = s.tick + 20
                continue
            }
            const availablePeers = me.contacts.filter((to) => {
                const pair = s.pairs[pairKey(from, to)]
                return !pair || (pair.phase === 'idle' && !pair.next.some((id) => !reason(id)))
            })
            const story = Object.entries(book.nodes)
                .filter(
                    ([id, n]) =>
                        n.root &&
                        n.from === from &&
                        availablePeers.includes(n.to) &&
                        !reason(id) &&
                        !me.memory.some((m) => m.kind === 'сцена ' + id && s.tick - m.tick < 180),
                )
                .sort(([, a], [, b]) => (b.priority ?? 0) - (a.priority ?? 0))[0]
            if (story) {
                const [id, n] = story
                if (transmit(id)) {
                    remember(from, n.to, 'сцена ' + id)
                    me.goal = 'Начать сцену'
                    me.reason = n.theme
                    me.ready = s.tick + 40
                    note(from + ' начал ' + id)
                    continue
                }
            }
            const options = availablePeers
                .flatMap((to) => {
                    return socialOptions(from, to).map((o) => ({ to, o, score: o.score + roll() * 6 }))
                })
                .sort((a, b) => b.score - a.score)
            const best = options[0]
            if (!best) {
                me.goal = 'Свои дела'
                me.reason = 'Нет новой темы или свободного собеседника'
                me.ready = s.tick + 15
                continue
            }
            let replies = best.o.replies.filter((n) => !blocked(n))
            if (best.to === player || best.o.kind === 'help')
                replies = [...replies, line(best.to, from, 'Давай чуть позже.')]
            me.goal = best.o.kind
            me.reason = best.o.reason
            if (install(from, best.to, best.o.kind, best.o.first, replies)) {
                note(from + ' → ' + best.to + ' · ' + me.goal + ' · ' + me.reason)
                me.energy -= 12
                me.ready = s.tick + 40
            }
        }
    }
    function socialId(offer: Exchange) {
        return (
            'social/' +
            JSON.stringify([
                offer.kind,
                offer.first.effects.contact,
                offer.first.effects.fact,
                offer.first.text,
            ])
        )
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
    function choices(peer: string, page = 0) {
        if (!s.actors[player].contacts.includes(peer)) return []
        const ids = candidates(peer)
        const p = s.pairs[pairKey(player, peer)]
        if (p && p.phase !== 'idle') return []
        const nested = p?.to === player ? p.next.filter((id) => !reason(id)) : []
        const social = socialOptions(player, peer).sort((a, b) => b.score - a.score)
        const tone = (id: string) => {
            const effects = node(id).effects
            const change = (effects.trust ?? 0) + (effects.respect ?? 0) + (effects.affinity ?? 0)
            return change > 0 ? 'positive' : change < 0 ? 'negative' : 'neutral'
        }
        const ordered = [...nested]
        if (ordered.length > 2) {
            const different = ordered.findIndex((id, index) => index > 1 && tone(id) !== tone(ordered[0]))
            if (different > 1 && tone(ordered[1]) === tone(ordered[0])) {
                const [alternative] = ordered.splice(different, 1)
                ordered.splice(1, 0, alternative)
            }
        }
        const primary = ordered.map((id) => ({ id, text: node(id).text }))
        const roots = ids.filter((id) => !nested.includes(id))
        if (roots.length > 2 && node(roots[1]).theme === node(roots[0]).theme) {
            const different = roots.findIndex((id, index) => index > 1 && node(id).theme !== node(roots[0]).theme)
            if (different > 1) roots.splice(1, 0, ...roots.splice(different, 1))
        }
        const topicAlternatives = roots.map((id) => ({ id, text: node(id).text }))
        const casualAlternatives = social.map((o) => ({ id: socialId(o), text: o.first.text }))
        const alternatives = nested.length ? [...casualAlternatives, ...topicAlternatives] : topicAlternatives
        const list = nested.length
            ? [...primary.slice(0, 2), ...alternatives.slice(0, 1), ...primary.slice(2), ...alternatives.slice(1)]
            : [...alternatives.slice(0, 2), ...casualAlternatives.slice(0, 1), ...alternatives.slice(2), ...casualAlternatives.slice(1)]
        const offset = (Math.max(0, Math.floor(page)) % Math.max(1, Math.ceil(list.length / 3))) * 3
        return list.slice(offset, offset + 3)
    }
    function choose(peer: string, id: string, revision: number, page = 0) {
        const p = s.pairs[pairKey(player, peer)]
        if (
            (p?.revision ?? 0) !== revision ||
            !choices(peer, page).some((c) => c.id === id)
        )
            return false
        if (!id.startsWith('social/')) return transmit(id)
        const o = socialOptions(player, peer).find((o) => socialId(o) === id)
        return !!o && install(player, peer, o.kind, o.first, o.replies)
    }
    return {
        state: s,
        choices,
        choose,
        tick,
        reason,
        chat: (peer: string) => s.pairs[pairKey(player, peer)],
        history: (peer: string) => s.logs[pairKey(player, peer)] ?? [],
        ignore(peer: string) {
            const p = s.pairs[pairKey(player, peer)]
            if (p?.to === player && p.next.length) {
                p.next = []
                p.revision = ++s.seq
                remember(peer, player, 'пропуск')
                resume(p)
            }
        },
        place(id: string) {
            if (s.collected.includes(id) && !s.placed.includes(id)) {
                s.placed.push(id)
                note('На ёлке: ' + book.toys[id].name)
            }
        },
        save: () => JSON.stringify({ format: 1, signature, state: s }),
    }
}
