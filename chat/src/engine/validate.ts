import { acts } from './models/game-config.ts'
import type { GameConfig } from './models/game-config.ts'
export interface Issue {
    level: 'error' | 'warning'
    message: string
}
const object = (x: unknown) => x !== null && typeof x === 'object' && !Array.isArray(x)
const textValue = (v: unknown) => typeof v === 'string' && v.trim().length > 0
const strings = (x: unknown) => Array.isArray(x) && x.every((i) => typeof i === 'string')
const number = (v: unknown, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
export function inspect(config: GameConfig): Issue[] {
    const issues: Issue[] = []
    const error = (message: string) => issues.push({ level: 'error', message })
    const warn = (message: string) => issues.push({ level: 'warning', message })
    if (
        !object(config) ||
        ![config.people, config.nodes, config.toys, config.facts, config.social].every(object)
    )
        return [{ level: 'error', message: 'Нужны словари people, nodes, toys, facts, social' }]
    for (const group of [config.people, config.nodes, config.toys, config.facts]) {
        for (const id of Object.keys(group))
            if (!id || id.startsWith('@') || id.startsWith('social/') || id in Object.prototype)
                error('Недопустимый ID ' + id)
    }
    const createCharacterProfile = (id: string) => Object.hasOwn(config.people, id)
    if (!createCharacterProfile(config.player) || !Object.hasOwn(config.nodes, config.opening))
        error('Проверьте игрока и вступление')
    if (!textValue(config.title) || !textValue(config.finale)) error('Нужны название и финал')
    for (const [id, p] of Object.entries(config.people)) {
        if (
            !object(p) ||
            !textValue(p.name) ||
            !textValue(p.avatar) ||
            !['warm', 'formal', 'casual'].includes(p.voice) ||
            !strings(p.contacts) ||
            !strings(p.knowledge) ||
            !Array.isArray(p.memories) ||
            p.memories.some(
                (m) => !object(m) || !createCharacterProfile(m.peer) || !textValue(m.kind),
            ) ||
            !object(p.relations) ||
            !object(p.traits)
        ) {
            error(id + ' · неверная карточка')
            continue
        }
        if (
            p.contacts.some((c) => !createCharacterProfile(c) || c === id) ||
            p.knowledge.some((f) => !Object.hasOwn(config.facts, f))
        )
            error(id + ' · неверный контакт или знание')
        for (const key of ['curiosity', 'sociability', 'patience'] as const)
            if (!number(p.traits[key], 0, 100)) error(id + ' · ' + key + ' вне 0–100')
        for (const [peer, r] of Object.entries(p.relations))
            if (
                !createCharacterProfile(peer) ||
                peer === id ||
                !object(r) ||
                Object.entries(r).some(
                    ([k, v]) => !['trust', 'affinity', 'respect'].includes(k) || !number(v, 0, 100),
                )
            )
                error(id + ' · неверные отношения ' + peer)
    }
    for (const [id, f] of Object.entries(config.facts))
        if (!object(f) || !textValue(f.text) || !textValue(f.topic) || !number(f.version, 0, 1e6))
            error(id + ' · проверьте новость и версию')
    for (const [id, f] of Object.entries(config.facts)) {
        if (
            f?.rumorVariant &&
            (!Object.hasOwn(config.facts, f.rumorVariant) ||
                config.facts[f.rumorVariant].topic !== f.topic)
        )
            error(id + ' · пересказ должен иметь ту же тему')
        if (f?.expiresAt !== undefined && !number(f.expiresAt, 1, 1e9)) error(id + ' · срок новости')
    }
    if (config.phrases !== undefined) {
        if (!object(config.phrases)) error('Фразы · ожидается объект')
        else {
            const { help, befriend, formalQuestion, topicForms } = config.phrases
            for (const pair of [help, befriend]) {
                if (
                    pair !== undefined &&
                    (!object(pair) || !textValue(pair.message) || !textValue(pair.answer))
                ) {
                    error('Фразы · ожидаются вопрос и ответ')
                }
            }
            if (formalQuestion !== undefined && !textValue(formalQuestion))
                error('Фразы · проверьте вопрос')
            if (
                topicForms !== undefined &&
                (!object(topicForms) ||
                    Object.values(topicForms).some(
                        (form) => !object(form) || !textValue(form.with) || !textValue(form.about),
                    ))
            ) {
                error('Фразы · у темы нужны формы «с» и «по»')
            }
        }
    }
    for (const [id, w] of Object.entries(config.socialWhen ?? {}))
        if (
            !acts.includes(id as (typeof acts)[number]) ||
            !object(w) ||
            (w.trust !== undefined && !number(w.trust, 0, 100))
        )
            error(id + ' · неверное условие автономии')
    for (const [id, w] of Object.entries(config.social))
        if (!(acts as string[]).includes(id) || !number(w, 0, 100))
            error(id + ' · вес действия вне 0–100')
    for (const [id, n] of Object.entries(config.nodes)) {
        if (
            !object(n) ||
            typeof n.text !== 'string' ||
            !n.text.trim() ||
            !strings(n.next) ||
            !object(n.when) ||
            !object(n.effects)
        ) {
            error(id + ' · неполная реплика')
            continue
        }
        if (
            !textValue(n.theme) ||
            typeof n.root !== 'boolean' ||
            (n.repeat !== undefined && typeof n.repeat !== 'boolean') ||
            (n.priority !== undefined && !number(n.priority, -1000, 1000))
        )
            error(id + ' · настройки реплики')
        if (!createCharacterProfile(n.from) || !createCharacterProfile(n.to) || n.from === n.to)
            error(id + ' · неверные роли')
        for (const dest of n.next) {
            const child = config.nodes[dest]
            if (!child || child.from !== n.to || child.to !== n.from)
                error(id + ' → ' + dest + ' · ссылка или очередь хода')
        }
        const e = n.effects,
            w = n.when
        for (const [k, v] of Object.entries(w)) {
            if (v === undefined || (k === 'relationshipOf' && v === 'recipient')) continue
            if (['trust', 'affinity', 'respect', 'maxTrust'].includes(k)) {
                if (!number(v, 0, 100)) error(id + ' · порог ' + k)
            } else if (!['knows', 'remembers', 'missingToy'].includes(k) || typeof v !== 'string')
                error(id + ' · условие ' + k)
        }
        for (const [k, v] of Object.entries(e)) {
            if (v === undefined) continue
            if (['trust', 'affinity', 'respect'].includes(k)) {
                if (!number(v, -100, 100)) error(id + ' · изменение ' + k)
            } else if (!['toy', 'contact', 'memory', 'fact'].includes(k) || typeof v !== 'string')
                error(id + ' · эффект ' + k)
        }
        if ((w.trust ?? 0) > (w.maxTrust ?? 100)) error(id + ' · противоречивые пороги')
        if (
            (e.contact && (!createCharacterProfile(e.contact) || e.contact === n.to)) ||
            (e.fact && !Object.hasOwn(config.facts, e.fact)) ||
            (w.knows && !Object.hasOwn(config.facts, w.knows)) ||
            (w.missingToy && !Object.hasOwn(config.toys, w.missingToy))
        )
            error(id + ' · неверная ссылка эффекта или условия')
        if (e.toy && (config.toys[e.toy]?.owner !== n.from || n.to !== config.player))
            error(id + ' · награда другого владельца или адресата')
    }
    if (issues.length) return issues
    const seen = new Set<string>(),
        visiting = new Set<string>()
    function walk(id: string) {
        if (visiting.has(id)) {
            warn(id + ' · цикл переходов')
            return
        }
        if (seen.has(id)) return
        seen.add(id)
        visiting.add(id)
        config.nodes[id].next.forEach(walk)
        visiting.delete(id)
    }
    walk(config.opening)
    Object.entries(config.nodes)
        .filter(([, n]) => n.root)
        .forEach(([id]) => walk(id))
    for (const id of Object.keys(config.nodes)) if (!seen.has(id)) warn(id + ' · нет входа из игры')
    for (const [id, t] of Object.entries(config.toys)) {
        if (
            !object(t) ||
            !createCharacterProfile(t.owner) ||
            !textValue(t.icon) ||
            !textValue(t.name) ||
            !textValue(t.description) ||
            ![...seen].some((k) => config.nodes[k].effects.toy === id)
        )
            error(id + ' · проверьте игрушку, владельца и путь выдачи')
    }
    const reachablePeople = new Set([config.player, ...config.people[config.player].contacts])
    const opening = config.nodes[config.opening]
    if (opening.to === config.player) reachablePeople.add(opening.from)
    let changed = true
    while (changed) {
        changed = false
        for (const id of seen) {
            const n = config.nodes[id],
                contact = n.effects.contact
            if (
                contact &&
                n.to === config.player &&
                reachablePeople.has(n.from) &&
                !reachablePeople.has(contact)
            ) {
                reachablePeople.add(contact)
                changed = true
            }
        }
    }
    for (const [id, t] of Object.entries(config.toys))
        if (t && !reachablePeople.has(t.owner))
            warn(id + ' · у игрока нет явного сюжетного маршрута к владельцу')
    for (const [id, n] of Object.entries(config.nodes))
        if (
            n.root &&
            !n.repeat &&
            n.next.length &&
            n.next.every((k) =>
                Object.keys(config.nodes[k].when).some(
                    (f) => config.nodes[k].when[f as keyof typeof n.when] !== undefined,
                ),
            )
        ) {
            warn(id + ' · все ответы одноразовой инициативы зависят от условий')
        }
    return issues
}
