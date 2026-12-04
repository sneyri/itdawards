import { winterConfig } from '../content/winter.ts'
import { createEngine } from '../engine/index.ts'
import type { GameConfig } from '../engine/models/game-config.ts'
import { inspect } from '../engine/validate.ts'

export const editionKey = 'itd.winter.edition.1'
// Storage key used by the last built-in config before nodes were grouped by speaker.
const previousWinterKey = 'itd.winter.progress.1038159921'

export function progressKey(config: GameConfig) {
    let hash = 2166136261
    for (const char of JSON.stringify(config)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
    return 'itd.winter.progress.' + (hash >>> 0)
}
export function load() {
    let config = winterConfig()
    try {
        const custom = localStorage.getItem(editionKey)
        if (custom) {
            const parsed = JSON.parse(custom)
            if (inspect(parsed).some((i) => i.level === 'error')) throw Error()
            config = parsed
        }
        const saved = localStorage.getItem(progressKey(config))
        const legacy = !custom && !saved ? localStorage.getItem(previousWinterKey) : null
        return {
            config,
            game: createEngine(config, { seed: Date.now(), saved: saved ?? legacy ?? undefined }),
            warning: '',
        }
    } catch {
        return {
            config,
            game: createEngine(config, { seed: Date.now() }),
            warning: 'Не удалось восстановить прошлую сессию.',
        }
    }
}
