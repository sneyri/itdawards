import type { GameConfig } from './models/game-config.ts'
import { runNpcTurns } from './npc/turn.ts'
import { createConversations } from './dialogues/conversation.ts'
import { createPlayerChoices } from './dialogues/player-choices.ts'
import { expireFacts, note, openState, pairKey } from './state/game-state.ts'

interface EngineOptions {
    seed?: number
    saved?: string
    start?: number
}

export function createEngine(
    config: GameConfig,
    { seed = 1, saved, start = Date.now() }: EngineOptions = {},
) {
    const { state, save } = openState(config, seed, start, saved)
    const turns = createConversations(config, state)
    const player = config.player
    if (!saved) turns.transmit(config.opening)
    function tick() {
        state.tick++
        expireFacts(config, state)
        turns.advance()
        if (state.tick % 5) return
        turns.removeFinishedReplies()
        runNpcTurns(config, state, turns)
    }
    return {
        state,
        ...createPlayerChoices(config, state, turns),
        tick,
        reason: turns.reason,
        chat: (peer: string) => state.pairs[pairKey(player, peer)],
        history: (peer: string) => state.logs[pairKey(player, peer)] ?? [],
        ignore: turns.ignore,
        place(id: string) {
            if (state.collected.includes(id) && !state.placed.includes(id)) {
                state.placed.push(id)
                note(state, 'На ёлке: ' + config.toys[id].name)
            }
        },
        save,
    }
}
