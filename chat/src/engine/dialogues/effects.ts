import type { Character } from '../character.ts';
import type { DialogueLine } from '../models/dialogue.ts';
import type { GameConfig } from '../models/game-config.ts';
import { note, pairKey } from '../state/game-state.ts';
import type { GameState } from '../state/game-state.ts';
export function applyEffects(
    config: GameConfig,
    state: GameState,
    dialogue: DialogueLine,
    sender: Character,
    recipient: Character,
) {
    const effects = dialogue.effects;
    recipient.changeRelations(sender.id, effects);
    if (effects.event) {
        const key = pairKey(sender.id, recipient.id);
        ((state.occurred ??= {})[key] ??= {})[effects.event] = state.tick;
    }
    if (effects.contact) {
        recipient.addContact(effects.contact);
        recipient.remember(sender.id, 'знакомство: ' + effects.contact, state.tick);
        sender.remember(recipient.id, 'представил ' + effects.contact, state.tick);
    }
    if (effects.memory) {
        recipient.remember(sender.id, effects.memory, state.tick);
        if (effects.memory === 'помирились') {
            sender.remember(recipient.id, effects.memory, state.tick);
        }
    }
    if (effects.fact) {
        shareFact(config, state, sender, recipient, effects.fact);
    }
}
function shareFact(
    config: GameConfig,
    state: GameState,
    sender: Character,
    recipient: Character,
    factId: string,
) {
    const fact = config.facts[factId];
    const previousBelief = recipient.state.beliefs[fact.topic];
    if (!previousBelief || config.facts[previousBelief.fact].version < fact.version) {
        recipient.state.beliefs[fact.topic] = {
            fact: factId,
            origin: sender.state.beliefs[fact.topic].origin,
            source: sender.id,
            tick: state.tick,
        };
        note(state, recipient.id + ' узнал от ' + sender.id + ': ' + fact.text);
    }
    sender.remember(recipient.id, 'рассказал ' + factId, state.tick);
}
