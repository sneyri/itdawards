import { winterConfig } from '../content/winter.ts';
import { createWinterGame, inspectWinterConfig } from '../content/scenarios/winter-rules.ts';
import type { WinterConfig } from '../content/scenarios/winter-rules.ts';
export const editionKey = 'itd.winter.edition.1';
// Ключи сохранений предыдущих выпусков встроенного сценария.
const previousWinterKeys = [
    'itd.winter.progress.3137082525',
    'itd.winter.progress.2734841815',
    'itd.winter.progress.1038159921'
];
const progressKeys = new WeakMap<WinterConfig, string>();
export function progressKey(config: WinterConfig) {
    const cached = progressKeys.get(config);
    if (cached) return cached;
    let hash = 2166136261;
    // Группировка входов меняет правила прохождения, сохраняя ключ старой редакции.
    const storedEdition = JSON.stringify(config, (key, value) =>
        key === 'dialogueGroup' ? undefined : value,
    );
    for (const char of storedEdition)
        hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    const key = 'itd.winter.progress.' + (hash >>> 0);
    progressKeys.set(config, key);
    return key;
}
export function load() {
    const testPaplinVoice = typeof location !== 'undefined' &&
        new URLSearchParams(location.search).get('paplinVoice') === 'sneyr';
    let config = winterConfig(testPaplinVoice);
    try {
        const custom = testPaplinVoice ? null : localStorage.getItem(editionKey);
        if (custom) {
            const parsed = JSON.parse(custom);
            if (inspectWinterConfig(parsed).some((i) => i.level === 'error')) throw Error();
            config = parsed;
        }
        const saved = localStorage.getItem(progressKey(config));
        const legacy =
            !testPaplinVoice && !custom && !saved
                ? previousWinterKeys.map((key) => localStorage.getItem(key)).find(Boolean)
                : null;
        return {
            config,
            ...createWinterGame(config, {
                seed: Date.now(),
                saved: saved ?? legacy ?? undefined,
            }),
            warning: '',
        };
    } catch {
        return {
            config,
            ...createWinterGame(config, {
                seed: Date.now(),
            }),
            warning: 'Не удалось восстановить прошлую сессию.',
        };
    }
}

export function restartSession(config: WinterConfig, storage: Storage) {
    let warning = '';
    try {
        const isVoiceTest = Object.keys(config.nodes).some((id) =>
            id.startsWith('incoming/paplin-voice/'),
        );
        for (let index = storage.length - 1; index >= 0; index--) {
            const key = storage.key(index);
            if (key && (isVoiceTest ? key === progressKey(config) : key.startsWith('itd.winter.progress.'))) {
                storage.removeItem(key);
            }
        }
    } catch {
        warning = 'Не удалось удалить сохранённый прогресс из памяти браузера.';
    }
    return {
        config,
        ...createWinterGame(config, {
            seed: Date.now(),
        }),
        warning,
    };
}
