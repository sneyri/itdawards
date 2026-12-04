import { isSharedNpcLine } from '../dialogues/compile.ts'
import { bound } from '../models/character.ts'
import { line } from '../models/dialogue.ts'
import type { GameConfig } from '../models/game-config.ts'
import { availableProposals } from './actions.ts'
import { note, pairKey, remember, roll } from '../state/game-state.ts'
import type { GameState } from '../state/game-state.ts'
import type { createConversations } from '../dialogues/conversation.ts'
import { phrases } from '../../content/phrases/social.ts'

export function runNpcTurns(
    config: GameConfig,
    s: GameState,
    turns: ReturnType<typeof createConversations>,
) {
    const { transmit, reason, install, blocked } = turns
    const player = config.player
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
        const authored = Object.entries(config.nodes)
            .filter(
                ([id, n]) =>
                    n.root &&
                    n.from === from &&
                    availablePeers.includes(n.to) &&
                    !reason(id) &&
                    !me.memory.some((m) => m.kind === 'сцена ' + id && s.tick - m.tick < 180),
            )
            .sort(([, a], [, b]) => (b.priority ?? 0) - (a.priority ?? 0))
        const story = authored.find(([id]) => !isSharedNpcLine(id))
        if (story) {
            const [id, n] = story
            if (transmit(id)) {
                remember(s, from, n.to, 'сцена ' + id)
                me.goal = 'Начать сцену'
                me.reason = n.theme
                me.ready = s.tick + 40
                note(s, from + ' начал ' + id)
                continue
            }
        }
        const options = availablePeers
            .flatMap((to) => {
                return availableProposals(config, s, from, to, blocked).map((o) => ({
                    to,
                    o,
                    score: o.score + roll(s) * 6,
                }))
            })
            .sort((a, b) => b.score - a.score)
        const best = options[0]
        const shared = authored.find(([id]) => isSharedNpcLine(id))
        if (shared && (!best || (shared[1].priority ?? 0) + 45 > best.score)) {
            const [id, message] = shared
            if (transmit(id)) {
                remember(s, from, message.to, 'сцена ' + id)
                me.goal = 'Поговорить'
                me.reason = message.theme
                me.energy -= 12
                me.ready = s.tick + 40
                continue
            }
        }
        if (!best) {
            me.goal = 'Свои дела'
            me.reason = 'Нет новой темы или свободного собеседника'
            me.ready = s.tick + 15
            continue
        }
        let replies = best.o.replies.filter((n) => !blocked(n))
        if (best.to === player || best.o.kind === 'help')
            replies = [...replies, line(best.to, from, phrases.defer)]
        me.goal = best.o.kind
        me.reason = best.o.reason
        if (install(from, best.to, best.o.kind, best.o.first, replies)) {
            note(s, from + ' → ' + best.to + ' · ' + me.goal + ' · ' + me.reason)
            me.energy -= 12
            me.ready = s.tick + 40
        }
    }
}
