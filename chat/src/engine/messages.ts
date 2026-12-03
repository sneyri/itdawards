import type { Dialogue, Message } from './types.ts'

export const defaultTheme = 'casual'

export function createMessage(dialogue: Dialogue, nested = false): Message {
    return {
        text: dialogue.text,
        speaker: dialogue.speaker,
        theme: dialogue.theme ?? (nested ? undefined : defaultTheme),
        respect: dialogue.respect ?? 0,
        threshold: dialogue.threshold ?? 0,
        actions: { ...dialogue.actions },
        replies: (dialogue.replies ?? []).map(reply => createMessage(reply, true)),
        sent: []
    }
}
