import { phrases } from '../../content/phrases/social.ts'
import type { GameState } from '../state/game-state.ts'
import { question, report } from './speech.ts'
import { line } from '../models/dialogue.ts'
import { acts } from '../models/game-config.ts'
import type { CharacterState } from '../models/character.ts'
import type { DialogueLine } from '../models/dialogue.ts'
import type { GameConfig, Intent } from '../models/game-config.ts'

export interface Exchange {
    kind: Intent
    score: number
    reason: string
    first: DialogueLine
    replies: DialogueLine[]
}
export function proposals(
    config: GameConfig,
    actors: Record<string, CharacterState>,
    from: string,
    to: string,
    tick: number,
): Exchange[] {
    const me = actors[from],
        other = actors[to],
        profile = config.people[from],
        traits = profile.traits
    const rel = me.relations[to],
        last = me.memory.filter((m) => m.peer === to)
    const recent = (kind: string) => last.some((m) => m.kind === kind && tick - m.tick < 180)
    const offers: Exchange[] = []
    function offer(
        kind: Intent,
        weight: number,
        reason: string,
        text: string,
        response: string,
        effects: DialogueLine['effects'] = {},
        replyEffects: DialogueLine['effects'] = {},
    ) {
        if (config.social[kind] === undefined || recent(kind)) return
        offers.push({
            kind,
            reason,
            score: config.social[kind]! + weight,
            first: line(from, to, text, {
                effects,
                theme: phrases.theme,
                when: config.socialWhen?.[kind] ?? {},
            }),
            replies: [line(to, from, response, { effects: replyEffects })],
        })
    }
    const newFor = (who: CharacterState, fact: string, peer: string) =>
        !who.memory.some((m) => m.kind === 'рассказал ' + fact && m.peer === peer)
    const relevant = Object.values(me.beliefs).at(-1)
    const topic = relevant ? config.facts[relevant.fact].topic : undefined
    for (const belief of Object.values(me.beliefs)) {
        const fact = config.facts[belief.fact]
        if (last.some((m) => m.kind === 'рассказал ' + belief.fact)) continue
        const shared =
            belief.source !== from && fact.rumorVariant && rel.trust < 45
                ? fact.rumorVariant
                : belief.fact
        if (!newFor(me, shared, to)) continue
        offer(
            'news',
            traits.sociability / 4,
            'новость по теме «' + fact.topic + '»',
            report(config, profile.voice, shared, belief.source === from, last.length),
            phrases.newsThanks,
            { fact: shared },
            { affinity: 2 },
        )
    }
    const known = Object.values(other.beliefs).find(
        (b) => (!topic || config.facts[b.fact].topic === topic) && newFor(other, b.fact, from),
    )
    // Choose the question topic from the speaker’s knowledge and the answer from the recipient’s.
    offer(
        'ask',
        traits.curiosity / 4,
        'интерес к новостям',
        question(config, profile.voice, topic, last.length),
        known
            ? report(config, config.people[to].voice, known.fact, known.source === to, last.length)
            : phrases.noNews,
        {},
        known ? { fact: known.fact } : {},
    )
    const recentDispute = last.findLast((m) => m.kind === 'спор' || m.kind === 'помирились')
    if (recentDispute?.kind === 'спор') {
        offer(
            'repair',
            traits.patience / 3,
            'помнит спор',
            phrases.repair.message,
            phrases.repair.answer,
            { trust: 2 },
            { affinity: 8, memory: 'помирились' },
        )
    } else if (!recentDispute && rel.trust < 40 && me.mood < 65) {
        offer(
            'dispute',
            (100 - traits.patience) / 3,
            'сомневается в источнике',
            phrases.dispute.message,
            phrases.dispute.answer,
            { trust: -4, memory: 'спор' },
            { affinity: -4, memory: 'спор' },
        )
    }
    for (const id of me.contacts.filter(
        (id) => id !== to && id !== from && !last.some((m) => m.kind === 'представил ' + id),
    )) {
        offer(
            'introduce',
            rel.trust / 5,
            'может познакомить',
            phrases.introduce(config.people[id].name),
            phrases.introduceThanks,
            { contact: id },
            { trust: 2 },
        )
    }
    offer(
        'help',
        (100 - me.energy) / 3,
        'нужна помощь с подготовкой',
        (config.phrases?.help ?? phrases.help).message,
        (config.phrases?.help ?? phrases.help).answer,
        {},
        { memory: 'поддержка', trust: 5 },
    )
    offer(
        'befriend',
        (traits.sociability + rel.affinity) / 8 +
            (last.some((m) => m.kind === 'поддержка') ? 8 : 0) -
            (recent('пропуск') ? 25 : 0),
        'хочет сблизиться',
        (config.phrases?.befriend ?? phrases.befriend).message,
        other.mood < 45 ? phrases.tired : (config.phrases?.befriend ?? phrases.befriend).answer,
        { affinity: 4 },
        { affinity: 3 },
    )
    return offers.filter((o) => acts.includes(o.kind))
}

export function availableProposals(
    config: GameConfig,
    state: GameState,
    from: string,
    to: string,
    blocked: (line: DialogueLine) => string,
) {
    return proposals(config, state.actors, from, to, state.tick).filter((offer) => !blocked(offer.first))
}
