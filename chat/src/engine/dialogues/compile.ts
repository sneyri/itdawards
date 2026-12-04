import { line } from '../models/dialogue.ts'
import type { DialogueCatalog, DialogueLine, DialogueText } from '../models/dialogue.ts'

// A shared incoming dialogue needs separate usage history for each sender.
export const isSharedNpcLine = (id: string) => id.startsWith('incoming/')

export function compileDialogues(
    catalogs: Record<string, DialogueCatalog>,
    player: string,
    characterIds = Object.keys(catalogs),
) {
    const nodes: Record<string, DialogueLine> = {}

    function add(
        id: string,
        from: string,
        to: string,
        entry: DialogueText,
        theme: string,
        root = false,
        prefix = '',
    ): boolean {
        if (prefix && entry.effects?.contact === to) return false
        const next = (entry.replies ?? []).flatMap((reply, index) => {
            if (typeof reply === 'string') return [prefix + reply]
            const child = reply.id ? prefix + reply.id : id + '.' + index
            return add(child, to, from, reply, reply.theme ?? theme, false, prefix) ? [child] : []
        })
        if (prefix && entry.replies?.length && !next.length) return false
        if (Object.hasOwn(nodes, id)) throw Error('Повторный ID реплики ' + id)
        nodes[id] = line(from, to, entry.text, {
            theme,
            root,
            next,
            when: entry.when ?? {},
            effects: entry.effects ?? {},
            ...(entry.repeat !== undefined && { repeat: entry.repeat }),
            ...(entry.priority !== undefined && { priority: entry.priority }),
        })
        return true
    }

    for (const [recipient, catalog] of Object.entries(catalogs)) {
        for (const [name, entry] of Object.entries(catalog)) {
            const id = entry.id ?? (entry.from ? name : recipient + '.' + name)
            const senders = entry.from
                ? [entry.from]
                : characterIds.filter((sender) => sender !== recipient)
            for (const sender of senders) {
                const sharedNpcLine = !entry.from && sender !== player
                const prefix = sharedNpcLine ? 'incoming/' + encodeURIComponent(sender) + '/' : ''
                add(
                    prefix + id,
                    sender,
                    recipient,
                    entry,
                    entry.theme ?? 'casual',
                    entry.root ?? true,
                    prefix,
                )
            }
        }
    }
    return nodes
}
