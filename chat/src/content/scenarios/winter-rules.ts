import { createEngine } from '../../engine/index.ts';
import type { EngineOptions } from '../../engine/index.ts';
import { isSharedNpcLine } from '../../engine/dialogues/compile.ts';
import type { GameConfig } from '../../engine/models/game-config.ts';
import type { ScenarioRules } from '../../engine/models/scenario.ts';
import { canonicalJson, note, pairKey } from '../../engine/state/game-state.ts';
import type { GameState } from '../../engine/state/game-state.ts';
import { inspect, getReachableDialogues } from '../../engine/validate.ts';
import type { Issue } from '../../engine/validate.ts';

export interface WinterConfig extends GameConfig {
    opening: string;
    finale: string;
    toys: Record<string, { name: string; icon: string; description: string; owner: string }>;
}

declare module '../../engine/models/dialogue.ts' {
    interface Conditions {
        missingToy?: string;
    }

    interface Effects {
        toy?: string;
    }
}

function getWinterProgress(state: GameState) {
    const { collected, placed } = state.scenario;
    return {
        collected: Array.isArray(collected) ? (collected as string[]) : [],
        placed: Array.isArray(placed) ? (placed as string[]) : [],
    };
}

function restoreWinterProgress(state: GameState) {
    const previousState = state as GameState & { collected?: string[]; placed?: string[] };
    state.scenario.collected ??= previousState.collected ?? [];
    state.scenario.placed ??= previousState.placed ?? [];
    delete previousState.collected;
    delete previousState.placed;
}

function getOrnamentMessages(state: GameState) {
    state.scenario.ornamentMessages ??= {};
    return state.scenario.ornamentMessages as Record<number, string>;
}

function restoreOrnamentMessages(config: WinterConfig, state: GameState) {
    const ornamentMessages = getOrnamentMessages(state);
    const recorded = new Set(Object.values(ornamentMessages));
    for (const id of getWinterProgress(state).collected) {
        const owner = config.toys[id]?.owner;
        if (!owner || recorded.has(id)) {
            continue;
        }

        const giftLines = new Set(Object.values(config.nodes)
            .filter(line => line.effects.toy === id && line.from === owner && line.to === config.player)
            .map(line => line.text));
        const history = state.logs[pairKey(owner, config.player)] ?? [];
        const matches = history.filter(message =>
            message.sender === owner && message.target === config.player && giftLines.has(message.text));
        // В старых сохранениях связываем подарок только с однозначно найденной репликой.
        if (matches.length === 1 && !ornamentMessages[matches[0].messageId]) {
            ornamentMessages[matches[0].messageId] = id;
        }
    }
}

function winterRules(config: WinterConfig): ScenarioRules {
    return {
        conditionFields: ['missingToy'],
        effectFields: ['toy'],
        restoreProgress(state) {
            restoreWinterProgress(state);
            restoreOrnamentMessages(config, state);
        },
        matchesPreviousConfig(previousConfig) {
            return matchesPreviousWinterConfig(config, previousConfig);
        },
        checkMessage(state, dialogue) {
            const progress = getWinterProgress(state);
            const neededToy = dialogue.when.missingToy;
            if (neededToy && progress.collected.includes(neededToy)) {
                return 'Награда уже получена';
            }

            const toyId = dialogue.effects.toy;
            if (toyId) {
                const canGiveToy =
                    config.toys[toyId]?.owner === dialogue.from &&
                    dialogue.to === config.player &&
                    !progress.collected.includes(toyId);
                if (!canGiveToy) {
                    return 'Награда недоступна';
                }
            }
            return '';
        },
        applyMessage(state, dialogue) {
            const toyId = dialogue.effects.toy;
            if (toyId) {
                getWinterProgress(state).collected.push(toyId);
                // Движок присваивает следующий номер сообщению сразу после применения эффекта.
                getOrnamentMessages(state)[state.seq + 1] = toyId;
                note(state, 'Получена игрушка ' + config.toys[toyId].name);
            }
        },
        validateMessage(dialogue) {
            const neededToy = dialogue.when.missingToy;
            if (neededToy && !Object.hasOwn(config.toys, neededToy)) {
                return ['неизвестная игрушка в условиях'];
            }
            const toyId = dialogue.effects.toy;
            if (
                toyId &&
                (config.toys[toyId]?.owner !== dialogue.from || dialogue.to !== config.player)
            ) {
                return ['награда другого владельца или адресата'];
            }
            return [];
        },
    };
}

