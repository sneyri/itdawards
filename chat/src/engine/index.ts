import { inspect } from './validate.ts';
import { Character } from './character.ts';
import type { GameConfig } from './models/game-config.ts';
import type { ScenarioRules } from './models/scenario.ts';
import { runNpcTurns } from './npc/turn.ts';
import { DialogueManager } from './dialogues/conversation.ts';
import { PlayerChoices } from './dialogues/player-choices.ts';
import { expireFacts, loadState, pairKey } from './state/game-state.ts';
import type { GameState } from './state/game-state.ts';

export interface EngineOptions {
    seed?: number;
    saved?: string;
    start?: number;
    scenario?: ScenarioRules;
}

export class GameEngine {
    readonly state: GameState;
    private readonly characters: Record<string, Character> = {};
    private readonly dialogueManager: DialogueManager;
    private readonly playerChoices: PlayerChoices;
    private readonly saveSignature: string;

    private readonly config: GameConfig;

    constructor(config: GameConfig, options: EngineOptions = {}) {
        this.config = config;
        const { seed = 1, saved, start = Date.now(), scenario = {} } = options;
        const errors = inspect(config, scenario).filter((issue) => issue.level === 'error');
        if (errors.length) {
            throw Error('Некорректная конфигурация: ' + errors.map((issue) => issue.message).join('\n'));
        }

        this.state = loadState(config, seed, start, scenario, saved);
        scenario.restoreProgress?.(this.state);
        this.saveSignature = JSON.stringify(config);

        for (const [characterId, characterState] of Object.entries(this.state.actors)) {
            this.characters[characterId] = new Character(characterId, characterState);
        }

        this.dialogueManager = new DialogueManager(config, this.state, this.characters, scenario);
        this.playerChoices = new PlayerChoices(config, this.state, this.dialogueManager);
        if (!saved && config.opening) {
            this.dialogueManager.sendMessage(config.opening);
        }
    }

    tick() {
        this.state.tick++;
        expireFacts(this.config, this.state);
        this.dialogueManager.advanceConversations();
        if (this.state.tick % 5 === 0) {
            this.dialogueManager.removeFinishedReplies();
            runNpcTurns(this.config, this.state, this.characters, this.dialogueManager);
        }
    }

    chat(peerId: string) {
        return this.dialogueManager.getConversation(this.config.player, peerId);
    }

    history(peerId: string) {
        return this.state.logs[pairKey(this.config.player, peerId)] ?? [];
    }

    choices(peerId: string, page = 0) {
        return this.playerChoices.getChoices(peerId, page);
    }

    choose(peerId: string, choiceId: string, revision: number, page = 0) {
        return this.playerChoices.choose(peerId, choiceId, revision, page);
    }

    reason(dialogueId: string) {
        return this.dialogueManager.getBlockedReason(dialogueId);
    }

    ignore(peerId: string) {
        this.dialogueManager.ignore(peerId);
    }

    save() {
        return JSON.stringify({ format: 1, signature: this.saveSignature, state: this.state });
    }
}

export function createEngine(config: GameConfig, options?: EngineOptions) {
    return new GameEngine(config, options);
}
