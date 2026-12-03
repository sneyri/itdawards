import { useState } from 'react'
import type { Character } from './model.ts'
import { displayName } from './model.ts'

function Initials({ user }: { user: Character }) {
    const label = user.name.split(/[ |]+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('')
    return <span className="dev-avatar" aria-hidden="true">{label.toUpperCase()}</span>
}

function Scale({ value }: { value: number }) {
    return <span className="dev-scale"><meter value={value} min={0} max={100} aria-label="Значение" /><b>{value}</b></span>
}

export function DebugCharacters({ characters }: { characters: Character[] }) {
    const [selected, setSelected] = useState(characters[0]?.id)
    const user = characters.find(item => item.id === selected)
    return <>
        <h2>Персонажи</h2>
        <div className="dev-character-grid">{characters.map(character =>
            <button type="button" className="dev-card dev-character" key={character.id} aria-pressed={selected === character.id}
                onClick={() => setSelected(character.id)}>
                <Initials user={character} /><span><strong>{character.name}</strong><code>{character.id}</code></span>
                <span className="dev-card-metric">Дружелюбие <Scale value={character.friendliness} /></span>
            </button>)}</div>
        {user && <section className="dev-card dev-inspector">
            <div className="dev-person"><Initials user={user} /><div><h3>{user.name}</h3><code>{user.id} · {user.isPlayer ? 'Игрок' : 'NPC'}</code></div></div>
            <div className="dev-columns">
                <div><h4>Параметры</h4><div className="dev-line">Дружелюбие <Scale value={user.friendliness} /></div></div>
                <div><h4>Контакты</h4>{user.contacts.length ? user.contacts.map(id => <div className="dev-line" key={id}>{displayName(characters, id)}</div>) : <p className="dev-muted">Контактов нет</p>}</div>
                <div><h4>Уважение к персонажам</h4>{Object.entries(user.relations).map(([id, relation]) =>
                    <div className="dev-line" key={id}>{displayName(characters, id)} <Scale value={relation.respect} /></div>)}</div>
            </div>
        </section>}
    </>
}

export function DebugRelations({ characters }: { characters: Character[] }) {
    return <>
        <h2>Отношения</h2>
        <p className="dev-muted">Строка показывает, как персонаж относится к персонажу в столбце.</p>
        <div className="dev-table-wrap"><table className="dev-matrix" aria-label="Матрица уважения">
            <thead><tr><th scope="col">От / к</th>{characters.map(user => <th scope="col" key={user.id} aria-label={user.name} title={user.name}><Initials user={user} /></th>)}</tr></thead>
            <tbody>{characters.map(user => <tr key={user.id}>
                <th scope="row" aria-label={user.name} title={user.name}><Initials user={user} /></th>
                {characters.map(other => {
                    const value = user.relations[other.id]?.respect
                    const description = `${user.name} → ${other.name}: ${value ?? 'нет значения'}`
                    return <td key={other.id} style={value === undefined ? undefined : { backgroundColor: `hsl(${value * 1.35} 47% 23%)` }}
                        aria-label={description} title={description}>{value ?? '—'}</td>
                })}
            </tr>)}</tbody>
        </table></div>
        <div className="dev-legend"><span>0 · низкое</span><i /><span>100 · высокое</span></div>
    </>
}
