import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Crown, RotateCcw, X } from 'lucide-react'

type Side = 'human' | 'ai'
type Difficulty = 'super' | 'paplin' | 'standoff'
type Position = { row: number; col: number }
type Piece = { id: number; side: Side; king: boolean }
type Board = (Piece | null)[][]
type Move = { from: Position; to: Position; captures: Position[]; path: Position[] }
type Animation = { move: Move; step: number }

const LEVELS: { id: Difficulty; label: string; tone: string }[] = [
  { id: 'super', label: 'ктсупер', tone: 'easy' },
  { id: 'paplin', label: 'паплин', tone: 'medium' },
  { id: 'standoff', label: 'стэндофич', tone: 'hard' },
]

const DIAGONALS: Position[] = [
  { row: -1, col: -1 },
  { row: -1, col: 1 },
  { row: 1, col: -1 },
  { row: 1, col: 1 },
]

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

function onBoard(row: number, col: number) {
  return row >= 0 && row < 8 && col >= 0 && col < 8
}

function isDark(row: number, col: number) {
  return (row + col) % 2 === 1
}

function other(side: Side): Side {
  return side === 'human' ? 'ai' : 'human'
}

function createBoard(): Board {
  let id = 0
  return Array.from({ length: 8 }, (_, row) => Array.from({ length: 8 }, (_, col) => {
    if (!isDark(row, col) || (row > 2 && row < 5)) return null
    const side: Side = row < 3 ? 'ai' : 'human'
    return { id: id++, side, king: false }
  }))
}

function findCaptures(board: Board, row: number, col: number, taken: Position[], path: Position[]): Move[] {
  const piece = board[row][col]
  if (!piece) return []
  const results: Move[] = []

  for (const direction of DIAGONALS) {
    const scanLimit = piece.king ? 7 : 1
    for (let step = 1; step <= scanLimit; step++) {
      const enemyRow = row + direction.row * step
      const enemyCol = col + direction.col * step
      if (!onBoard(enemyRow, enemyCol) || !board[enemyRow][enemyCol]) {
        if (!piece.king) break
        continue
      }
      const enemy = board[enemyRow][enemyCol]
      const alreadyTaken = taken.some((cell) => cell.row === enemyRow && cell.col === enemyCol)
      if (enemy && enemy.side !== piece.side && !alreadyTaken) {
        const landingLimit = piece.king ? 7 : 1
        for (let land = 1; land <= landingLimit; land++) {
          const landRow = enemyRow + direction.row * land
          const landCol = enemyCol + direction.col * land
          if (!onBoard(landRow, landCol) || board[landRow][landCol]) break
          if (taken.some((cell) => cell.row === landRow && cell.col === landCol)) break
          const nextTaken = [...taken, { row: enemyRow, col: enemyCol }]
          const continuationBoard = board.map((line) => line.slice())
          continuationBoard[row][col] = null
          nextTaken.forEach((cell) => { continuationBoard[cell.row][cell.col] = null })
          continuationBoard[landRow][landCol] = piece
          const nextPath = [...path, { row: landRow, col: landCol }]
          const continuation = findCaptures(continuationBoard, landRow, landCol, nextTaken, nextPath)
          if (continuation.length) {
            continuation.forEach((move) => results.push({ ...move, from: { row, col } }))
          } else {
            results.push({
              from: { row, col },
              to: { row: landRow, col: landCol },
              captures: nextTaken,
              path: nextPath,
            })
          }
        }
      }
      break
    }
  }

  return results
}

function movesForPiece(board: Board, row: number, col: number): Move[] {
  const piece = board[row][col]
  if (!piece) return []
  const captures = findCaptures(board, row, col, [], [])
  if (captures.length) return captures

  const moves: Move[] = []
  const directions = piece.king
    ? DIAGONALS
    : DIAGONALS.filter((direction) => direction.row === (piece.side === 'human' ? -1 : 1))
  for (const direction of directions) {
    for (let step = 1; step <= (piece.king ? 7 : 1); step++) {
      const targetRow = row + direction.row * step
      const targetCol = col + direction.col * step
      if (!onBoard(targetRow, targetCol) || board[targetRow][targetCol]) break
      moves.push({
        from: { row, col },
        to: { row: targetRow, col: targetCol },
        captures: [],
        path: [{ row: targetRow, col: targetCol }],
      })
    }
  }
  return moves
}

