import { lazy, Suspense, useEffect, useState } from 'react'

const FlappyGame = lazy(() => import('./FlappyGame').then(({ FlappyGame }) => ({ default: FlappyGame })))
const Minesweeper = lazy(() => import('./Minesweeper').then(({ Minesweeper }) => ({ default: Minesweeper })))
const CheckersGame = lazy(() => import('./CheckersGame').then(({ CheckersGame }) => ({ default: CheckersGame })))

type Game = 'flappy' | 'mines' | 'checkers' | null

export function SecretGames() {
  const [game, setGame] = useState<Game>(null)

  useEffect(() => {
    const openFlappy = () => setGame('flappy')
    const openMines = () => setGame('mines')
    const openCheckers = () => setGame('checkers')
    window.addEventListener('itd:flappy', openFlappy)
    window.addEventListener('itd:mines', openMines)
    window.addEventListener('itd:checkers', openCheckers)
    return () => {
      window.removeEventListener('itd:flappy', openFlappy)
      window.removeEventListener('itd:mines', openMines)
      window.removeEventListener('itd:checkers', openCheckers)
    }
  }, [])

  if (!game) return null
  const close = () => setGame(null)
  return (
    <Suspense fallback={null}>
      {game === 'flappy' && <FlappyGame onClose={close} />}
      {game === 'mines' && <Minesweeper onClose={close} />}
      {game === 'checkers' && <CheckersGame onClose={close} />}
    </Suspense>
  )
}
