import { line } from '../../../engine/models/dialogue.ts';
import type { DialogueLine } from '../../../engine/models/dialogue.ts';
import type { GameState } from '../../../engine/state/game-state.ts';
import { pairKey } from '../../../engine/state/game-state.ts';
import { commonDialogues } from './common-dialogues.ts';

interface AuthorLine {
    text: string;
    condition?: string;
    replies?: AuthorLine[];
}

export function commonNodes(player: string, names: Record<string, { name: string }>, intro: string, from: string, to: string) {
    const nodes: Record<string, DialogueLine> = {};
    const ids = Object.keys(names);
    commonDialogues.forEach((entry, index) => {
        add(entry, from, to, `incoming/common/${from}/${to}/${index}`, entry.text, true);
    });
    return nodes;

    function add(entry: AuthorLine, from: string, to: string, id: string, theme: string,
        root = false, target?: string): string[] {
        const declaredTarget = entry.text.includes('{target}') ||
            entry.condition === 'Если событие про новый контакт';
        if (declaredTarget && !target) {
            return ids.filter((candidate) => candidate !== from && candidate !== to)
                .flatMap((candidate) => add(entry, from, to, id + '/' + candidate, theme, root, candidate));
        }
        const next = (entry.replies ?? []).flatMap((reply, index) =>
            add(reply, to, from, id + '.' + index, theme, false, target));
        const text = target ? entry.text.replaceAll('[giveContact: "{target}"]', `[giveContact: "${target}"]`)
            .replaceAll('{target}', names[target].name) : entry.text;
        nodes[id] = line(from, to, text, {
            root,
            next,
            theme,
            ...(root && to === player ? { priority: 1 } : {}),
            when: {
                ...(root && (from === player || to === player) ? { playerSocialEvent: intro } : {}),
                ...(entry.condition || (declaredTarget && root) ? {
                    commonBranch: [entry.condition ?? 'known', target ?? ''].join('|'),
                } : {}),
            },
        });
        return [id];
    }
}

export function matchesCommonBranch(state: GameState, dialogue: DialogueLine) {
    const rule = dialogue.when.commonBranch;
    if (!rule) {
        return true;
    }
    const { from, to } = dialogue;
    const [label, target] = rule.split('|');
    const sender = state.actors[from];
    const relation = sender.relations[to];
    const respect = relation.respect;
    const targetRespect = target ? sender.relations[target].respect : 50;
    const knows = !!target && sender.contacts.includes(target);
    const otherContacts = sender.contacts.filter((id) => id !== to && id !== from);
    const memory = sender.memory.filter((entry) => entry.peer !== to && (!target || entry.peer === target));
    const negative = (kind: string) => kind === 'спор' || kind.includes('оскорб');
    const positive = (kind: string) => kind === 'помирились' || kind.startsWith('знакомство: ') ||
        kind === 'поддержка';
    const events = memory.filter(({ kind }) => negative(kind) || positive(kind));
    const firstMessage = state.logs[pairKey(from, to)]?.[0];
    const age = firstMessage ? state.tick - (firstMessage.time - state.start) / 1000 : 0;
    switch (label) {
        case 'respect > 80': return respect > 80;
        case '40 < respect <= 80': return respect > 40 && respect <= 80;
        case 'respect <= 80': return respect <= 80;
        case 'respect > 40': return respect > 40;
        case 'respect <= 40': return respect <= 40;
        case 'respect > 30': return respect > 30;
        case 'respect <= 30': return respect <= 30;
        case 'Если уважение высокое': return respect > 80;
        case 'Если уважение низкое': return respect <= 40;
        case 'Если уважение и доверие большие': return respect > 80 && relation.trust > 80;
        case 'Если доверие низкое, но респект большой': return respect > 80 && relation.trust <= 40;
        case 'Если уважение к target высокое': return targetRespect > 80;
        case 'Если отношение к target нейтральное': return targetRespect > 40 && targetRespect <= 80;
        case 'Если уважение к target низкое': return targetRespect <= 40;
        case 'known':
        case 'Если собеседник знает target': return knows;
        case 'Если собеседник не знает target':
        case 'Если инициатор не знает target': return !knows;
        case 'Если у собеседника есть другие контакты': return knows;
        case 'Если у собеседника нет других контактов': return !otherContacts.length;
        case 'Если знакомство произошло недавно': return age < 180;
        case 'Если знакомство произошло давно': return age >= 180;
        case 'Если никаких событий с персонажем не было':
        case 'Если никаких событий не было': return !events.length;
        case 'Если было негативное событие': return events.some(({ kind }) => negative(kind));
        case 'Если было хорошее событие': return events.some(({ kind }) => positive(kind));
        case 'Если было недавнее событие': return events.some(({ tick }) => state.tick - tick < 180);
        case 'Если событие про новый контакт':
            return knows && sender.memory.some(({ kind }) => kind === 'знакомство: ' + target);
        case 'Если событие про оскорбление': return memory.some(({ kind }) => kind.includes('оскорб'));
        case 'Если событие про ссору': return memory.some(({ kind }) => kind === 'спор');
        case 'Если событие про примирение': return memory.some(({ kind }) => kind === 'помирились');
        case 'Если событие про приятный разговор': return memory.some(({ kind }) => kind === 'поддержка');
        default: throw Error('Неизвестное условие Sneyr.md: ' + label);
    }
}