function allMoves(board: Board, side: Side): Move[] {
  const moves: Move[] = []
  board.forEach((line, row) => line.forEach((piece, col) => {
    if (piece?.side === side) moves.push(...movesForPiece(board, row, col))
  }))
  const captures = moves.filter((move) => move.captures.length > 0)
  return captures.length ? captures : moves
}

function applyMove(board: Board, move: Move): Board {
  const next = board.map((line) => line.slice())
  const piece = next[move.from.row][move.from.col]
  if (!piece) return next
  next[move.from.row][move.from.col] = null
  for (const cell of move.captures) next[cell.row][cell.col] = null
  const promoted = !piece.king && (
    piece.side === 'human' ? move.to.row === 0 : move.to.row === 7
  )
  next[move.to.row][move.to.col] = promoted ? { ...piece, king: true } : piece
  return next
}

function evaluate(board: Board, side: Side): number {
  let score = 0
  board.forEach((line, row) => line.forEach((piece, col) => {
    if (!piece) return
    const advance = piece.side === 'ai' ? 7 - row : row
    const value = (piece.king ? 175 : 100) + advance * 4 + (3.5 - Math.abs(3.5 - col)) * 3
    score += piece.side === side ? value : -value
  }))
  return score
}

function negamax(board: Board, side: Side, depth: number, alpha: number, beta: number): number {
  const moves = allMoves(board, side)
  if (!moves.length) return -100000
  if (depth === 0) return evaluate(board, side)

  let best = -Infinity
  for (const move of moves) {
    const value = -negamax(applyMove(board, move), other(side), depth - 1, -beta, -alpha)
    if (value > best) best = value
    if (best > alpha) alpha = best
    if (alpha >= beta) break
  }
  return best
}

function chooseMove(board: Board, difficulty: Difficulty): Move | null {
  const moves = allMoves(board, 'ai')
  if (!moves.length) return null

  let best = -Infinity
  let choice = moves[0]
  for (const move of moves) {
    let score = 0
    if (difficulty === 'super') {
      score = move.captures.length * 55 + Math.random() * 95
    } else if (difficulty === 'paplin') {
      const next = applyMove(board, move)
      const danger = Math.max(0, ...allMoves(next, 'human').map((reply) => reply.captures.length))
      const promoted = !board[move.from.row][move.from.col]?.king && next[move.to.row][move.to.col]?.king
      score = move.captures.length * 120 - danger * 45 + (promoted ? 55 : 0) + Math.random() * 6
    } else {
      score = -negamax(applyMove(board, move), 'human', 3, -Infinity, Infinity) + Math.random() * 5
    }
    if (score > best) {
      best = score
      choice = move
    }
  }
  return choice
}

