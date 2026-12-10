import { paplinGreetingEvent } from '../characters/paplin/dialogues.ts';
import { parseMessage } from '../../engine/dialogues/message-format.ts';
import { matchesCharacterBranch } from '../phrases/character-nodes.ts';
import { commonNodes, matchesCommonBranch } from '../characters/sneyr/common-nodes.ts';
import { bound } from '../../engine/models/character.ts';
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
    sharedDialogueBank?: boolean;
    finale: string;
    toys: Record<
        string,
        {
            name: string;
            icon: string;
            description: string;
            owner: string;
        }
    >;
}
declare module '../../engine/models/dialogue.ts' {
    interface Conditions {
        characterBranch?: string;
        commonBranch?: string;
        missingToy?: string;
        unknownContact?: string;
        npcRecipient?: 'only';
        playerSocialEvent?: string;
        recipientRemembers?: string;
        recipientKnowsContact?: string;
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
    const previousState = state as GameState & {
        collected?: string[];
        placed?: string[];
    };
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
        const giftLines = new Set(
            Object.values(config.nodes)
                .filter(
                    (line) =>
                        line.effects.toy === id && line.from === owner && line.to === config.player,
                )
                .map((line) => line.text),
        );
        const history = state.logs[pairKey(owner, config.player)] ?? [];
        const matches = history.filter(
            (message) =>
                message.sender === owner &&
                message.target === config.player &&
                giftLines.has(message.text),
        );
        // В старых сохранениях связываем подарок только с однозначно найденной репликой.
        if (matches.length === 1 && !ornamentMessages[matches[0].messageId]) {
            ornamentMessages[matches[0].messageId] = id;
        }
    }
}
const previousDialogueSignature = [158483, 1248965434, 3885886098];

function restoreDialogueRoutes(config: WinterConfig, state: GameState) {
    for (const [sender, recipient] of [
        ['heroka', 'sneyr'],
        ['heroka', 'zyska'],
        ['zyska', 'heroka'],
    ]) {
        const contacts = state.actors[sender].contacts;
        if (!contacts.includes(recipient)) {
            contacts.push(recipient);
        }
    }
    const playerPair = pairKey('sneyr', config.player);
    const introduction = state.logs[playerPair]?.find((message) =>
        message.sender === 'sneyr' && message.contact?.id === 'ktsuper');
    if (introduction) {
        ((state.occurred ??= {})[playerPair] ??= {}).sneyrIntroduceKtsuper ??=
            Math.floor((introduction.time - state.start) / 1000);
    }
    const introductionThread = state.pairs[playerPair];
    if (introductionThread?.next.includes('chess.0')) {
        introductionThread.next = introductionThread.next.filter((id) => id !== 'chess.0');
        if (!introductionThread.pending && introductionThread.rootId === 'sneyr-event-introduction') {
            ((state.dialogues ??= {})[playerPair] ??= {})[introductionThread.rootId] = 'complete';
            delete introductionThread.rootId;
        }
    }
    const npcPair = pairKey('sneyr', 'ktsuper');
    const conversation = state.pairs[npcPair];
    if (conversation?.pending?.id === 'ktsuperAskSneyr.0') {
        for (const part of conversation.pending.parts) {
            if (part.type === 'message' && part.effects?.unblock === true) {
                part.effects.unblock = config.player;
            }
        }
    }
    if (state.logs[npcPair]?.some(({ sender, text }) =>
        sender === 'sneyr' && text === 'Ладно прощу гада')) {
        delete state.blocked?.[playerPair];
        if (state.used['ktsuperAskSneyr.0.0.0.0']) {
            delete state.blocked?.[npcPair];
        }
        ((state.dialogues ??= {})[npcPair] ??= {}).ktsuperAskSneyr = 'complete';
        if (conversation?.rootId === 'ktsuperAskSneyr') {
            delete conversation.pending;
            delete conversation.rootId;
            conversation.next = [];
            conversation.phase = 'idle';
        }
    }
}

