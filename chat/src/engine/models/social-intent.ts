export const socialIntents = [
    'greet', 'status-question', 'status-answer', 'identify', 'identity', 'decline-identity', 'farewell',
    'thank', 'acknowledge', 'offend', 'react-to-offense', 'apologize', 'reconcile',
    'wait', 'resume', 'ask-about-person', 'opinion',
    'introduce-contact', 'share-news', 'ask-news', 'help', 'dispute',
] as const;

export type SocialIntent = typeof socialIntents[number];
export type SocialBehavior = 'warm' | 'neutral' | 'firm' | 'ignore' | 'block';
