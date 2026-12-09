import { bound } from './models/character.ts';
import type { CharacterState, Relation } from './models/character.ts';
export class Character {
    readonly id: string;
    readonly state: CharacterState;
    constructor(id: string, state: CharacterState) {
        this.id = id;
        this.state = state;
    }
    addContact(contactId: string) {
        if (!this.state.contacts.includes(contactId)) {
            this.state.contacts.push(contactId);
        }
    }
    changeRelations(characterId: string, changes: Partial<Relation>) {
        const relations = this.state.relations[characterId];
        for (const field of [
            'respect',
            'trust',
            'affinity'
        ] as const) {
            relations[field] = bound(relations[field] + (changes[field] ?? 0));
        }
        this.state.mood = bound(this.state.mood + (changes.affinity ?? 0));
    }
    remember(peerId: string, kind: string, tick: number) {
        this.state.memory.push({
            kind,
            peer: peerId,
            tick,
        });
    }
    delayUntil(tick: number) {
        this.state.ready = Math.max(this.state.ready, tick);
    }
}
