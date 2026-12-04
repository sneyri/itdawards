import type { DialogueLine } from './dialogue.ts';
import type { GameState } from '../state/game-state.ts';

export interface ScenarioRules {
    conditionFields?: readonly string[];
    effectFields?: readonly string[];
    checkMessage?(state: GameState, dialogue: DialogueLine): string;
    applyMessage?(state: GameState, dialogue: DialogueLine): void;
    validateMessage?(dialogue: DialogueLine): string[];
    matchesPreviousConfig?(previousConfig: unknown): boolean;
    restoreProgress?(previousState: GameState): void;
}
