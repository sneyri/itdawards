import { line } from '../../engine/models/dialogue.ts';
import type { DialogueLine, Effects } from '../../engine/models/dialogue.ts';
import { pairKey } from '../../engine/state/game-state.ts';
import type { GameState } from '../../engine/state/game-state.ts';
import { characterDialogues } from './character-dialogues.ts';
import { scenarioCharacterDialogues } from './scenario-dialogues.ts';

interface Entry {
    text: string;
    conditions?: string[];
    replies?: Entry[];
}

export function characterNodes(people: Record<string, { name: string }>, player: string) {
    const nodes: Record<string, DialogueLine> = {};
    for (const [owner, entries] of Object.entries(characterDialogues)) {
        if (!people[owner]) {
            continue;
        }
        const extras = owner === 'sneyr'
            ? scenarioCharacterDialogues.sneyrExtras
            : owner === 'itdStatus'
                ? scenarioCharacterDialogues.itdStatusExtras
                : [];
        [...entries, ...extras]
            .filter((entry) => entry.text !== 'как дела?')
            .forEach((entry, index) => add(entry, player, owner, `authored/${owner}/${index}`, owner, true));
    }
    for (const peer of Object.keys(people).filter((id) => id !== player)) {
        characterDialogues.sneyr.filter((entry) => entry.text !== 'как дела?').forEach((entry, index) => {
            add(entry, peer, player, `incoming/newcomer/${peer}/${index}`, player, true);
        });
    }
    return nodes;

    function add(entry: Entry, from: string, to: string, id: string, owner: string,
        root = false, target?: string, newsKind?: string): string[] {
        if (!target && /\{target\}|giveContact: target/.test(entry.text)) {
            return Object.keys(people).filter((peer) => peer !== from && peer !== to)
                .flatMap((peer) => add(entry, from, to, id + '/' + peer, owner, root, peer, newsKind));
        }
        const effects: Effects = {};
        const text = entry.text
            .replace(/\s*\[((?:(?:respect|trust) [+-]\d+(?:, )?)+)\]/g, (_, changes: string) => {
                for (const [field, value] of changes.split(', ').map((change) => change.split(' '))) {
                    effects[field as 'respect' | 'trust'] = Number(value);
                }
                return '';
            })
            .replace(/\s*\[event: "strangeContact: sender"\]\s*\[Написать кому то про странного типа\]/g, () => {
                effects.event = 'strangeContact: ' + to;
                return '';
            })
            .replaceAll('{sender}', people[from].name)
            .replaceAll('{target}', target ? people[target].name : '')
            .replaceAll('[giveContact: target]', `[giveContact: "${target}"]`);
        const labels = [...entry.conditions ?? []];
        const topic = labels.find((label) => label.startsWith('Если новость про ')) ?? newsKind;
        if (topic && target && !labels.includes(topic)) labels.push(topic);
        if (target && /giveContact:/.test(text)) labels.push('Передача контакта');
        nodes[id] = line(from, to, text === 'ignore' ? '[ignore]' : text, {
            root,
            repeat: true,
            theme: owner,
            effects,
            when: labels.length ? { characterBranch: JSON.stringify({ labels, owner, target }) } : {},
            next: (entry.replies ?? []).flatMap((reply, index) =>
                add(reply, to, from, id + '.' + index, owner, false, target, topic)),
        });
        return [id];
    }
}

export function matchesCharacterBranch(state: GameState, dialogue: DialogueLine, player: string) {
    if (!dialogue.when.characterBranch) return true;
    const { labels, owner, target } = JSON.parse(dialogue.when.characterBranch) as {
        labels: string[]; owner: string; target?: string;
    };
    const character = state.actors[owner];
    const peer = dialogue.from === owner ? dialogue.to : dialogue.from;
    const other = state.actors[peer];
    const relation = character.relations[peer];
    const targetRelation = target ? character.relations[target] : undefined;
    const histories = state.logs[pairKey(owner, peer)] ?? [];
    const roots = owner === player ? characterDialogues.sneyr.filter((entry) => entry.text !== 'как дела?')
        : characterDialogues[owner as keyof typeof characterDialogues];
    const opening = histories.findLastIndex(({ text, sender }) =>
        sender === peer && roots.some((entry) => entry.text === text));
    const past = opening < 0 ? histories : histories.slice(0, opening);
    const familiar = past.some(({ sender }) => sender === owner);
    const candidates = character.contacts.filter((id) => id !== peer && id !== owner);
    const unknown = candidates.filter((id) => !other.contacts.includes(id));
    const news = character.memory.filter((entry) => entry.peer !== peer &&
        (entry.kind === 'спор' || entry.kind === 'помирились' || entry.kind.startsWith('знакомство: ')));
    return labels.every((label) => {
        const threshold = /^respect (>=|<) (\d+)$/.exec(label);
        if (threshold) {
            return threshold[1] === '>=' ? relation.respect >= Number(threshold[2])
                : relation.respect < Number(threshold[2]);
        }
        switch (label.toLowerCase()) {
            case 'если пишет незнакомый контакт': return !familiar;
            case 'если пишет знакомый контакт': return familiar;
            case 'если sender не знает sneyr':
            case 'если sender не знаком с sneyr': return !familiar;
            case 'если есть контакты': return candidates.length > 0;
            case 'если есть неизвестные sender контакты': return target ? unknown.includes(target) : unknown.length > 0;
            case 'если нет неизвестных sender контактов': return unknown.length === 0;
            case 'если sender не знаком с target': return !!target && !other.contacts.includes(target);
            case 'передача контакта':
                return !!target && state.actors[dialogue.from].contacts.includes(target) &&
                    !state.actors[dialogue.to].contacts.includes(target);
            case 'если есть персонаж с хорошим отношением':
                return !!target && candidates.includes(target) && (targetRelation?.respect ?? 0) >= 60;
            case 'если отношение хорошее': return (targetRelation?.respect ?? 0) >= 60;
            case 'если отношение плохое':
            case 'если отношение не очень': return (targetRelation?.respect ?? 0) < 60;
            case 'если новостей нету и настроение есть': return !news.length && character.mood >= 50;
            case 'если новостей нету и настроения нету': return !news.length && character.mood < 50;
            case 'если есть новость': return news.length > 0;
            case 'если новость про ссору':
                return news.some(({ kind, peer }) => kind === 'спор' && (!target || peer === target));
            case 'если новость про примирение':
                return news.some(({ kind, peer }) => kind === 'помирились' && (!target || peer === target));
            case 'если новость про новое знакомство':
                return news.some(({ kind }) => target ? kind === 'знакомство: ' + target
                    : kind.startsWith('знакомство: '));
            default: return false;
        }
    });
}
