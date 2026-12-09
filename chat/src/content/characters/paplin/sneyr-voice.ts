import type { CharacterProfile } from '../../../engine/models/character.ts';
import type { Conditions, DialogueLine } from '../../../engine/models/dialogue.ts';
import type { SocialBehavior, SocialIntent } from '../../../engine/models/social-intent.ts';
import { line } from '../../../engine/models/dialogue.ts';
import { paplinGreetingEvent } from './dialogues.ts';
import { voice } from './sneyr-voice-lines.ts';

const insultMemory = 'оскорбил Паплина';
const greetingMemory = 'поздоровался с Паплином';
const gotInformation = 'получил информацию от Паплина';

interface Variant {
    text: string;
    when?: Conditions;
    receivedMemory?: string;
    intent?: string;
    action?: SocialIntent;
    behavior?: SocialBehavior;
    recommendContact?: string;
}

function variants(texts: readonly string[], when?: Conditions): Variant[] {
    return texts.map((text) => ({ text, when }));
}

export function paplinVoiceNodes(player: string, people: Record<string, CharacterProfile>) {
    const nodes: Record<string, DialogueLine> = {};
    const intents = {
        hello: ['greet', 'greet'],
        'hello-again': ['greet', 'greet'],
        status: ['status-question', 'status-answer'],
        bye: ['farewell'],
        meet: ['identify', 'identity'],
        thanks: ['thank', 'acknowledge'],
        apology: ['apologize', 'reconcile'],
        'make-peace': ['reconcile', 'reconcile'],
        insult: ['offend', 'react-to-offense'],
        'insult-again': ['offend', 'react-to-offense'],
        escalate: ['offend', 'react-to-offense'],
        return: ['resume', 'greet'],
        'brief-wait': ['wait'],
        'known-person': ['ask-about-person', 'opinion'],
    } satisfies Record<string, readonly [SocialIntent, SocialIntent?]>;
    for (const [peer, profile] of Object.entries(people)) {
        if (peer === 'paplin') {
            continue;
        }
        const prefix = 'incoming/paplin-voice/' + peer + '/';

        function exchange(
            id: string,
            from: string,
            to: string,
            prompt: Variant,
            replies: Variant[],
            options: Partial<DialogueLine> = {},
        ) {
            const root = prefix + id;
            const theme = options.theme ?? prompt.action ?? 'Общение';
            const when = options.when ?? prompt.when ?? {};
            const greetingRequired = { event: paplinGreetingEvent };
            const availability = peer === player
                ? {
                    ...when,
                    requires: when.requires
                        ? { all: [greetingRequired, when.requires] }
                        : greetingRequired,
                }
                : when;
            const render = (text: string, recipient: string) => text
                .replaceAll('{recipient}', people[recipient].name)
                .replaceAll('[ingore]', '[ignore]');
            nodes[root] = line(from, to, render(prompt.text, to), {
                root: true,
                theme,
                next: replies.map((_, index) => root + '/' + index),
                ...options,
                when: availability,
                intent: prompt.action,
            });
            for (const [index, reply] of replies.entries()) {
                nodes[root + '/' + index] = line(to, from, render(reply.text, from), {
                    theme,
                    when: reply.when ?? {},
                    effects: reply.receivedMemory ? { memory: reply.receivedMemory } : {},
                    ...(reply.intent ? { socialIntent: reply.intent } : {}),
                    intent: reply.action,
                    behavior: reply.behavior,
                    ...(reply.recommendContact ? { recommendContact: reply.recommendContact } : {}),
                    ...(options.repeat ? { repeat: true } : {}),
                });
            }
        }

        const respond = (
            id: keyof typeof intents,
            text: string,
            replies: Variant[],
            options?: Partial<DialogueLine>,
        ) => {
            const [action, reaction] = intents[id];
            exchange(id, peer, 'paplin', { text, action },
                replies.map((reply) => ({ ...reply, action: reply.action ?? reaction })), options);
        };

        const greetings = [
            ...variants(voice.greeting.slice(0, 4), { respect: 80 }),
            ...variants(voice.greeting.slice(4, 6), { respect: 40, maxRespect: 79 }),
            ...variants(voice.greeting.slice(6), { maxRespect: 39 }),
        ];
        const questions = [
            ...variants(voice.how.slice(0, 3), { respect: 80 }),
            ...variants(voice.how.slice(3), { respect: 40, maxRespect: 70 }),
        ];
        const statuses = [
            ...variants(voice.status.slice(0, 3)),
            ...variants(voice.status.slice(3), { affinity: 70 }),
        ];
        respond('hello', voice.greeting[0], greetings, {
            effects: { memory: greetingMemory },
            socialIntent: 'приветствие',
            repeat: true,
        });
        respond('hello-again', voice.repeatGreeting[0], [
            ...variants(voice.repeatGreeting.slice(0, 2), { respect: 80 }),
            ...variants(voice.repeatGreeting.slice(2), { maxRespect: 19, remembers: insultMemory }),
        ], { when: { remembers: 'приветствие' } });
        respond('status', voice.how[3], statuses, {
            discussion: { topic: 'status:paplin', question: true },
        });
        respond('bye', voice.bye[0], [], {
            endsConversation: true,
            repeat: true,
            when: peer === player ? {} : { remembers: 'приветствие' },
        });
        for (const [id, greeting] of greetings.slice(0, 6).entries()) {
            exchange('greet/' + id, 'paplin', peer, { ...greeting, action: 'greet' }, [
                ...variants([voice.greeting[4]], { respect: 40 }),
                ...variants([voice.greeting[5]], { maxRespect: 39 }),
            ].map((reply) => ({ ...reply, action: 'greet' })), {
                socialIntent: 'приветствие',
            });
        }
        for (const [id, question] of questions.entries()) {
            const replies = [statuses[1], statuses[0], ...statuses.slice(2)]
                .map((reply) => ({ ...reply, intent: 'ответ о состоянии', action: 'status-answer' as const }));
            exchange('how/' + id, 'paplin', peer, { ...question, action: 'status-question' }, replies, {
                discussion: { topic: 'status:' + peer, question: true },
            });
        }
        if (peer !== player) {
            continue;
        }

        respond('meet', voice.meet[1], [
            ...variants([voice.identity[4]], { respect: 40 }),
            ...variants(voice.identity.slice(6), { maxRespect: 39 })
                .map((reply) => ({ ...reply, action: 'decline-identity' as const })),
        ]);
        respond('thanks', voice.thanks[0], variants(voice.welcome), {
            when: { remembers: gotInformation },
            effects: { respect: 30 },
        });
        respond('apology', voice.sorry[4], [
            ...variants([...voice.acceptSorry, ...voice.repair], { respect: 40 }),
            ...variants(voice.rejectSorry, { maxRespect: 39 }),
        ], { when: { recipientRemembers: insultMemory } });
        respond('make-peace', voice.repair[1], [
            ...variants(voice.agree, { respect: 40 }),
            ...variants(voice.rejectSorry, { maxRespect: 39 }),
        ], { when: { recipientRemembers: insultMemory } });
        respond('insult', voice.confusion[2], variants(voice.insult), {
            effects: { respect: -15, memory: insultMemory },
        });
        respond('insult-again', voice.distrust[1], variants([
            ...voice.annoyance,
            ...voice.warning,
            ...voice.stop,
        ]).map((reply) => ({ ...reply, behavior: reply.text === '[ingore]' ? 'ignore' : 'firm' })), {
            when: { recipientRemembers: insultMemory },
            effects: { respect: -20 },
            priority: 1,
        });
        respond('escalate', voice.stop[0], variants(voice.block, { maxRespect: 19 })
            .map((reply) => ({ ...reply, behavior: 'block' })), {
            when: { recipientRemembers: insultMemory },
            priority: 2,
        });
        respond('return', voice.back[1], variants(voice.return));
        respond('brief-wait', voice.wait[1], []);
        for (const [id, ping] of voice.ping.entries()) {
            exchange('ping/' + id, 'paplin', peer, { text: ping, action: 'resume', when: { remembers: 'пропуск' } },
                variants(voice.back).map((reply) => ({ ...reply, intent: 'возвращение', action: 'greet' })),
                { socialIntent: 'реакция на паузу' });
        }

        const target = people.sneyr.name;
        const about = (text: string) => text.replaceAll('{target}', target);
        respond('known-person', about(voice.knowPerson[0]),
            [...voice.positive, ...voice.neutral, ...voice.recommend].map((text) => ({
                text: about(text),
                receivedMemory: gotInformation,
                ...(voice.recommend.includes(text) ? { recommendContact: 'sneyr' } : {}),
            })),
            { discussion: { topic: 'person:sneyr', question: true, version: 1 } },
        );
        const otherPeople = Object.keys(people).filter((id) =>
            id !== player && id !== 'paplin' && !people.paplin.contacts.includes(id),
        );
        for (const [index, id] of otherPeople.entries()) {
            const topic = 'person:' + id;
            const name = people[id].name;
            const question = voice.knowPerson[0].replaceAll('{target}', name);
            const unknownId = index === 0 ? 'unknown-person' : 'unknown-person/' + id;
            const known = { requires: { contact: id } };
            exchange(unknownId, peer, 'paplin', { text: question, action: 'ask-about-person' },
                variants(voice.unknown, { unknownContact: id }).map((reply) => ({ ...reply, action: 'opinion' })),
                { discussion: { topic, question: true } });
            exchange('known-person/' + id, peer, 'paplin', { text: question, action: 'ask-about-person' }, [
                ...voice.positive.map((text) => ({
                    text: text.replaceAll('{target}', name),
                    action: 'opinion' as const,
                    when: known,
                })),
                ...voice.recommend.map((text) => ({
                    text: text.replaceAll('{target}', name),
                    action: 'opinion' as const,
                    when: known,
                    recommendContact: id,
                })),
            ], { discussion: { topic, question: true, version: 1 } });
        }
        const thirdPersonQuestions = [...voice.knowPerson, ...voice.relationship, ...voice.opinion];
        const opinions = [
            ...voice.positive.map((text) => ({ text: about(text), intent: 'хороший отзыв' })),
            ...voice.negative.map((text) => ({ text: about(text), intent: 'плохой отзыв' })),
            ...voice.neutral.map((text) => ({ text: about(text), intent: 'нейтральный отзыв' })),
        ];
        for (const [id, question] of thirdPersonQuestions.entries()) {
            exchange('third-person/' + id, 'paplin', peer,
                { text: about(question), action: 'ask-about-person' },
                opinions.map((reply) => ({ ...reply, action: 'opinion' })),
                {
                    discussion: { topic: 'person:sneyr', question: true, version: 1 },
                    when: { recipientKnowsContact: 'sneyr' },
                });
        }
    }
    return nodes;
}
