export interface PhraseOverrides {
    help?: {
        message: string;
        answer: string;
    };
    befriend?: {
        message: string;
        answer: string;
    };
    formalQuestion?: string;
    topicForms?: Record<
        string,
        {
            with: string;
            about: string;
        }
    >;
}
export const characterPhraseKeys = [
    'greeting',
    'question',
    'topicQuestion',
    'newsReport',
    'rumorReport',
    'newsThanks',
    'noNews',
    'helpRequest',
    'helpAnswer',
    'dispute',
    'disputeAnswer',
    'repair',
    'repairAnswer',
    'introduction',
    'introductionThanks',
    'befriend',
    'befriendAnswer',
    'tired',
    'defer',
    'relationImproved',
    'relationWorsened',
] as const;
export type CharacterPhraseKey = (typeof characterPhraseKeys)[number];
export type CharacterPhrases = Partial<Record<CharacterPhraseKey, string>>;
