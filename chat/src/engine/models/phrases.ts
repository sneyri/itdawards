export interface PhraseOverrides {
    help?: { message: string; answer: string }
    befriend?: { message: string; answer: string }
    formalQuestion?: string
    topicForms?: Record<string, { with: string; about: string }>
}
