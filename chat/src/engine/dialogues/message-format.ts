import type { Effects } from '../models/dialogue.ts';

type MessageEffects = Effects & { block?: true | string; unblock?: true | string; ignore?: true };

export type MessagePart =
    { type: 'message';
        text: string;
        effects?: MessageEffects } | { type: 'wait';
            seconds: number };

export function parseMessage(text: string): MessagePart[] {
    const parts: MessagePart[] = [];

    for (const fragment of text.split('|\\')) {
        const token = fragment.trim();
        const wait = /^\[wait\s*:?\s*(\d+(?:\.\d+)?)s\]$/i.exec(token);
        if (wait && Number.isFinite(Number(wait[1]))) {
            parts.push({
                type: 'wait',
                seconds: Number(wait[1]),
            });
            continue;
        }

        const effects: MessageEffects = {};
        const message = token
            .replace(
                /\[(?:give(Toy|Contact):\s*"([\w-]+)"|(ignore|block|unblock|event)(?:\s*:\s*"([\w-]+)")?)\]/g,
                (_tag, giftType: string | undefined, id: string, action: string | undefined, target: string | undefined) => {
                    if (giftType === 'Toy') {
                        effects.toy = id;
                    } else if (giftType === 'Contact') {
                        effects.contact = id;
                    } else if (action === 'block') {
                        effects.block = target ?? true;
                    } else if (action === 'unblock') {
                        effects.unblock = target ?? true;
                    } else if (action === 'event' && target) {
                        effects.event = target;
                    } else if (action === 'ignore') {
                        effects.ignore = true;
                    }
                    return '';
                },
            )
            .trim();

        if (Object.keys(effects).length) {
            parts.push({
                type: 'message',
                text: message,
                effects,
            });
        } else if (message) {
            parts.push({
                type: 'message',
                text: message,
            });
        }
    }
    return parts;
}