function winterRules(config: WinterConfig, restoringDialogueRoutes = false): ScenarioRules {
    return {
        hasToy(state, actor, toy) {
            return actor === config.player && getWinterProgress(state).collected.includes(toy);
        },
        knowsToy: (toy) => Object.hasOwn(config.toys, toy),
        buildPairDialogues: config.sharedDialogueBank
            ? (from, to) => commonNodes(config.player, config.people, paplinGreetingEvent, from, to)
            : undefined,
        conditionFields: [
            'characterBranch',
            'commonBranch',
            'missingToy',
            'unknownContact',
            'npcRecipient',
            'playerSocialEvent',
            'recipientRemembers',
            'recipientKnowsContact',
        ],
        effectFields: [
            'toy'
        ],
        restoreProgress(state) {
            if (restoringDialogueRoutes) {
                restoreDialogueRoutes(config, state);
            }
            restoreWinterProgress(state);
            restoreOrnamentMessages(config, state);
        },
        matchesPreviousConfig(previousConfig) {
            return restoringDialogueRoutes || matchesPreviousWinterConfig(config, previousConfig);
        },
        checkMessage(state, dialogue) {
            if (!matchesCharacterBranch(state, dialogue, config.player)) {
                return 'Условие авторской ветки не выполнено';
            }
            if (!matchesCommonBranch(state, dialogue)) {
                return 'Условие авторской ветки не выполнено';
            }
            const sender = state.actors[dialogue.from];
            const { unknownContact } = dialogue.when;
            if (dialogue.when.recipientKnowsContact &&
                !state.actors[dialogue.to].contacts.includes(dialogue.when.recipientKnowsContact)) {
                return 'Адресат ещё не знает персонажа';
            }
            if (unknownContact && sender.contacts.includes(unknownContact)) {
                return 'Контакт уже известен';
            }
            if (dialogue.when.npcRecipient && dialogue.to === config.player) {
                return 'Знакомство с игроком открывает сюжет';
            }
            const playerEvent = dialogue.when.playerSocialEvent;
            const involvesPlayer = dialogue.from === config.player || dialogue.to === config.player;
            if (playerEvent && involvesPlayer) {
                const peer = dialogue.from === config.player ? dialogue.to : dialogue.from;
                if (!state.actors[config.player].contacts.includes(peer)) {
                    return 'Сюжетное знакомство с персонажем ещё не состоялось';
                }
                const eventOccurred = Object.keys(config.people).some((id) =>
                    Object.hasOwn(state.occurred?.[pairKey(config.player, id)] ?? {}, playerEvent),
                );
                if (!eventOccurred) {
                    return 'Сначала нужно завершить знакомство';
                }
            }
            if (dialogue.when.recipientRemembers && !state.actors[dialogue.to].memory.some(
                (entry) => entry.peer === dialogue.from &&
                    entry.kind === dialogue.when.recipientRemembers,
            )) {
                return 'Адресат не помнит события';
            }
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
            if (dialogue.from === 'sneyr' && dialogue.to === 'ktsuper' &&
                dialogue.effects.event === 'sneyrWritePlayerWatafuckReally') {
                const relation = state.actors.sneyr.relations[config.player];
                relation.respect = bound(relation.respect - 20);
            }
            if (dialogue.effects.event?.startsWith('strangeContact: ')) {
                state.actors[dialogue.from].memory.push({
                    kind: dialogue.effects.event,
                    peer: dialogue.to,
                    tick: state.tick,
                });
            }
            const toyId = dialogue.effects.toy;
            if (toyId) {
                getWinterProgress(state).collected.push(toyId);
                // Движок присваивает следующий номер сообщению сразу после применения эффекта.
                getOrnamentMessages(state)[state.seq + 1] = toyId;
                note(state, 'Получена игрушка ' + config.toys[toyId].name);
            }
        },
        validateMessage(dialogue) {
            const { unknownContact, recipientKnowsContact } = dialogue.when;
            if ([unknownContact, recipientKnowsContact].some((id) => id && !Object.hasOwn(config.people, id))) {
                return ['неизвестный персонаж в условиях'];
            }
            const neededToy = dialogue.when.missingToy;
            if (neededToy && !Object.hasOwn(config.toys, neededToy)) {
                return [
                    'неизвестная игрушка в условиях'
                ];
            }
            if (
                messageEffects(dialogue).some(
                    ({ toy }) =>
                        toy &&
                        (config.toys[toy]?.owner !== dialogue.from ||
                            dialogue.to !== config.player),
                )
            ) {
                return [
                    'награда другого владельца или адресата'
                ];
            }
            return [];
        },
    };
}
export function createWinterGame(config: WinterConfig, options?: EngineOptions) {
    const restoringDialogueRoutes = !!options?.saved && !!config.nodes.sneyrForgivesPlayer &&
        JSON.parse(options.saved)?.signature === JSON.stringify(previousDialogueSignature);
    const game = createEngine(config, {
        ...options,
        scenario: winterRules(config, restoringDialogueRoutes),
    });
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
    for (const [id, oldNode] of Object.entries(previous.nodes)) {
        if (oldNode && typeof oldNode === 'object' && !('dialogueGroup' in oldNode) &&
            compatibleConfig.nodes[id]) {
            delete compatibleConfig.nodes[id].dialogueGroup;
        }
    }
    for (const [
        characterId,
        profile
    ] of Object.entries(previous.people)) {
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
        return [
            {
                level: 'error',
                message: 'Ожидается конфигурация сценария',
            },
        ];
    }
    if (
        !('toys' in input) ||
        !input.toys ||
        typeof input.toys !== 'object' ||
        Array.isArray(input.toys)
    ) {
        return [
            {
                level: 'error',
                message: 'Нужен словарь игрушек',
            },
        ];
    }
    if (!('finale' in input) || typeof input.finale !== 'string' || !input.finale.trim()) {
        return [
            {
                level: 'error',
                message: 'Нужен текст финала',
            },
        ];
    }
    const config = input as WinterConfig;
    const issues = inspect(config, winterRules(config));
    if (issues.some((issue) => issue.level === 'error')) {
        return issues;
    }
    const reachableDialogues = getReachableDialogues(config);
    const reachableContacts = getReachableContacts(config, reachableDialogues);
    for (const [
        toyId,
        toy
    ] of Object.entries(config.toys)) {
        const hasRewardDialogue = [
            ...reachableDialogues
        ].some((id) =>
            messageEffects(config.nodes[id]).some((effects) => effects.toy === toyId),
        );
        const validToy =
            toy &&
            [
                'icon',
                'name',
                'description'
            ].every((field) => {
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
    const reachableContacts = new Set([
        config.player,
        ...config.people[config.player].contacts
    ]);
    const opening = config.opening ? config.nodes[config.opening] : undefined;
    if (opening?.to === config.player) {
        reachableContacts.add(opening.from);
    }
    let previousSize: number;
    do {
        previousSize = reachableContacts.size;
        for (const dialogueId of reachableDialogues) {
            const dialogue = config.nodes[dialogueId];
            if (dialogue.to === config.player && reachableContacts.has(dialogue.from)) {
                for (const effects of messageEffects(dialogue)) {
                    if (effects.contact) {
                        reachableContacts.add(effects.contact);
                    }
                }
            }
        }
    } while (previousSize !== reachableContacts.size);
    return reachableContacts;
}

function messageEffects(dialogue: import('../../engine/models/dialogue.ts').DialogueLine) {
    return [
        dialogue.effects,
        ...parseMessage(dialogue.text).flatMap((part) =>
            part.type === 'message' && part.effects ? [
                part.effects
            ] : [],
        ),
    ];
}
