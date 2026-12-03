import type { Dialogues } from '../../engine/types.ts'

export const playerDialogue = {
    intro: {
        speaker: 'paplin',
        text: 'Привет! Ты здесь недавно? Я Паплин.', theme: 'greeting',
        replies: [
            { text: 'Привет! Да, только осматриваюсь.', respect: 5, replies: [
                { text: 'Тогда добро пожаловать! Если что, спрашивай.' }
            ] },
            { text: 'Привет. А что тут интересного?', replies: [
                { text: 'Народ разный, скучать не придётся. Можешь спросить у меня про STATUS.' }
            ] },
            { text: 'Привет. Пока разбираюсь сам.', replies: [
                { text: 'Без проблем, пиши, если понадобится помощь.' }
            ] }
        ]
    }
} satisfies Dialogues
