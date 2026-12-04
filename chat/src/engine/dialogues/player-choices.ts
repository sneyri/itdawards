import type { GameConfig } from '../models/game-config.ts'
import type { createConversations } from './conversation.ts'
import { availableProposals } from '../npc/actions.ts'
import type { Exchange } from '../npc/actions.ts'
import { pairKey } from '../state/game-state.ts'
import type { GameState } from '../state/game-state.ts'

export function createPlayerChoices(
    config: GameConfig,
    s: GameState,
    turns: ReturnType<typeof createConversations>,
) {
    const player = config.player
    const { node, reason, transmit, blocked, install } = turns
    function candidates(peer: string) {
        const p = s.pairs[pairKey(player, peer)]
        if (p && p.phase !== 'idle') return []
        return Object.keys(config.nodes)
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
    function choices(peer: string, page = 0) {
        if (!s.actors[player].contacts.includes(peer)) return []
        const ids = candidates(peer)
        const p = s.pairs[pairKey(player, peer)]
        if (p && p.phase !== 'idle') return []
        const nested = p?.to === player ? p.next.filter((id) => !reason(id)) : []
        const social = availableProposals(config, s, player, peer, blocked).sort(
            (a, b) => b.score - a.score,
        )
        const tone = (id: string) => {
            const effects = node(id).effects
            const change = (effects.trust ?? 0) + (effects.respect ?? 0) + (effects.affinity ?? 0)
            return change > 0 ? 'positive' : change < 0 ? 'negative' : 'neutral'
        }
        const ordered = [...nested]
        if (ordered.length > 2) {
            const different = ordered.findIndex(
                (id, index) => index > 1 && tone(id) !== tone(ordered[0]),
            )
            if (different > 1 && tone(ordered[1]) === tone(ordered[0])) {
                const [alternative] = ordered.splice(different, 1)
                ordered.splice(1, 0, alternative)
            }
        }
        const primary = ordered.map((id) => ({ id, text: node(id).text }))
        const roots = ids.filter((id) => !nested.includes(id))
        if (roots.length > 2 && node(roots[1]).theme === node(roots[0]).theme) {
            const different = roots.findIndex(
                (id, index) => index > 1 && node(id).theme !== node(roots[0]).theme,
            )
            if (different > 1) roots.splice(1, 0, ...roots.splice(different, 1))
        }
        const topicAlternatives = roots.map((id) => ({ id, text: node(id).text }))
        const casualAlternatives = social.map((o) => ({ id: socialId(o), text: o.first.text }))
        const alternatives = nested.length
            ? [...casualAlternatives, ...topicAlternatives]
            : topicAlternatives
        const list = nested.length
            ? [
                  ...primary.slice(0, 2),
                  ...alternatives.slice(0, 1),
                  ...primary.slice(2),
                  ...alternatives.slice(1),
              ]
            : [
                  ...alternatives.slice(0, 2),
                  ...casualAlternatives.slice(0, 1),
                  ...alternatives.slice(2),
                  ...casualAlternatives.slice(1),
              ]
        const offset = (Math.max(0, Math.floor(page)) % Math.max(1, Math.ceil(list.length / 3))) * 3
        return list.slice(offset, offset + 3)
    }
    function choose(peer: string, id: string, revision: number, page = 0) {
        const p = s.pairs[pairKey(player, peer)]
        if ((p?.revision ?? 0) !== revision || !choices(peer, page).some((c) => c.id === id))
            return false
        if (!id.startsWith('social/')) return transmit(id)
        const o = availableProposals(config, s, player, peer, blocked).find((o) => socialId(o) === id)
        return !!o && install(player, peer, o.kind, o.first, o.replies)
    }
    return { choices, choose }
}
