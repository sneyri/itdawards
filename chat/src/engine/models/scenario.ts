import type { DialogueLine } from './dialogue.ts';
import type { GameState } from '../state/game-state.ts';
export interface ScenarioRules {
    buildPairDialogues?(from: string, to: string): Record<string, DialogueLine>;
    conditionFields?: readonly string[];
    effectFields?: readonly string[];
    checkMessage?(state: GameState, dialogue: DialogueLine): string;
    applyMessage?(state: GameState, dialogue: DialogueLine): void;
    validateMessage?(dialogue: DialogueLine): string[];
    hasToy?(state: GameState, actor: string, toy: string): boolean;
    knowsToy?(toy: string): boolean;
    matchesPreviousConfig?(previousConfig: unknown): boolean;
    restoreProgress?(previousState: GameState): void;
}
