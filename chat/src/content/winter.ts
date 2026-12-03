import { content } from './index.ts'
import type { Dialogue } from '../engine/types.ts'
import { line, person } from '../novel/model.ts'
import type { Book, Line } from '../novel/model.ts'

export function winterBook(): Book {
    const people: Book['people'] = {}
    const nodes: Book['nodes'] = {}
    for (const [id, original] of Object.entries(content.characters)) {
        people[id] = {
            ...person(original.name, original.avatar),
            contacts: [...('contacts' in original ? original.contacts : [])],
            relations: structuredClone(original.relations),
        }
    }
    // Legacy files organise roots by recipient. Bind both roles before exposing a node.
    function importLine(id: string, from: string, to: string, d: Dialogue, root: boolean, theme: string) {
        const children = (d.replies ?? []).map((r, i) => {
            const child = id + '.' + i
            importLine(child, to, from, r, false, r.theme ?? theme)
            return child
        })
        nodes[id] = line(from, to, d.text, {
            root,
            theme,
            next: children,
            when: { respect: d.threshold },
            effects: { respect: d.respect, contact: d.actions?.giveContact },
        })
    }
    for (const [target, character] of Object.entries(content.characters)) {
        for (const [key, d] of Object.entries(character.dialogues)) {
            importLine(
                target + '.' + key,
                target === 'player' ? 'paplin' : 'player',
                target,
                d,
                target !== 'player',
                d.theme ?? 'casual',
            )
        }
    }
    people.paplin.contacts.push('player', 'vika')
    people.vika = {
        ...person('Вика Вилка', '🧌'),
        contacts: ['paplin', 'itdStatus'],
        voice: 'warm',
        traits: { curiosity: 75, sociability: 78, patience: 35 },
        knowledge: ['rumor'],
    }
    people.itdStatus.voice = 'formal'
    people.itdStatus.contacts.push('paplin', 'vika')
    people.itdStatus.knowledge = ['verified']
    people.nowkie.contacts = ['itdStatus']
    people.nowkie.knowledge = ['verified']
    people.itdStatus.relations.vika = { trust: 30, affinity: 35 }
    function add(id: string, from: string, to: string, text: string, extra: Partial<Line> = {}) {
        nodes[id] = line(from, to, text, { theme: 'Полночный эфир', repeat: true, ...extra })
    }
    const P = 'player'
    add(
        'opening',
        'paplin',
        P,
        'До курантов час. У нас ёлка загрузилась, а украшения — нет. Вика спасает декорации, STATUS ведёт эфир. Соберём три штуки вручную?',
        { next: ['yes', 'grumble'] },
    )
    add('yes', P, 'paplin', 'Беру дежурство. С кого начать?', { effects: { trust: 8 }, next: ['brief'] })
    add('grumble', P, 'paplin', 'Даже ёлка ушла на техработы?', {
        effects: { affinity: -8 },
        next: ['brief'],
    })
    add(
        'brief',
        'paplin',
        P,
        'Она работает строго по ТЗ: показывает иголки. Начни с моего колокольчика. Его надо проверить в прямом эфире.',
    )
    add('bellQuest', P, 'paplin', 'Проверим праздничный микрофон?', {
        root: true,
        repeat: true,
        priority: 10,
        when: { missingToy: 'bell' },
        next: ['mic'],
    })
    add('mic', 'paplin', P, 'Я год хранил этот колокольчик на беззвучном. Что скажем слушателям?', {
        next: ['ding', 'quiet'],
    })
    add('ding', P, 'paplin', 'Дзынь. Проверка связи, приём!', {
        effects: { affinity: 7 },
        next: ['bellGift'],
    })
    add('quiet', P, 'paplin', 'Давай минуту тишины для тех, кто устал.', {
        effects: { trust: 9 },
        next: ['bellGift'],
    })
    add(
        'bellGift',
        'paplin',
        P,
        'Микрофон поймал даже тишину. Забирай колокольчик, пусть теперь звенит на ёлке.',
        { effects: { toy: 'bell' } },
    )
    add('vikaContact', P, 'paplin', 'Познакомишь с декоратором?', {
        root: true,
        repeat: true,
        priority: 9,
        next: ['vikaCard'],
    })
    add('vikaCard', 'paplin', P, 'Вика чинит снежинки вилкой. Ник на сто процентов профессиональный.', {
        effects: { contact: 'vika' },
    })
    add('statusContact', P, 'paplin', 'Где редакция эфира?', {
        root: true,
        repeat: true,
        priority: 8,
        next: ['statusCard'],
    })
    add('statusCard', 'paplin', P, 'Лови редакционный контакт. У них даже чай выходит с исправлениями.', {
        effects: { contact: 'itdStatus' },
    })
    add('snowQuest', P, 'vika', 'Помочь со снежинкой?', {
        root: true,
        repeat: true,
        priority: 10,
        when: { missingToy: 'snow' },
        next: ['snowTask'],
    })
    add(
        'snowTask',
        'vika',
        P,
        'Она кривая. Я вырезала её по детскому рисунку. Выровнять лучи или оставить?',
        { next: ['keep', 'fold'] },
    )
    add('keep', P, 'vika', 'Оставь. У такой точно есть автор.', {
        effects: { trust: 8, memory: 'поддержка' },
        next: ['snowGift'],
    })
    add('fold', P, 'vika', 'Подогнём подвес. Тогда она будет висеть ровно.', {
        effects: { respect: 8 },
        next: ['snowGift'],
    })
    add('snowGift', 'vika', P, 'Вот, держи. Если спросят, это снежинка в авторской перспективе.', {
        effects: { toy: 'snow' },
    })
    add('friendSnow', P, 'vika', 'Доверишь мне повесить твою работу?', {
        root: true,
        priority: 11,
        when: { relationshipOf: 'recipient', trust: 60, affinity: 48, missingToy: 'snow' },
        next: ['snowGift'],
    })
    add('starQuest', P, 'itdStatus', 'Вычитаем титры праздничного эфира?', {
        root: true,
        repeat: true,
        priority: 10,
        when: { missingToy: 'star' },
        next: ['starTask'],
    })
    add(
        'starTask',
        'itdStatus',
        P,
        'В черновике «эфир отменён». В расписании — «перенесён в чат». Как публикуем?',
        { next: ['check', 'rush'] },
    )
    add('rush', P, 'itdStatus', 'Сразу ставь отмену!', {
        effects: { trust: -15, memory: 'спор' },
        next: ['correction'],
    })
    add('correction', 'itdStatus', P, 'Заголовок снят. Успеваем проверить ещё раз. Сверишь с расписанием?', {
        next: ['check'],
    })
    add('check', P, 'itdStatus', 'Сверил. Эфир пройдёт в чате.', {
        effects: { trust: 10, memory: 'проверка' },
        next: ['starGift'],
    })
    add(
        'starGift',
        'itdStatus',
        P,
        'Поправка опубликована. Звезда с заставки — твоя. В этом выпуске она заслужила выход в люди.',
        { effects: { toy: 'star', fact: 'verified' } },
    )
    add('scoop', P, 'itdStatus', 'Я уже слышал про перенос. Отправим поправку?', {
        root: true,
        priority: 12,
        when: { knows: 'verified', missingToy: 'star' },
        next: ['starGift'],
    })
    add(
        'invitation',
        'vika',
        P,
        'Ты тогда меня поддержал. Хочешь посмотреть, по какому рисунку я резала снежинку?',
        { root: true, repeat: false, when: { remembers: 'поддержка' }, next: ['sketch'] },
    )
    add('sketch', P, 'vika', 'Да! Сколько лет было художнику?', { next: ['sketchEnd'] })
    add('sketchEnd', 'vika', P, 'Шесть. И судя по подписи «Вика Вилк», букву «а» тоже пустили на конфетти.')
    add(
        'replyCorrection',
        'itdStatus',
        P,
        'Поправка дошла до читателей. Мир? У меня есть новость, которую можно переслать.',
        { root: true, repeat: false, when: { remembers: 'спор' }, next: ['agreePeace'] },
    )
    add('agreePeace', P, 'itdStatus', 'Мир. В следующий раз сначала сверим источник.', {
        effects: { trust: 8, memory: 'помирились' },
    })
    return {
        title: 'Полночный эфир',
        player: P,
        opening: 'opening',
        nodes,
        people,
        finale: 'Эфир пошёл. В отражении звезды видно, что кривая снежинка висит ровно. Паплин снимает колокольчик с беззвучного. С Новым годом, ИТД!',
        toys: {
            bell: {
                name: 'Тихий колокольчик',
                icon: '🔔',
                owner: 'paplin',
                description: 'Год прожил в режиме «не беспокоить».',
            },
            snow: {
                name: 'Бумажный декабрь',
                icon: '❄️',
                owner: 'vika',
                description: 'У каждого луча свой почерк.',
            },
            star: {
                name: 'Звезда эфира',
                icon: '🌟',
                owner: 'itdStatus',
                description: 'Старая заставка новогодних новостей.',
            },
        },
        facts: {
            rumor: { topic: 'эфир', text: 'похоже, эфир отменили', version: 1, expiresAt: 180 },
            verified: { topic: 'эфир', text: 'эфир перенесли в чат', version: 2 },
        },
        social: { news: 58, ask: 43, help: 42, introduce: 40, befriend: 35, dispute: 83, repair: 75 },
    }
}
