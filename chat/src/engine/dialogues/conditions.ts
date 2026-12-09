import { contextFor, pairKey } from '../state/game-state.ts';
import { bound } from '../models/character.ts';
import type { Condition, DialogueLine } from '../models/dialogue.ts';
import type { GameConfig } from '../models/game-config.ts';
import type { ScenarioRules } from '../models/scenario.ts';
import type { GameState } from '../state/game-state.ts';
import { parseMessage } from './message-format.ts';
export function getUnavailableReason(
    config: GameConfig,
    state: GameState,
    dialogue: DialogueLine,
    scenario: ScenarioRules,
    previousDialogue?: DialogueLine,
    previousId?: string,
): string {
    if (state.blocked?.[pairKey(dialogue.from, dialogue.to)]) {
        return 'Переписка заблокирована';
    }
    const sender = state.actors[dialogue.from];
    const recipient = state.actors[dialogue.to];
    const { when: conditions, effects } = dialogue;
    const checkRecipient = conditions.relationshipOf === 'recipient';
    const relations = checkRecipient
        ? recipient.relations[dialogue.from]
        : sender.relations[dialogue.to];
    // При проверке следующего ответа учитываем отношения, которые изменит текущая реплика.
    const pendingChanges = checkRecipient ? undefined : previousDialogue?.effects;
    const trust = bound(relations.trust + (pendingChanges?.trust ?? 0));
    const respect = bound(relations.respect + (pendingChanges?.respect ?? 0));
    const affinity = bound(relations.affinity + (pendingChanges?.affinity ?? 0));
    if (conditions.requires && !matches(conditions.requires)) {
        return 'Не выполнены условия диалога';
    }
    if (
        trust < (conditions.trust ?? 0) ||
        trust > (conditions.maxTrust ?? 100) ||
        respect < (conditions.respect ?? 0) ||
        respect > (conditions.maxRespect ?? 100) ||
        affinity < (conditions.affinity ?? 0)
    ) {
        return 'Отношения';
    }
    if (conditions.knows && previousDialogue?.effects.fact !== conditions.knows) {
        const knowsFact = Object.values(sender.beliefs).some(
            (belief) => belief.fact === conditions.knows,
        );
        if (!knowsFact) {
            return 'Нет знания';
        }
    }
    if (conditions.remembers && previousDialogue?.effects.memory !== conditions.remembers) {
        const remembersPeer = sender.memory.some(
            (memory) => memory.kind === conditions.remembers && memory.peer === dialogue.to,
        );
        if (!remembersPeer) {
            return 'Нет воспоминания';
        }
    }
    const scenarioReason = scenario.checkMessage?.(state, dialogue);
    if (scenarioReason) {
        return scenarioReason;
    }
    if (effects.contact) {
        const hasContact =
            sender.contacts.includes(effects.contact) ||
            previousDialogue?.effects.contact === effects.contact;
        const canReceiveContact =
            effects.contact !== dialogue.to && !recipient.contacts.includes(effects.contact);
        if (!hasContact || !canReceiveContact) {
            return 'Контакт недоступен';
        }
    }
    if (effects.fact && previousDialogue?.effects.fact !== effects.fact) {
        const canShareFact = Object.values(sender.beliefs).some((belief) => {
            const isExactFact = belief.fact === effects.fact;
            const isRumorVariant =
                belief.source !== dialogue.from &&
                config.facts[belief.fact].rumorVariant === effects.fact;
            return isExactFact || isRumorVariant;
        });
        if (!canShareFact) {
            return 'Источник не знает факта';
        }
    }
    return '';

    function matches(condition: Condition): boolean {
        if ('all' in condition) return condition.all.every(matches);
        if ('any' in condition) return condition.any.some(matches);
        if ('not' in condition) return !matches(condition.not);
        const key = pairKey(dialogue.from, dialogue.to);
        const context = contextFor(state, key);
        const byRecipient = 'by' in condition && condition.by === 'recipient';
        const actorId = byRecipient ? dialogue.to : dialogue.from;
        const otherId = byRecipient ? dialogue.from : dialogue.to;
        const historyKey = 'peer' in condition && condition.peer
            ? pairKey(dialogue.from, condition.peer) : key;
        if ('completed' in condition) {
            const group = config.nodes[condition.completed]?.dialogueGroup ?? condition.completed;
            return state.dialogues?.[historyKey]?.[group] === 'complete';
        }
        if ('visited' in condition) {
            return (historyKey === key && condition.visited === previousId) ||
                state.visited?.[historyKey]?.[condition.visited] === true;
        }
        if ('respect' in condition) {
            const value = bound(state.actors[actorId].relations[otherId].respect +
                (previousDialogue?.to === actorId ? previousDialogue.effects.respect ?? 0 : 0));
            return value >= condition.respect && value <= (condition.max ?? 100);
        }
        if ('contact' in condition) {
            return state.actors[actorId].contacts.includes(condition.contact) ||
                (previousDialogue?.to === actorId && (
                    previousDialogue.effects.contact === condition.contact ||
                    parseMessage(previousDialogue.text).some((part) => part.type === 'message' &&
                        (part.effects?.contact === condition.contact ||
                            (part.text && previousDialogue.from === condition.contact)))
                ));
        }
        if ('toy' in condition) {
            return scenario.hasToy?.(state, actorId, condition.toy) === true ||
                (previousDialogue?.to === actorId && (
                    previousDialogue.effects.toy === condition.toy ||
                    parseMessage(previousDialogue.text).some((part) =>
                        part.type === 'message' && part.effects?.toy === condition.toy)
                ));
        }
        if ('phase' in condition) {
            const phase = previousDialogue
                ? previousDialogue.intent ? 'awaiting' : 'story'
                : context.phase;
            return phase === condition.phase;
        }
        if ('previous' in condition) {
            const intent = previousDialogue?.intent ?? context.lastIntent;
            const author = previousDialogue?.intent ? previousDialogue.from : context.lastAuthor;
            return intent === condition.previous && (!condition.by || author === actorId);
        }
        if ('event' in condition) {
            return (historyKey === key && previousDialogue?.effects.event === condition.event) ||
                Object.hasOwn(state.occurred?.[historyKey] ?? {}, condition.event) ||
                (!condition.peer && Object.values(state.occurred ?? {}).some((events) =>
                    Object.hasOwn(events, condition.event)));
        }
        if ('tick' in condition) return state.tick >= condition.tick;
        if ('sinceMessage' in condition) {
            return context.lastMessage !== undefined && state.tick - context.lastMessage >= condition.sinceMessage;
        }
        if ('cooldown' in condition) {
            const last = context.lastIntentAt[condition.cooldown];
            return last === undefined || state.tick - last >= condition.ticks;
        }
        return false;
    }
}
