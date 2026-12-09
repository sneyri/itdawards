import type { Contact, HistoryMessage } from '../engine/models/message.ts';
export type ChatContact = Contact & {
    presence?: 'online' | 'offline';
};
export type ChatMessage = HistoryMessage & {
    image?: {
        src: string;
        alt: string;
        width?: number;
        height?: number;
    };
    reactions?: readonly {
        emoji: string;
        count: number;
    }[];
};
const minute = 60000;
const sameGroup = (a: ChatMessage | undefined, b: ChatMessage) =>
    Boolean(a && a.sender === b.sender && Math.abs(b.time - a.time) < 5 * minute);
export function dayKey(date: Date) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
    ].join('-');
}
export function getMessageLayout(messages: ChatMessage[]) {
    return new Map(
        messages.map((message, index) => {
            const before = messages[index - 1];
            const after = messages[index + 1];
            const key = dayKey(new Date(message.time));
            const previousDay = before && dayKey(new Date(before.time));
            const connectedBefore = previousDay === key && sameGroup(before, message);
            const connectedAfter =
                after && dayKey(new Date(after.time)) === key && sameGroup(after, message);
            const group = connectedBefore
                ? connectedAfter
                    ? 'middle'
                    : 'last'
                : connectedAfter
                    ? 'first'
                    : 'single';
            return [
                message.messageId,
                {
                    key,
                    group,
                    newDay: previousDay !== key,
                    newEpisode: previousDay === key && message.time - before.time >= 30 * minute,
                },
            ];
        }),
    );
}
export function previewLabel(message: ChatMessage) {
    if (message.image) return 'Фото';
    if (message.contact) return `Контакт: ${message.contact.name}`;
    return message.text;
}
