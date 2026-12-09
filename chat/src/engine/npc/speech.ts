import { phrases } from '../../content/phrases/social.ts';
import type { GameConfig } from '../models/game-config.ts';
import type { CharacterPhraseKey } from '../models/phrases.ts';
type PhraseSlots = Record<string, string>;
export function getPhrase(
    config: GameConfig,
    characterId: string,
    key: CharacterPhraseKey,
    slots: PhraseSlots = {},
): string {
    const custom = config.people[characterId].phrases?.[key];
    if (custom) {
        return custom.replace(/\{([a-zA-Z]+)\}/g, (token, name: string) => slots[name] ?? token);
    }
    if (config.authoredSocialOnly) {
        return '';
    }
    switch (key) {
        case 'helpRequest':
            return (config.phrases?.help ?? phrases.help).message;
        case 'helpAnswer':
            return (config.phrases?.help ?? phrases.help).answer;
        case 'befriend':
            return (config.phrases?.befriend ?? phrases.befriend).message;
        case 'befriendAnswer':
            return (config.phrases?.befriend ?? phrases.befriend).answer;
        case 'introduction':
            return phrases.introduce(slots.name);
        case 'introductionThanks':
            return phrases.introduceThanks;
        case 'dispute':
            return phrases.dispute.message;
        case 'disputeAnswer':
            return phrases.dispute.answer;
        case 'repair':
            return phrases.repair.message;
        case 'repairAnswer':
            return phrases.repair.answer;
        case 'newsThanks':
            return phrases.newsThanks;
        case 'noNews':
            return phrases.noNews;
        case 'tired':
            return phrases.tired;
        case 'defer':
            return phrases.defer;
        default:
            return '';
    }
}
export function getQuestion(
    config: GameConfig,
    speakerId: string,
    topic: string | undefined,
    turn: number,
) {
    const voice = config.people[speakerId].voice;
    if (!topic) {
        const custom = getPhrase(config, speakerId, 'question');
        if (custom) {
            return custom;
        }
        if (config.authoredSocialOnly) {
            return '';
        }
        return (
            (voice === 'formal' && config.phrases?.formalQuestion) ||
            phrases.question.general[voice]
        );
    }
    const custom = getPhrase(config, speakerId, 'topicQuestion', {
        topic,
    });
    if (custom) {
        return custom;
    }
    if (config.authoredSocialOnly) {
        return '';
    }
    const forms = config.phrases?.topicForms?.[topic];
    if (!forms) {
        return phrases.question.unknownTopic(topic);
    }
    if (voice === 'formal') {
        return phrases.question.formal + forms.about + '?';
    }
    const variants = phrases.question.casual;
    return variants[turn % variants.length] + forms.with + '?';
}
export function getNewsReport(
    config: GameConfig,
    speakerId: string,
    factId: string,
    firsthand: boolean,
    turn: number,
) {
    const fact = config.facts[factId];
    const custom = getPhrase(config, speakerId, firsthand ? 'newsReport' : 'rumorReport', {
        fact: fact.text,
        topic: fact.topic,
    });
    if (custom) {
        return custom;
    }
    if (config.authoredSocialOnly) {
        return '';
    }
    const voice = config.people[speakerId].voice;
    const variants = (firsthand ? phrases.report.firsthand : phrases.report.retold)[voice];
    return variants[turn % variants.length] + ': ' + fact.text + '.';
}
