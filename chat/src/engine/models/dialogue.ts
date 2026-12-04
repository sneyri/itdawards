export interface Conditions {
    relationshipOf?: 'recipient';
    trust?: number;
    respect?: number;
    affinity?: number;
    maxTrust?: number;
    knows?: string;
    remembers?: string;
}
export interface Effects {
    respect?: number;
    trust?: number;
    affinity?: number;
    contact?: string;
    memory?: string;
    fact?: string;
}
export interface DialogueLine {
    from: string;
    to: string;
    text: string;
    theme: string;
    root: boolean;
    next: string[];
    when: Conditions;
    effects: Effects;
    repeat?: boolean;
    priority?: number;
}
export function line(
    from: string,
    to: string,
    text: string,
    extra: Partial<DialogueLine> = {},
): DialogueLine {
    return { from, to, text, theme: 'casual', root: false, next: [], when: {}, effects: {}, ...extra };
}

// Файл описывает входящие сообщения. Во вложенном ответе участники меняются ролями.
export interface DialogueText {
    id?: string;
    text: string;
    theme?: string;
    when?: Conditions;
    effects?: Effects;
    repeat?: boolean;
    priority?: number;
    replies?: readonly (DialogueText | string)[];
}
export type DialogueCatalog = Record<string, DialogueText & { from?: string; root?: boolean }>;
