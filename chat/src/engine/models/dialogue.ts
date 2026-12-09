import type { SocialBehavior, SocialIntent } from './social-intent.ts';

export type TalkPhase = 'new' | 'open' | 'awaiting' | 'closed' | 'story';
export type Condition =
    | { all: Condition[] }
    | { any: Condition[] }
    | { not: Condition }
    | { completed: string; peer?: string }
    | { visited: string; peer?: string }
    | { respect: number; max?: number; by?: 'sender' | 'recipient' }
    | { contact: string; by?: 'sender' | 'recipient' }
    | { toy: string; by?: 'sender' | 'recipient' }
    | { phase: TalkPhase }
    | { previous: SocialIntent; by?: 'sender' | 'recipient' }
    | { event: string; peer?: string }
    | { tick: number }
    | { sinceMessage: number }
    | { cooldown: SocialIntent; ticks: number };

export interface Conditions {
    requires?: Condition;
    relationshipOf?: 'recipient';
    trust?: number;
    respect?: number;
    maxRespect?: number;
    affinity?: number;
    maxTrust?: number;
    knows?: string;
    remembers?: string;
}
export interface Effects {
    event?: string;
    respect?: number;
    trust?: number;
    affinity?: number;
    contact?: string;
    memory?: string;
    fact?: string;
}
export interface Discussion {
    topic: string;
    question?: boolean;
    version?: number;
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
    socialIntent?: string;
    intent?: SocialIntent;
    behavior?: SocialBehavior;
    discussion?: Discussion;
    recommendContact?: string;
    endsConversation?: boolean;
    dialogueGroup?: string;
}
export function line(
    from: string,
    to: string,
    text: string,
    extra: Partial<DialogueLine> = {},
): DialogueLine {
    return {
        from,
        to,
        text,
        theme: 'casual',
        root: false,
        next: [],
        when: {},
        effects: {},
        ...extra,
    };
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
    socialIntent?: string;
    intent?: SocialIntent;
    replies?: readonly (DialogueText | string)[];
}
export type DialogueCatalog = Record<
    string,
    DialogueText & {
        from?: string;
        root?: boolean;
        dialogueGroup?: string;
    }
>;
