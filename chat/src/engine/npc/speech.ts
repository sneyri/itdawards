import { phrases } from '../../content/phrases/social.ts'
import type { CharacterProfile } from '../models/character.ts'
import type { GameConfig } from '../models/game-config.ts'

export function question(
    config: GameConfig,
    voice: CharacterProfile['voice'],
    topic: string | undefined,
    turn: number,
) {
    if (!topic)
        return (voice === 'formal' && config.phrases?.formalQuestion) || phrases.question.general[voice]
    const forms = config.phrases?.topicForms?.[topic]
    if (!forms) return phrases.question.unknownTopic(topic)
    if (voice === 'formal') return phrases.question.formal + forms.about + '?'
    return phrases.question.casual[turn % phrases.question.casual.length] + forms.with + '?'
}

export function report(
    config: GameConfig,
    voice: CharacterProfile['voice'],
    factId: string,
    firsthand: boolean,
    turn: number,
) {
    const variants = (firsthand ? phrases.report.firsthand : phrases.report.retold)[voice]
    return variants[turn % variants.length] + ': ' + config.facts[factId].text + '.'
}
