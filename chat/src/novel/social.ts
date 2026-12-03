import { question, report } from './speech.ts'
import { acts, line } from './model.ts'
import type { Actor, Book, Intent, Line } from './model.ts'

export interface Exchange {
    kind: Intent
    score: number
    reason: string
    first: Line
    replies: Line[]
}
export function proposals(
    book: Book,
    actors: Record<string, Actor>,
    from: string,
    to: string,
    tick: number,
): Exchange[] {
    const me = actors[from],
        other = actors[to],
        profile = book.people[from],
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
        effects: Line['effects'] = {},
        replyEffects: Line['effects'] = {},
    ) {
        if (book.social[kind] === undefined || recent(kind)) return
        offers.push({
            kind,
            reason,
            score: book.social[kind]! + weight,
            first: line(from, to, text, { effects, theme: 'Разговор', when: book.socialWhen?.[kind] ?? {} }),
            replies: [line(to, from, response, { effects: replyEffects })],
        })
    }
    const newFor = (who: Actor, fact: string, peer: string) =>
        !who.memory.some((m) => m.kind === 'рассказал ' + fact && m.peer === peer)
    const relevant = Object.values(me.beliefs).at(-1)
    const topic = relevant ? book.facts[relevant.fact].topic : undefined
    for (const belief of Object.values(me.beliefs)) {
        const fact = book.facts[belief.fact]
        if (last.some((m) => m.kind === 'рассказал ' + belief.fact)) continue
        const shared =
            belief.source !== from && fact.rumorVariant && rel.trust < 45 ? fact.rumorVariant : belief.fact
        if (!newFor(me, shared, to)) continue
        offer(
            'news',
            traits.sociability / 4,
            'новость по теме «' + fact.topic + '»',
            report(book, profile.voice, shared, belief.source === from, last.length),
            'Спасибо за весточку!',
            { fact: shared },
            { affinity: 2 },
        )
    }
    const known = Object.values(other.beliefs).find(
        (b) => (!topic || book.facts[b.fact].topic === topic) && newFor(other, b.fact, from),
    )
    // The question is always generic. Only the respondent consults their own beliefs.
    offer(
        'ask',
        traits.curiosity / 4,
        'интерес к новостям',
        question(profile.voice, topic, last.length),
        known
            ? report(book, book.people[to].voice, known.fact, known.source === to, last.length)
            : 'Пока ничего нового.',
        {},
        known ? { fact: known.fact } : {},
    )
    const recentDispute = last.findLast((m) => m.kind === 'спор' || m.kind === 'помирились')
    if (recentDispute?.kind === 'спор') {
        offer(
            'repair',
            traits.patience / 3,
            'помнит спор',
            'Я погорячился. Начнём сначала?',
            'Давай. Закроем тему.',
            { trust: 2 },
            { affinity: 8, memory: 'помирились' },
        )
    } else if (!recentDispute && rel.trust < 40 && me.mood < 65) {
        offer(
            'dispute',
            (100 - traits.patience) / 3,
            'сомневается в источнике',
            'Опять новость без проверки?',
            'Я уточню. Только без наездов.',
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
            'Вот кто может помочь — ' + book.people[id].name + '.',
            'Записал, спасибо.',
            { contact: id },
            { trust: 2 },
        )
    }
    offer(
        'help',
        (100 - me.energy) / 3,
        'нужна помощь с подготовкой',
        'Подстрахуешь на репетиции?',
        'Возьму звук на себя.',
        {},
        { memory: 'поддержка', trust: 5 },
    )
    offer(
        'befriend',
        (traits.sociability + rel.affinity) / 8 +
            (last.some((m) => m.kind === 'поддержка') ? 8 : 0) -
            (recent('пропуск') ? 25 : 0),
        'хочет сблизиться',
        'Как ты там перед праздником?',
        other.mood < 45 ? 'Подустал. Спасибо, что спросил.' : 'Уже вешаю гирлянду. А ты?',
        { affinity: 4 },
        { affinity: 3 },
    )
    return offers.filter((o) => acts.includes(o.kind))
}