export function CheckersGame({ onClose }: { onClose: () => void }) {
  const [board, setBoard] = useState<Board>(createBoard)
  const [turn, setTurn] = useState<Side>('human')
  const [selected, setSelected] = useState<Position | null>(null)
  const [targets, setTargets] = useState<Position[]>([])
  const [lastMove, setLastMove] = useState<Move | null>(null)
  const [winner, setWinner] = useState<Side | 'draw' | null>(null)
  const [difficulty, setDifficulty] = useState<Difficulty>('paplin')
  const [cursor, setCursor] = useState<Position>({ row: 7, col: 0 })
  const [quietMoves, setQuietMoves] = useState(0)
  const [animation, setAnimation] = useState<Animation | null>(null)
  const [ghostStyle, setGhostStyle] = useState<CSSProperties>({})
  const [ghostInstant, setGhostInstant] = useState(true)
  const boardRef = useRef<HTMLDivElement>(null)
  const ghostPlaced = useRef(false)

  const humanMoves = useMemo(() => allMoves(board, 'human'), [board])
  const activeWinner: Side | 'draw' | null = winner
    ?? (quietMoves >= 80 ? 'draw' : turn === 'human' && humanMoves.length === 0 ? 'ai' : null)

  const commitMove = useCallback((move: Move, nextTurn: Side) => {
    setBoard((current) => applyMove(current, move))
    setLastMove(move)
    setSelected(null)
    setTargets([])
    setTurn(nextTurn)
    setQuietMoves((value) => move.captures.length ? 0 : value + 1)
  }, [])

  const restart = useCallback(() => {
    setBoard(createBoard())
    setTurn('human')
    setSelected(null)
    setTargets([])
    setLastMove(null)
    setWinner(null)
    setQuietMoves(0)
    setCursor({ row: 7, col: 0 })
    setAnimation(null)
  }, [])

  const handleCellClick = useCallback((row: number, col: number) => {
    if (turn !== 'human' || activeWinner) return
    const chosen = selected
      ? humanMoves.find((move) => move.from.row === selected.row && move.from.col === selected.col
        && move.to.row === row && move.to.col === col)
      : undefined
    if (chosen) {
      commitMove(chosen, 'ai')
      return
    }

    const piece = board[row][col]
    if (piece?.side === 'human') {
      const pieceMoves = humanMoves.filter((move) => move.from.row === row && move.from.col === col)
      if (pieceMoves.length) {
        setSelected({ row, col })
        setTargets(pieceMoves.map((move) => move.to))
        setCursor({ row, col })
        return
      }
    }
    setSelected(null)
    setTargets([])
  }, [activeWinner, board, commitMove, humanMoves, selected, turn])

  useEffect(() => {
    if (turn !== 'ai' || activeWinner || animation) return
    const timer = window.setTimeout(() => {
      const move = chooseMove(board, difficulty)
      if (!move) {
        setWinner('human')
        return
      }
      ghostPlaced.current = false
      setGhostInstant(true)
      setAnimation({ move, step: -1 })
    }, difficulty === 'standoff' ? 620 : 420)
    return () => window.clearTimeout(timer)
  }, [activeWinner, animation, board, difficulty, turn])

  useEffect(() => {
    if (!animation) return
    const timer = window.setTimeout(() => {
      if (animation.step < animation.move.path.length - 1) {
        setAnimation({ ...animation, step: animation.step + 1 })
      } else {
        commitMove(animation.move, 'human')
        setAnimation(null)
      }
    }, 420)
    return () => window.clearTimeout(timer)
  }, [animation, commitMove])

  useEffect(() => {
    if (!animation) return
    const boardElement = boardRef.current
    const position = animation.step < 0 ? animation.move.from : animation.move.path[animation.step]
    const cell = boardElement?.querySelector(`[data-cell="${position.row}-${position.col}"]`)
    if (!boardElement || !cell) return
    const boardRect = boardElement.getBoundingClientRect()
    const rect = cell.getBoundingClientRect()
    setGhostStyle({
      width: rect.width,
      height: rect.height,
      transform: `translate(${rect.left - boardRect.left}px, ${rect.top - boardRect.top}px)`,
    })
    if (ghostPlaced.current) setGhostInstant(false)
    else ghostPlaced.current = true
  }, [animation])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      const target = event.target as HTMLElement | null
      if ((event.key === 'Enter' || event.key === ' ') && !target?.closest('button')) {
        event.preventDefault()
        handleCellClick(cursor.row, cursor.col)
        return
      }

      const direction: Position | null = event.key === 'ArrowUp' ? { row: -1, col: 0 }
        : event.key === 'ArrowDown' ? { row: 1, col: 0 }
          : event.key === 'ArrowLeft' ? { row: 0, col: -1 }
            : event.key === 'ArrowRight' ? { row: 0, col: 1 }
              : null
      if (!direction) return
      event.preventDefault()
      setCursor((current) => {
        let row = current.row
        let col = current.col
        for (let step = 0; step < 8; step++) {
          row += direction.row
          col += direction.col
          if (!onBoard(row, col)) return current
          if (isDark(row, col)) return { row, col }
        }
        return current
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cursor, handleCellClick, onClose])

  const capturedCells = animation && animation.step >= 0
    ? animation.move.captures.slice(0, animation.step + 1)
    : []
  const ghostPiece = animation ? board[animation.move.from.row][animation.move.from.col] : null
  const ghostKing = Boolean(ghostPiece?.king
    || animation && animation.step === animation.move.path.length - 1 && animation.move.to.row === 7)
  const humanCount = board.flat().filter((piece) => piece?.side === 'human').length
  const aiCount = board.flat().filter((piece) => piece?.side === 'ai').length
  const statusText = activeWinner === 'draw' ? 'Ничья'
    : activeWinner === 'human' ? 'Вы победили!'
      : activeWinner === 'ai' ? 'Компьютер победил'
        : turn === 'human' ? 'Ваш ход' : 'Компьютер думает…'

  return (
    <div className="secret-overlay secret-overlay--checkers" role="dialog" aria-modal="true" aria-label="Мини-игра Шашки">
      <div className="secret-card secret-card--checkers">
        <div className="secret-card__head">
          <h2>Шашки</h2>
          <button type="button" className="secret-card__close" onClick={onClose} aria-label="Закрыть игру">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="secret-card__hint">
          Вы — золотые снизу. Тап или клик по своей шашке, затем по клетке. Бить обязательно. С клавиатуры — стрелки и Enter.
        </p>
        <div className="checkers__levels" role="group" aria-label="Сложность компьютера">
          {LEVELS.map((level) => (
            <button
              type="button"
              key={level.id}
              className={`checkers__level${difficulty === level.id ? ' is-active' : ''}`}
              onClick={() => {
                setDifficulty(level.id)
                restart()
              }}
              aria-pressed={difficulty === level.id}
            >
              <span className={`checkers__dot checkers__dot--${level.tone}`} aria-hidden="true" />
              {level.label}
            </button>
          ))}
        </div>
        <p className="checkers__status" role="status">{statusText}</p>
        <div className="checkers__board" ref={boardRef} role="group" aria-label="Шашечная доска">
          {board.map((line, row) => line.map((piece, col) => {
            const key = `${row}-${col}`
            if (!isDark(row, col)) {
              return (
                <span
                  key={key}
                  data-cell={key}
                  className="checkers__cell checkers__cell--light"
                  aria-hidden="true"
                />
              )
            }

            const classes = ['checkers__cell', 'checkers__cell--dark']
            if (lastMove && (
              lastMove.from.row === row && lastMove.from.col === col
              || lastMove.to.row === row && lastMove.to.col === col
            )) classes.push('is-last')
            if (cursor.row === row && cursor.col === col) classes.push('is-cursor')
            if (selected?.row === row && selected.col === col) classes.push('is-selected')
            if (targets.some((cell) => cell.row === row && cell.col === col)) classes.push('is-target')
            if (animation && animation.move.from.row === row && animation.move.from.col === col) {
              classes.push('is-moving-origin')
            }
            if (capturedCells.some((cell) => cell.row === row && cell.col === col)) {
              classes.push('is-captured')
            }

            const label = `${FILES[col]}${8 - row}`
              + (piece ? piece.side === 'human' ? ' — ваша шашка' : ' — шашка бота' : '')
              + (piece?.king ? ' — дамка' : '')

            return (
              <button
                type="button"
                key={key}
                data-cell={key}
                className={classes.join(' ')}
                onClick={() => handleCellClick(row, col)}
                aria-label={label}
              >
                {piece && (
                  <span className={`checkers__piece checkers__piece--${piece.side}${piece.king ? ' checkers__piece--king' : ''}`}>
                    {piece.king && <Crown size={13} aria-hidden="true" />}
                  </span>
                )}
              </button>
            )
          }))}
          {animation && (
            <span
              className={`checkers__ghost${ghostInstant ? ' checkers__ghost--instant' : ''}`}
              style={ghostStyle}
              aria-hidden="true"
            >
              <span className={`checkers__piece checkers__piece--ai${ghostKing ? ' checkers__piece--king' : ''}`}>
                {ghostKing && <Crown size={13} aria-hidden="true" />}
              </span>
            </span>
          )}
        </div>
        <div className="secret-card__foot">
          <span>Ваши: <strong>{humanCount}</strong> · Бота: <strong>{aiCount}</strong></span>
          <button type="button" className="button button--gold button--sm" onClick={restart}>
            <RotateCcw size={14} aria-hidden="true" />
            Новая игра
          </button>
        </div>
      </div>
    </div>
  )
}
