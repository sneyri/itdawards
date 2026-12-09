import { line } from '../models/dialogue.ts';
import type { DialogueCatalog, DialogueLine, DialogueText } from '../models/dialogue.ts';
export function isSharedNpcLine(dialogueId: string) {
    return dialogueId.startsWith('incoming/');
}
export function compileDialogues(
    catalogs: Record<string, DialogueCatalog>,
    playerId: string,
    characterIds = Object.keys(catalogs),
) {
    const messages: Record<string, DialogueLine> = {};
    for (const [
        recipientId,
        catalog
    ] of Object.entries(catalogs)) {
        for (const [
            name,
            entry
        ] of Object.entries(catalog)) {
            const dialogueId = entry.id ?? (entry.from ? name : recipientId + '.' + name);
            const senderIds = entry.from
                ? [
                    entry.from
                ]
                : characterIds.filter((id) => id !== recipientId);
            for (const senderId of senderIds) {
                // Одна и та же авторская инициатива может быть одноразовой для каждой пары.
                const sharedNpcLine = !entry.from && senderId !== playerId;
                const prefix = sharedNpcLine
                    ? 'incoming/' + encodeURIComponent(senderId) + '/'
                    : '';
                addDialogue(messages, entry, {
                    id: prefix + dialogueId,
                    from: senderId,
                    to: recipientId,
                    theme: entry.theme ?? 'casual',
                    root: entry.root ?? true,
                    prefix,
                });
                if (entry.dialogueGroup && messages[prefix + dialogueId]) {
                    messages[prefix + dialogueId].dialogueGroup = entry.dialogueGroup;
                }
            }
        }
    }
    return messages;
}
interface DialogueAddress {
    id: string;
    from: string;
    to: string;
    theme: string;
    root: boolean;
    prefix: string;
}
function addDialogue(
    messages: Record<string, DialogueLine>,
    entry: DialogueText,
    address: DialogueAddress,
): boolean {
    if (address.prefix && entry.effects?.contact === address.to) {
        return false;
    }
    const replyIds: string[] = [];
    for (const [
        position,
        reply
    ] of (entry.replies ?? []).entries()) {
        if (typeof reply === 'string') {
            replyIds.push(address.prefix + reply);
            continue;
        }
        const replyId = reply.id ? address.prefix + reply.id : address.id + '.' + position;
        const added = addDialogue(messages, reply, {
            id: replyId,
            from: address.to,
            to: address.from,
            theme: reply.theme ?? address.theme,
            root: false,
            prefix: address.prefix,
        });
        if (added) {
            replyIds.push(replyId);
        }
    }
    if (address.prefix && entry.replies?.length && !replyIds.length) {
        return false;
    }
    if (Object.hasOwn(messages, address.id)) {
        throw Error('Повторный ID реплики ' + address.id);
    }
    const dialogue = line(address.from, address.to, entry.text, {
        theme: address.theme,
        root: address.root,
        next: replyIds,
        when: entry.when ?? {},
        effects: entry.effects ?? {},
    });
    if (entry.repeat !== undefined) {
        dialogue.repeat = entry.repeat;
    }
    if (entry.priority !== undefined) {
        dialogue.priority = entry.priority;
    }
    if (entry.socialIntent) {
        dialogue.socialIntent = entry.socialIntent;
    }
    if (entry.intent) {
        dialogue.intent = entry.intent;
    }
    messages[address.id] = dialogue;
    return true;
}
