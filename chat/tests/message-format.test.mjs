import { createEngine } from '../src/engine/index.ts';
import { createCharacterProfile } from '../src/engine/models/character.ts';
import { line } from '../src/engine/models/dialogue.ts';

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMessage } from '../src/engine/dialogues/message-format.ts';

test('разделяет сообщения и задержки, пропуская пустые части', () => {
    assert.deepEqual(parseMessage(' бля ща |\\ [wait: 5s] |\\ |\\ Короче лень объяснять держи '), [
        {
            type: 'message',
            text: 'бля ща',
        },
        {
            type: 'wait',
            seconds: 5,
        },
        {
            type: 'message',
            text: 'Короче лень объяснять держи',
        },
    ]);
    assert.deepEqual(parseMessage('[wait 5s] |\\ [wait: 2s]'), [
        {
            type: 'wait',
            seconds: 5,
        },
        {
            type: 'wait',
            seconds: 2,
        },
    ]);
});

test('действия привязаны к нужному сообщению и не просачиваются в текст', () => {
    assert.deepEqual(
        parseMessage(
            'держи [giveToy: "toy"] |\\ [wait 2s] |\\ [giveContact: "heroka"] |\\ [ignore] |\\ [block]',
        ),
        [
            {
                type: 'message',
                text: 'держи',
                effects: {
                    toy: 'toy',
                },
            },
            {
                type: 'wait',
                seconds: 2,
            },
            {
                type: 'message',
                text: '',
                effects: {
                    contact: 'heroka',
                },
            },
            {
                type: 'message',
                text: '',
                effects: {
                    ignore: true,
                },
            },
            {
                type: 'message',
                text: '',
                effects: {
                    block: true,
                },
            },
        ],
    );
});

test('форматтер обрабатывает инициативу NPC и обычные социальные фразы', () => {
    const people = {
        player: {
            ...createCharacterProfile('Игрок'),
            contacts: [
                'npc'
            ],
        },
        npc: {
            ...createCharacterProfile('NPC'),
            contacts: [
                'player'
            ],
            phrases: {
                question: 'Есть новости? |\\ [wait 2s] |\\ Что слышно?',
            },
        },
    };

    const game = createEngine({
        title: 'Формат сообщений',
        player: 'player',
        people,
        facts: {},
        social: {
            ask: 45,
        },
        nodes: {
            hello: line('npc', 'player', 'Привет |\\ [wait 2s] |\\ Добрый вечер', {
                root: true,
            }),
        },
    });
    for (let i = 0; i < 5; i++) {
        game.tick();
    }
    assert.ok(game.isOnline('npc'));
    assert.equal(game.isTyping('npc'), false);
    game.tick();
    assert.ok(game.isTyping('npc'));
    game.tick();
    assert.deepEqual(
        game.history('npc').map((message) => message.text),
        [
            'Привет'
        ],
    );
    assert.equal(game.isTyping('npc'), false);
    game.tick();
    assert.equal(game.isTyping('npc'), false);
    game.tick();
    assert.ok(game.isTyping('npc'));
    game.tick();
    assert.equal(game.history('npc').at(-1).text, 'Добрый вечер');
    for (let i = 0; i < 37; i++) {
        game.tick();
    }
    assert.equal(game.history('npc').at(-1).text, 'Есть новости?');
    assert.equal(game.isTyping('npc'), false);
    game.tick();
    game.tick();
    assert.ok(game.isTyping('npc'));
    game.tick();
    assert.equal(game.history('npc').at(-1).text, 'Что слышно?');
});
