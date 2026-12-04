import { bound } from '../models/character.ts';
import type { DialogueLine } from '../models/dialogue.ts';
import type { GameConfig } from '../models/game-config.ts';
import type { ScenarioRules } from '../models/scenario.ts';
import type { GameState } from '../state/game-state.ts';

export function getUnavailableReason(
    config: GameConfig,
    state: GameState,
    dialogue: DialogueLine,
    scenario: ScenarioRules,
    previousDialogue?: DialogueLine,
): string {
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
    if (
        trust < (conditions.trust ?? 0) ||
        trust > (conditions.maxTrust ?? 100) ||
        respect < (conditions.respect ?? 0) ||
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
}