export function createWinterGame(config: WinterConfig, options?: EngineOptions) {
    const game = createEngine(config, { ...options, scenario: winterRules(config) });
    return {
        game,
        progress: getWinterProgress(game.state),
        ornamentMessages: getOrnamentMessages(game.state),
        place(toyId: string) {
            const progress = getWinterProgress(game.state);
            if (progress.collected.includes(toyId) && !progress.placed.includes(toyId)) {
                progress.placed.push(toyId);
                note(game.state, 'На ёлке: ' + config.toys[toyId].name);
            }
        },
    };
}

function matchesPreviousWinterConfig(config: WinterConfig, previous: unknown) {
    if (
        !previous ||
        typeof previous !== 'object' ||
        !('nodes' in previous) ||
        !previous.nodes ||
        typeof previous.nodes !== 'object' ||
        !('people' in previous) ||
        !previous.people ||
        typeof previous.people !== 'object'
    ) {
        return false;
    }

    // До появления индивидуальных фраз старые карточки содержали только общий стиль.
    const compatibleConfig = structuredClone(config);
    for (const [characterId, profile] of Object.entries(previous.people)) {
        if (
            profile &&
            typeof profile === 'object' &&
            !('phrases' in profile) &&
            compatibleConfig.people[characterId]
        ) {
            delete compatibleConfig.people[characterId].phrases;
        }
    }

    // В более раннем выпуске общие входящие диалоги ещё не разворачивались для NPC.
    if (!('phrases' in previous) && !Object.keys(previous.nodes).some(isSharedNpcLine)) {
        delete compatibleConfig.phrases;
        for (const dialogueId of Object.keys(compatibleConfig.nodes)) {
            if (isSharedNpcLine(dialogueId)) {
                delete compatibleConfig.nodes[dialogueId];
            }
        }
    }
    return canonicalJson(previous) === canonicalJson(compatibleConfig);
}

export function inspectWinterConfig(input: unknown): Issue[] {
    if (!input || typeof input !== 'object') {
        return [{ level: 'error', message: 'Ожидается конфигурация сценария' }];
    }
    if (
        !('toys' in input) ||
        !input.toys ||
        typeof input.toys !== 'object' ||
        Array.isArray(input.toys)
    ) {
        return [{ level: 'error', message: 'Нужен словарь игрушек' }];
    }
    if (!('finale' in input) || typeof input.finale !== 'string' || !input.finale.trim()) {
        return [{ level: 'error', message: 'Нужен текст финала' }];
    }

    if (!('opening' in input) || typeof input.opening !== 'string' || !input.opening.trim()) {
        return [{ level: 'error', message: 'Нужна вступительная реплика' }];
    }

    const config = input as WinterConfig;
    const issues = inspect(config, winterRules(config));
    if (issues.some((issue) => issue.level === 'error')) {
        return issues;
    }

    const reachableDialogues = getReachableDialogues(config);
    const reachableContacts = getReachableContacts(config, reachableDialogues);
    for (const [toyId, toy] of Object.entries(config.toys)) {
        const hasRewardDialogue = [...reachableDialogues].some(
            (id) => config.nodes[id].effects.toy === toyId,
        );
        const validToy =
            toy &&
            ['icon', 'name', 'description'].every((field) => {
                const value = toy[field as 'icon' | 'name' | 'description'];
                return typeof value === 'string' && value.trim();
            });
        if (!validToy || !Object.hasOwn(config.people, toy.owner) || !hasRewardDialogue) {
            issues.push({
                level: 'error',
                message: toyId + ' · проверьте игрушку, владельца и путь выдачи',
            });
        } else if (!reachableContacts.has(toy.owner)) {
            issues.push({
                level: 'warning',
                message: toyId + ' · у игрока нет явного сюжетного маршрута к владельцу',
            });
        }
    }
    return issues;
}

function getReachableContacts(config: WinterConfig, reachableDialogues: Set<string>) {
    const reachableContacts = new Set([config.player, ...config.people[config.player].contacts]);
    const opening = config.nodes[config.opening];
    if (opening?.to === config.player) {
        reachableContacts.add(opening.from);
    }

    let previousSize: number;
    do {
        previousSize = reachableContacts.size;
        for (const dialogueId of reachableDialogues) {
            const dialogue = config.nodes[dialogueId];
            if (
                dialogue.effects.contact &&
                dialogue.to === config.player &&
                reachableContacts.has(dialogue.from)
            ) {
                reachableContacts.add(dialogue.effects.contact);
            }
        }
    } while (previousSize !== reachableContacts.size);

    return reachableContacts;
}
