import { acts } from './models/game-config.ts';
import { socialIntents } from './models/social-intent.ts';
import { parseMessage } from './dialogues/message-format.ts';
import type { GameConfig } from './models/game-config.ts';
import { characterPhraseKeys } from './models/phrases.ts';
import type { ScenarioRules } from './models/scenario.ts';
export interface Issue {
    level: 'error' | 'warning';
    message: string;
}
type Report = (message: string) => void;
const relationFields = [
    'trust',
    'respect',
    'affinity'
];
const conditionFields = [
    'knows',
    'remembers'
];
const effectFields = [
    'contact',
    'memory',
    'fact',
    'event'
];
function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function isText(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}
function isStringList(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((item) => typeof item === 'string');
}
function isInRange(value: unknown, minimum: number, maximum: number): value is number {
    return (
        typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum
    );
}
function exists(entries: object, id: unknown) {
    return typeof id === 'string' && Object.hasOwn(entries, id);
}
export function inspect(input: unknown, scenario: ScenarioRules = {}): Issue[] {
    if (
        !isRecord(input) ||
        ![
            input.people,
            input.nodes,
            input.facts,
            input.social
        ].every(isRecord)
    ) {
        return [
            {
                level: 'error',
                message: 'Нужны словари people, nodes, facts, social',
            },
        ];
    }
    const config = input as unknown as GameConfig;
    const issues: Issue[] = [];
    const error: Report = (message) => {
        issues.push({
            level: 'error',
            message,
        });
    };
    const warn: Report = (message) => {
        issues.push({
            level: 'warning',
            message,
        });
    };
    validateSettings(config, error);
    validateCharacters(config, error);
    validateFacts(config, error);
    validateSocialSettings(config, scenario, error);
    validateDialogues(config, scenario, error);
    if (!issues.length) {
        validateDialogueGraph(config, warn);
    }
    return issues;
}
function validateSettings(config: GameConfig, error: Report) {
    if (!isText(config.title)) {
        error('Нужно название игры');
    }
    if (!exists(config.people, config.player)) {
        error('Проверьте игрока');
    }
    if (config.opening !== undefined && !exists(config.nodes, config.opening)) {
        error('Проверьте вступительную реплику');
    }
    for (const entries of [
        config.people,
        config.nodes,
        config.facts
    ]) {
        for (const id of Object.keys(entries)) {
            if (!id || id.startsWith('@') || id.startsWith('social/') || id in Object.prototype) {
                error('Недопустимый ID ' + id);
            }
        }
    }
}
function validateCharacters(config: GameConfig, error: Report) {
    for (const [
        characterId,
        profile
    ] of Object.entries(config.people)) {
        if (
            !isRecord(profile) ||
            !isText(profile.name) ||
            !isText(profile.avatar) ||
            ![
                'warm',
                'formal',
                'casual'
            ].includes(profile.voice)
        ) {
            error(characterId + ' · проверьте имя, аватар и голос');
            continue;
        }
        if (
            !isStringList(profile.contacts) ||
            profile.contacts.some(
                (contactId) => contactId === characterId || !exists(config.people, contactId),
            )
        ) {
            error(characterId + ' · неверные контакты');
        }
        if (
            !isStringList(profile.knowledge) ||
            profile.knowledge.some((factId) => !exists(config.facts, factId))
        ) {
            error(characterId + ' · неверные знания');
        }
        if (
            !Array.isArray(profile.memories) ||
            profile.memories.some(
                (memory) =>
                    !isRecord(memory) ||
                    !exists(config.people, memory.peer) ||
                    !isText(memory.kind),
            )
        ) {
            error(characterId + ' · неверные воспоминания');
        }
        if (!isRecord(profile.traits)) {
            error(characterId + ' · нужны характеристики');
        } else {
            for (const trait of [
                'curiosity',
                'sociability',
                'patience'
            ] as const) {
                if (!isInRange(profile.traits[trait], 0, 100)) {
                    error(characterId + ' · ' + trait + ' вне 0–100');
                }
            }
        }
        validateRelations(config, characterId, profile.relations, error);
        if (
            profile.phrases !== undefined &&
            (!isRecord(profile.phrases) ||
                Object.entries(profile.phrases).some(
                    ([
                        key,
                        text
                    ]) =>
                        !characterPhraseKeys.some((allowedKey) => allowedKey === key) ||
                        !isText(text),
                ))
        ) {
            error(characterId + ' · проверьте индивидуальные фразы');
        }
    }
}
function validateRelations(
    config: GameConfig,
    characterId: string,
    relations: unknown,
    error: Report,
) {
    if (!isRecord(relations)) {
        error(characterId + ' · нужен словарь отношений');
        return;
    }
    for (const [
        peerId,
        values
    ] of Object.entries(relations)) {
        const validPeer = peerId !== characterId && exists(config.people, peerId);
        const validNumbers =
            isRecord(values) &&
            Object.entries(values).every(
                ([
                    field,
                    value
                ]) => relationFields.includes(field) && isInRange(value, 0, 100),
            );
        if (!validPeer || !validNumbers) {
            error(characterId + ' · неверные отношения ' + peerId);
        }
    }
}
function validateFacts(config: GameConfig, error: Report) {
    for (const [
        factId,
        fact
    ] of Object.entries(config.facts)) {
        if (
            !isRecord(fact) ||
            !isText(fact.text) ||
            !isText(fact.topic) ||
            !isInRange(fact.version, 0, 1e6)
        ) {
            error(factId + ' · проверьте новость и версию');
            continue;
        }
        if (fact.rumorVariant !== undefined) {
            const variant =
                exists(config.facts, fact.rumorVariant) && config.facts[fact.rumorVariant];
            if (!variant || variant.topic !== fact.topic) {
                error(factId + ' · пересказ должен иметь ту же тему');
            }
        }
        if (fact.expiresAt !== undefined && !isInRange(fact.expiresAt, 1, 1e9)) {
            error(factId + ' · неверный срок новости');
        }
    }
}
function validateSocialSettings(config: GameConfig, scenario: ScenarioRules, error: Report) {
    const phraseOverrides = config.phrases;
    if (phraseOverrides !== undefined) {
        if (!isRecord(phraseOverrides)) {
            error('Фразы · ожидается объект');
        } else {
            for (const exchange of [
                phraseOverrides.help,
                phraseOverrides.befriend
            ]) {
                if (
                    exchange !== undefined &&
                    (!isRecord(exchange) || !isText(exchange.message) || !isText(exchange.answer))
                ) {
                    error('Фразы · ожидаются вопрос и ответ');
                }
            }
            if (
                phraseOverrides.formalQuestion !== undefined &&
                !isText(phraseOverrides.formalQuestion)
            ) {
                error('Фразы · проверьте вопрос');
            }
            const topicForms = phraseOverrides.topicForms;
            if (
                topicForms !== undefined &&
                (!isRecord(topicForms) ||
                    Object.values(topicForms).some(
                        (form) => !isRecord(form) || !isText(form.with) || !isText(form.about),
                    ))
            ) {
                error('Фразы · у темы нужны формы «с» и «по»');
            }
        }
    }
    for (const [
        action,
        weight
    ] of Object.entries(config.social)) {
        if (!acts.some((kind) => kind === action) || !isInRange(weight, 0, 100)) {
            error(action + ' · неверный вес или тип действия');
        }
    }
    if (config.socialWhen === undefined) {
        return;
    }
    if (!isRecord(config.socialWhen)) {
        error('Условия автономии · ожидается словарь');
        return;
    }
    for (const [
        action,
        conditions
    ] of Object.entries(config.socialWhen)) {
        if (!acts.some((kind) => kind === action) || !isRecord(conditions)) {
            error(action + ' · неверное условие автономии');
        } else {
            validateConditions(config, conditions, scenario, (message) =>
                error(action + ' · ' + message),
            );
        }
    }
}
function validateDialogues(config: GameConfig, scenario: ScenarioRules, error: Report) {
    for (const [
        dialogueId,
        dialogue
    ] of Object.entries(config.nodes)) {
        const report: Report = (message) => error(dialogueId + ' · ' + message);
        if (
            !isRecord(dialogue) ||
            !isText(dialogue.text) ||
            !isStringList(dialogue.next) ||
            !isRecord(dialogue.when) ||
            !isRecord(dialogue.effects)
        ) {
            report('неполная реплика');
            continue;
        }
        if (
            !isText(dialogue.theme) ||
            typeof dialogue.root !== 'boolean' ||
            (dialogue.repeat !== undefined && typeof dialogue.repeat !== 'boolean') ||
            (dialogue.priority !== undefined && !isInRange(dialogue.priority, -1000, 1000))
        ) {
            report('проверьте настройки реплики');
        }
        if (
            !exists(config.people, dialogue.from) ||
            !exists(config.people, dialogue.to) ||
            dialogue.from === dialogue.to
        ) {
            report('неверные роли');
        }
        for (const replyId of dialogue.next) {
            const reply = exists(config.nodes, replyId) && config.nodes[replyId];
            if (!reply || reply.from !== dialogue.to || reply.to !== dialogue.from) {
                report('переход к ' + replyId + ' нарушает порядок разговора или узел отсутствует');
            }
        }
        let validFields = true;
        const reportField: Report = (message) => {
            validFields = false;
            report(message);
        };
        validateConditions(config, dialogue.when, scenario, reportField);
        validateEffects(config, dialogue.effects, dialogue.to, scenario, reportField);
        for (const part of parseMessage(dialogue.text)) {
            if (part.type !== 'message') {
                continue;
            }
            for (const target of [part.effects?.block, part.effects?.unblock]) {
                if (typeof target === 'string' &&
                    (!exists(config.people, target) || target === dialogue.from)) {
                    reportField('неверный адресат блокировки: ' + target);
                }
            }
            if (part.effects?.contact) {
                validateEffects(
                    config,
                    {
                        contact: part.effects.contact,
                    },
                    dialogue.to,
                    scenario,
                    reportField,
                );
            }
        }
        if (validFields) {
            for (const message of scenario.validateMessage?.(dialogue) ?? []) {
                report(message);
            }
        }
    }
}
function validateConditions(
    config: GameConfig,
    conditions: Record<string, unknown>,
    scenario: ScenarioRules,
    error: Report,
) {
    for (const [
        field,
        value
    ] of Object.entries(conditions)) {
        if (value === undefined || (field === 'relationshipOf' && value === 'recipient')) {
            continue;
        }
        if (field === 'requires') {
            if (!validPredicate(config, scenario, value)) {
                error('неверное выражение requires');
            }
            continue;
        }
        const isRelation = relationFields.includes(field) || field === 'maxTrust' || field === 'maxRespect';
        if (isRelation) {
            if (!isInRange(value, 0, 100)) {
                error('неверный порог ' + field);
            }
        } else {
            const knownField =
                conditionFields.includes(field) || scenario.conditionFields?.includes(field);
            if (
                !knownField ||
                !isText(value) ||
                (field === 'knows' && !exists(config.facts, value))
            ) {
                error('неверное условие ' + field);
            }
        }
    }
    if (
        typeof conditions.trust === 'number' &&
        typeof conditions.maxTrust === 'number' &&
        conditions.trust > conditions.maxTrust
    ) {
        error('противоречивые пороги доверия');
    }
}
function validPredicate(config: GameConfig, scenario: ScenarioRules, value: unknown): boolean {
    if (!isRecord(value)) return false;
    const keys = Object.keys(value);
    const only = (...allowed: string[]) => keys.every((key) => allowed.includes(key));
    const ticks = (field: unknown) => typeof field === 'number' && Number.isSafeInteger(field) && field >= 0;
    const intent = (field: unknown) => typeof field === 'string' && socialIntents.some((item) => item === field);
    const by = value.by === undefined || value.by === 'sender' || value.by === 'recipient';
    const peer = value.peer === undefined || exists(config.people, value.peer);
    if ('all' in value || 'any' in value) {
        const [, children] = Object.entries(value)[0];
        return keys.length === 1 && Array.isArray(children) && children.length > 0 &&
            children.every((child) => validPredicate(config, scenario, child));
    }
    if ('not' in value) return only('not') && validPredicate(config, scenario, value.not);
    if ('completed' in value) {
        return only('completed', 'peer') && peer && isText(value.completed) &&
            Object.entries(config.nodes).some(([id, node]) =>
                node?.root && (id === value.completed || node.dialogueGroup === value.completed));
    }
    if ('visited' in value) return only('visited', 'peer') && peer && exists(config.nodes, value.visited);
    if ('respect' in value) return only('respect', 'max', 'by') && by && isInRange(value.respect, 0, 100) &&
        (value.max === undefined || isInRange(value.max, value.respect, 100));
    if ('contact' in value) return only('contact', 'by') && by && exists(config.people, value.contact);
    if ('toy' in value) return only('toy', 'by') && by && isText(value.toy) && scenario.knowsToy?.(value.toy) === true;
    if ('phase' in value) return only('phase') && ['new', 'open', 'awaiting', 'closed', 'story'].some(x => x === value.phase);
    if ('previous' in value) return only('previous', 'by') && by && intent(value.previous);
    if ('event' in value) return only('event', 'peer') && peer && isText(value.event);
    if ('tick' in value) return only('tick') && ticks(value.tick);
    if ('sinceMessage' in value) return only('sinceMessage') && ticks(value.sinceMessage);
    return only('cooldown', 'ticks') && intent(value.cooldown) && ticks(value.ticks);
}
function validateEffects(
    config: GameConfig,
    effects: Record<string, unknown>,
    recipientId: string,
    scenario: ScenarioRules,
    error: Report,
) {
    for (const [
        field,
        value
    ] of Object.entries(effects)) {
        if (value === undefined) {
            continue;
        }
        if (relationFields.includes(field)) {
            if (!isInRange(value, -100, 100)) {
                error('неверное изменение ' + field);
            }
        } else {
            const knownField =
                effectFields.includes(field) || scenario.effectFields?.includes(field);
            const invalidContact =
                field === 'contact' && (!exists(config.people, value) || value === recipientId);
            const invalidFact = field === 'fact' && !exists(config.facts, value);
            if (!knownField || !isText(value) || invalidContact || invalidFact) {
                error('неверный эффект ' + field);
            }
        }
    }
}
export function getReachableDialogues(config: GameConfig, onCycle?: Report) {
    const roots = Object.keys(config.nodes).filter((dialogueId) => config.nodes[dialogueId].root);
    if (config.opening) {
        roots.unshift(config.opening);
    }
    const visited = new Set<string>();
    const currentBranch = new Set<string>();
    for (const rootId of roots) {
        const stack = [
            {
                id: rootId,
                exit: false,
            },
        ];
        while (stack.length) {
            const step = stack.pop()!;
            if (step.exit) {
                currentBranch.delete(step.id);
                continue;
            }
            if (currentBranch.has(step.id)) {
                onCycle?.(step.id);
                continue;
            }
            if (visited.has(step.id)) {
                continue;
            }
            visited.add(step.id);
            currentBranch.add(step.id);
            stack.push({
                id: step.id,
                exit: true,
            });
            const replies = config.nodes[step.id].next;
            for (let index = replies.length - 1; index >= 0; index--) {
                stack.push({
                    id: replies[index],
                    exit: false,
                });
            }
        }
    }
    return visited;
}
function validateDialogueGraph(config: GameConfig, warn: Report) {
    const visited = getReachableDialogues(config, (id) => warn(id + ' · цикл переходов'));
    for (const [
        dialogueId,
        dialogue
    ] of Object.entries(config.nodes)) {
        if (!visited.has(dialogueId)) {
            warn(dialogueId + ' · нет входа из игры');
        }
        const singleUseInitiative = dialogue.root && !dialogue.repeat && dialogue.next.length;
        if (
            singleUseInitiative &&
            dialogue.next.every((replyId) =>
                Object.values(config.nodes[replyId].when).some((value) => value !== undefined),
            )
        ) {
            warn(dialogueId + ' · все ответы одноразовой инициативы зависят от условий');
        }
    }
}
