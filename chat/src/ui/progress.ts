import { winterConfig } from '../content/winter.ts'
import { createWinterGame, inspectWinterConfig } from '../content/scenarios/winter-rules.ts'
import type { WinterConfig } from '../content/scenarios/winter-rules.ts'

export const editionKey = 'itd.winter.edition.1'
// Ключи сохранений двух предыдущих выпусков встроенного сценария.
const previousWinterKeys = ['itd.winter.progress.2734841815', 'itd.winter.progress.1038159921']

export function progressKey(config: WinterConfig) {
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
            if (inspectWinterConfig(parsed).some((i) => i.level === 'error')) throw Error()
            config = parsed
        }
        const saved = localStorage.getItem(progressKey(config))
        const legacy = !custom && !saved ? previousWinterKeys.map((key) => localStorage.getItem(key)).find(Boolean) : null
        return {
            config,
            ...createWinterGame(config, { seed: Date.now(), saved: saved ?? legacy ?? undefined }),
            warning: '',
        }
    } catch {
        return {
            config,
            ...createWinterGame(config, { seed: Date.now() }),
            warning: 'Не удалось восстановить прошлую сессию.',
        }
    }
}
