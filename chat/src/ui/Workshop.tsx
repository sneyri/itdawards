import { useState } from 'react';
import { createCharacterProfile } from '../engine/models/character.ts';
import { line } from '../engine/models/dialogue.ts';
import { acts } from '../engine/models/game-config.ts';
import type { DialogueLine } from '../engine/models/dialogue.ts';
import type { WinterConfig } from '../content/scenarios/winter-rules.ts';
import { inspectWinterConfig } from '../content/scenarios/winter-rules.ts';
import { winterConfig } from '../content/winter.ts';
type Group = 'nodes' | 'people' | 'toys' | 'facts';
const terms: Record<string, string> = {
    trust: 'Доверие',
    respect: 'Уважение',
    affinity: 'Симпатия',
    maxTrust: 'Доверие не выше',
    knows: 'Знает новость',
    remembers: 'Помнит поступок',
    missingToy: 'Ещё нет игрушки',
    contact: 'Передать контакт',
    memory: 'Запомнить поступок',
    toy: 'Выдать игрушку',
    fact: 'Передать новость',
    curiosity: 'Любопытство',
    patience: 'Терпение',
    sociability: 'Общительность',
    name: 'Название',
    icon: 'Символ',
    description: 'Описание',
    owner: 'Владелец',
};
const labels = {
    nodes: 'Диалоги',
    people: 'Персонажи',
    toys: 'Игрушки',
    facts: 'Новости',
};
const draftKey = 'itd.winter.workshop.1';
export function Workshop({
    onTest,
    onActivate,
    onClose,
}: {
    onActivate: (b: WinterConfig) => void;
    onTest: (b: WinterConfig, opening?: string) => void;
    onClose: () => void;
}) {
    const [
        config,
        update
    ] = useState<WinterConfig>(() => {
        try {
            return JSON.parse(localStorage.getItem(draftKey) ?? 'null') ?? winterConfig();
        } catch {
            return winterConfig();
        }
    });
    const [
            group,
            groupTo
        ] = useState<Group>('nodes'),
        [
            selected,
            select
        ] = useState(config.opening ?? '');
    const [
            newId,
            idTo
        ] = useState(''),
        [
            query,
            search
        ] = useState(''),
        [
            message,
            notify
        ] = useState('');
    const [
        treeOpen,
        showTree
    ] = useState(false);
    const [
            wire,
            setWire
        ] = useState(''),
        [
            peer,
            setPeer
        ] = useState('');
    const errors = inspectWinterConfig(config),
        invalid = errors.some((i) => i.level === 'error');
    const ids = Object.keys(config[group]),
        id = ids.includes(selected) ? selected : ids[0];
    const n = config.nodes[id],
        p = config.people[id],
        toy = config.toys[id],
        fact = config.facts[id];
    function edit(fn: (b: WinterConfig) => void) {
        const b = structuredClone(config);
        fn(b);
        update(b);
        notify('Есть несохранённые изменения');
    }
    function create(child = false) {
        const k = newId.trim();
        if (!/^[\p{L}\w.-]+$/u.test(k) || k in config[group]) {
            notify('Введите свободный ID из букв, цифр, точки или дефиса');
            return;
        }
        edit((b) => {
            if (group === 'nodes') {
                b.nodes[k] = line(
                    child ? n.to : b.player,
                    child ? n.from : (Object.keys(b.people).find((x) => x !== b.player) ?? ''),
                    'Новая реплика',
                    {
                        root: !child,
                    },
                );
                if (child) b.nodes[id].next.push(k);
            }
            if (group === 'people') b.people[k] = createCharacterProfile('Новый персонаж');
            if (group === 'toys')
                b.toys[k] = {
                    name: 'Игрушка',
                    description: '',
                    owner: '',
                    icon: '🎄',
                };
            if (group === 'facts')
                b.facts[k] = {
                    text: 'Новость',
                    topic: 'праздник',
                    version: 1,
                };
        });
        select(k);
        idTo('');
    }
    const field = (
        title: string,
        value: string | number,
        change: (v: string) => void,
        opts?: string[],
    ) => (
        <label key={title}>
            {terms[title] ?? title}
            {opts ? (
                <select value={value} onChange={(e) => change(e.target.value)}>
                    <option value="">—</option>
                    {opts.map((x) => (
                        <option key={x}>{x}</option>
                    ))}
                </select>
            ) : (
                <input value={value} onChange={(e) => change(e.target.value)} />
            )}
        </label>
    );
    const patch = (data: Partial<DialogueLine>) => edit((b) => Object.assign(b.nodes[id], data));
    const names = Object.keys(config.people);
    function renderBranch(key: string, parents: string[], depth: number): React.ReactNode {
        const node = config.nodes[key];
        if (!node || parents.includes(key) || depth > 12) return <li key={key}>↪ {key}</li>;
        return (
            <li key={key}>
                <button onClick={() => select(key)}>
                    {node.from} · {node.text}
                </button>
                {node.next.length > 0 && (
                    <ol>{node.next.map((k) => renderBranch(k, [
                        ...parents,
                        key
                    ], depth + 1))}</ol>
                )}
            </li>
        );
    }
    function exportBook() {
        const url = URL.createObjectURL(
            new Blob([
                JSON.stringify(config, null, 2)
            ], {
                type: 'application/json',
            }),
        );
        const a = document.createElement('a');
        a.href = url;
        a.download = 'winter-config.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return (
        <section className="workshop">
            <header>
                <h1>Мастерская диалогов</h1>
                <button onClick={onClose}>В игру</button>
            </header>
            <div className="tools">
                <button
                    onClick={() => {
                        try {
                            localStorage.setItem(draftKey, JSON.stringify(config));
                            notify('Черновик сохранён');
                        } catch {
                            notify('Не удалось сохранить черновик');
                        }
                    }}
                >
                    Сохранить
                </button>
                <button onClick={exportBook}>Экспорт JSON</button>
                <label>
                    Импорт JSON
                    <input
                        type="file"
                        accept=".json"
                        onChange={async (e) => {
                            try {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const b = JSON.parse(await file.text());
                                const issues = inspectWinterConfig(b);
                                if (issues.some((x) => x.level === 'error'))
                                    throw Error(issues[0].message);
                                update(b);
                                select(b.opening ?? '');
                                notify('Контент загружен');
                            } catch (err) {
                                notify(String(err));
                            }
                        }}
                    />
                </label>
                <button disabled={invalid} onClick={() => onTest(config)}>
                    Пробная игра
                </button>
                <button disabled={invalid} onClick={() => onActivate(config)}>
                    Открыть как игру
                </button>
                <output>{message}</output>
            </div>
            <div className="edit-columns">
                <aside>
                    {(Object.keys(labels) as Group[]).map((g) => (
                        <button
                            key={g}
                            aria-pressed={g === group}
                            onClick={() => {
                                groupTo(g);
                                search('');
                            }}
                        >
                            {labels[g]}
                        </button>
                    ))}
                    <input
                        placeholder="Поиск по ID или тексту"
                        value={query}
                        onChange={(e) => search(e.target.value)}
                    />
                    <div className="catalog">
                        {ids
                            .filter((k) =>
                                (k + JSON.stringify(config[group][k]))
                                    .toLowerCase()
                                    .includes(query.toLowerCase()),
                            )
                            .map((k) => (
                                <button key={k} aria-pressed={k === id} onClick={() => select(k)}>
                                    {k}
                                </button>
                            ))}
                    </div>
                </aside>
                <article>
                    <div className="tools">
                        <input
                            placeholder="ID нового объекта"
                            value={newId}
                            onChange={(e) => idTo(e.target.value)}
                        />
                        <button onClick={() => create()}>Создать</button>
                        {group === 'nodes' && n && (
                            <button onClick={() => create(true)}>Добавить ответ</button>
                        )}
                        {id && (
                            <button
                                onClick={() => {
                                    if (confirm('Удалить ' + id + ' из черновика?'))
                                        edit((b) => {
                                            delete b[group][id];
                                        });
                                }}
                            >
                                Удалить
                            </button>
                        )}
                    </div>
                    <h2>{id}</h2>
                    {group === 'nodes' && n && (
                        <>
                            {field(
                                'Говорит',
                                n.from,
                                (v) =>
                                    patch({
                                        from: v,
                                    }),
                                names,
                            )}
                            {field(
                                'Кому',
                                n.to,
                                (v) =>
                                    patch({
                                        to: v,
                                    }),
                                names,
                            )}
                            <label>
                                Текст
                                <textarea
                                    aria-label="Текст"
                                    value={n.text}
                                    onChange={(e) =>
                                        patch({
                                            text: e.target.value,
                                        })
                                    }
                                />
                            </label>
                            {field('Тема', n.theme, (v) =>
                                patch({
                                    theme: v,
                                }),
                            )}
                            {field('Приоритет', n.priority ?? 0, (v) =>
                                patch({
                                    priority: Number(v),
                                }),
                            )}
                            <label>
                                <input
                                    type="checkbox"
                                    checked={n.root}
                                    onChange={(e) =>
                                        patch({
                                            root: e.target.checked,
                                        })
                                    }
                                />{' '}
                                Инициатива
                            </label>
                            <label>
                                <input
                                    type="checkbox"
                                    checked={!!n.repeat}
                                    onChange={(e) =>
                                        patch({
                                            repeat: e.target.checked,
                                        })
                                    }
                                />{' '}
                                Можно повторять
                            </label>
                            <fieldset>
                                <legend>Условия</legend>
                                {field(
                                    'Чьи отношения проверять',
                                    n.when.relationshipOf ?? 'speaker',
                                    (v) =>
                                        patch({
                                            when: {
                                                ...n.when,
                                                relationshipOf:
                                                    v === 'recipient' ? 'recipient' : undefined,
                                            },
                                        }),
                                    [
                                        'speaker',
                                        'recipient'
                                    ],
                                )}
                                {[
                                    'trust',
                                    'respect',
                                    'affinity',
                                    'maxTrust',
                                    'knows',
                                    'remembers',
                                    'missingToy',
                                ].map((k) => {
                                    const numeric = [
                                        'trust',
                                        'respect',
                                        'affinity',
                                        'maxTrust',
                                    ].includes(k);
                                    return field(
                                        k,
                                        String(n.when[k as keyof DialogueLine['when']] ?? ''),
                                        (v) => {
                                            const w = {
                                                ...n.when,
                                                [k]: v ? (numeric ? Number(v) : v) : undefined,
                                            };
                                            patch({
                                                when: w,
                                            });
                                        },
                                        k === 'knows'
                                            ? Object.keys(config.facts)
                                            : k === 'missingToy'
                                                ? Object.keys(config.toys)
                                                : undefined,
                                    );
                                })}
                            </fieldset>
                            <fieldset>
                                <legend>Эффекты для получателя</legend>
                                {[
                                    'trust',
                                    'respect',
                                    'affinity',
                                    'contact',
                                    'memory',
                                    'toy',
                                    'fact',
                                ].map((k) =>
                                    field(
                                        k,
                                        n.effects[k as keyof DialogueLine['effects']] ?? '',
                                        (v) =>
                                            patch({
                                                effects: {
                                                    ...n.effects,
                                                    [k]: v
                                                        ? [
                                                            'trust',
                                                            'affinity',
                                                            'respect'
                                                        ].includes(
                                                            k,
                                                        )
                                                            ? Number(v)
                                                            : v
                                                        : undefined,
                                                },
                                            }),
                                        k === 'contact'
                                            ? names
                                            : k === 'toy'
                                                ? Object.keys(config.toys)
                                                : k === 'fact'
                                                    ? Object.keys(config.facts)
                                                    : undefined,
                                    ),
                                )}
                            </fieldset>
                            <details onToggle={(e) => showTree(e.currentTarget.open)}>
                                <summary>Дерево от выбранной реплики</summary>
                                {treeOpen && (
                                    <ol className="node-tree">{renderBranch(id, [], 0)}</ol>
                                )}
                            </details>
                            <h3>Связи узла</h3>
                            <div className="branch-map">
                                <div>
                                    {Object.entries(config.nodes)
                                        .filter(([
                                            , node
                                        ]) => node.next.includes(id))
                                        .map(([
                                            k
                                        ]) => (
                                            <button onClick={() => select(k)} key={k}>
                                                {k} →
                                            </button>
                                        ))}
                                </div>
                                <strong>{id}</strong>
                                <div>
                                    {n.next.map((k) => (
                                        <div key={k}>
                                            <button onClick={() => select(k)}>→ {k}</button>
                                            <button
                                                aria-label={'Отсоединить ' + k}
                                                onClick={() =>
                                                    patch({
                                                        next: n.next.filter((x) => x !== k),
                                                    })
                                                }
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            {field(
                                'Переход к существующей реплике',
                                wire,
                                setWire,
                                Object.keys(config.nodes).filter(
                                    (k) =>
                                        config.nodes[k].from === n.to &&
                                        config.nodes[k].to === n.from &&
                                        !n.next.includes(k),
                                ),
                            )}
                            <button
                                disabled={
                                    !config.nodes[wire] ||
                                    n.next.includes(wire) ||
                                    config.nodes[wire].from !== n.to ||
                                    config.nodes[wire].to !== n.from
                                }
                                onClick={() => {
                                    patch({
                                        next: [
                                            ...n.next,
                                            wire
                                        ],
                                    });
                                    setWire('');
                                }}
                            >
                                Соединить
                            </button>
                            <button disabled={invalid} onClick={() => onTest(config, id)}>
                                Проиграть с узла
                            </button>
                        </>
                    )}
                    {group === 'people' && p && (
                        <>
                            {field('Имя', p.name, (v) =>
                                edit((b) => {
                                    b.people[id].name = v;
                                }),
                            )}
                            {field('Аватар', p.avatar, (v) =>
                                edit((b) => {
                                    b.people[id].avatar = v;
                                }),
                            )}
                            {field(
                                'Голос',
                                p.voice,
                                (v) =>
                                    edit((b) => {
                                        b.people[id].voice = v as typeof p.voice;
                                    }),
                                [
                                    'casual',
                                    'warm',
                                    'formal'
                                ],
                            )}
                            {Object.entries(p.traits).map(([
                                k,
                                v
                            ]) =>
                                field(k, v, (x) =>
                                    edit((b) => {
                                        b.people[id].traits[k as keyof typeof p.traits] = Number(x);
                                    }),
                                ),
                            )}
                            {([
                                'contacts',
                                'knowledge'
                            ] as const).map((k) =>
                                field(k + ' (через запятую)', p[k].join(','), (v) =>
                                    edit((b) => {
                                        b.people[id][k] = v ? v.split(',') : [];
                                    }),
                                ),
                            )}
                            <fieldset>
                                <legend>Начальная память</legend>
                                {p.memories.map((m, i) => (
                                    <div key={i}>
                                        {field('Поступок', m.kind, (v) =>
                                            edit((b) => {
                                                b.people[id].memories[i].kind = v;
                                            }),
                                        )}
                                        {field(
                                            'Участник',
                                            m.peer,
                                            (v) =>
                                                edit((b) => {
                                                    b.people[id].memories[i].peer = v;
                                                }),
                                            names,
                                        )}
                                        <button
                                            onClick={() =>
                                                edit((b) => {
                                                    b.people[id].memories.splice(i, 1);
                                                })
                                            }
                                        >
                                            Убрать
                                        </button>
                                    </div>
                                ))}
                                <button
                                    onClick={() =>
                                        edit((b) => {
                                            b.people[id].memories.push({
                                                kind: 'поддержка',
                                                peer: names.find((k) => k !== id) ?? id,
                                            });
                                        })
                                    }
                                >
                                    Добавить воспоминание
                                </button>
                            </fieldset>
                            {field(
                                'Отношение к',
                                peer,
                                setPeer,
                                names.filter((k) => k !== id),
                            )}
                            {peer &&
                                peer !== id &&
                                ([
                                    'respect',
                                    'trust',
                                    'affinity'
                                ] as const).map((k) =>
                                    field(k, p.relations[peer]?.[k] ?? 50, (v) =>
                                        edit((b) => {
                                            (b.people[id].relations[peer] ??= {})[k] = Number(v);
                                        }),
                                    ),
                                )}
                        </>
                    )}
                    {group === 'toys' &&
                        toy &&
                        ([
                            'name',
                            'icon',
                            'description',
                            'owner'
                        ] as const).map((k) =>
                            field(
                                k,
                                toy[k],
                                (v) =>
                                    edit((b) => {
                                        b.toys[id][k] = v;
                                    }),
                                k === 'owner' ? names : undefined,
                            ),
                        )}
                    {group === 'facts' && fact && (
                        <>
                            {field('Тема', fact.topic, (v) =>
                                edit((b) => {
                                    b.facts[id].topic = v;
                                }),
                            )}
                            {field('Содержание', fact.text, (v) =>
                                edit((b) => {
                                    b.facts[id].text = v;
                                }),
                            )}
                            {field('Срок в игровых секундах', fact.expiresAt ?? '', (v) =>
                                edit((b) => {
                                    b.facts[id].expiresAt = v ? Number(v) : undefined;
                                }),
                            )}
                            {field(
                                'Вариант пересказа',
                                fact.rumorVariant ?? '',
                                (v) =>
                                    edit((b) => {
                                        b.facts[id].rumorVariant = v || undefined;
                                    }),
                                Object.keys(config.facts).filter(
                                    (k) => k !== id && config.facts[k].topic === fact.topic,
                                ),
                            )}
                            {field('Версия', fact.version, (v) =>
                                edit((b) => {
                                    b.facts[id].version = Number(v);
                                }),
                            )}
                        </>
                    )}
                    <details>
                        <summary>Мероприятие и автономия</summary>
                        {field('Название', config.title, (v) =>
                            edit((b) => {
                                b.title = v;
                            }),
                        )}
                        {field(
                            'Игрок',
                            config.player,
                            (v) =>
                                edit((b) => {
                                    b.player = v;
                                }),
                            names,
                        )}
                        {field(
                            'Вступление',
                            config.opening ?? '',
                            (v) =>
                                edit((b) => {
                                    b.opening = v || undefined;
                                }),
                            [
                                '',
                                ...Object.keys(config.nodes)
                            ],
                        )}
                        {field('Финал', config.finale, (v) =>
                            edit((b) => {
                                b.finale = v;
                            }),
                        )}
                        {acts.map((k) => (
                            <fieldset key={k}>
                                <legend>{k}</legend>
                                {field(
                                    'Минимальное доверие',
                                    config.socialWhen?.[k]?.trust ?? '',
                                    (v) =>
                                        edit((b) => {
                                            (b.socialWhen ??= {})[k] = {
                                                ...b.socialWhen?.[k],
                                                trust: v ? Number(v) : undefined,
                                            };
                                        }),
                                )}
                                {field(k + ' (пусто — выключено)', config.social[k] ?? '', (v) =>
                                    edit((b) => {
                                        if (v) b.social[k] = Number(v);
                                        else delete b.social[k];
                                    }),
                                )}
                            </fieldset>
                        ))}
                    </details>
                    <details open={invalid}>
                        <summary>Проверка контента · {errors.length}</summary>
                        {errors.map((e, i) => (
                            <p key={i}>
                                {e.level === 'error' ? 'Ошибка' : 'Предупреждение'} · {e.message}
                            </p>
                        ))}
                    </details>
                </article>
            </div>
        </section>
    );
}
