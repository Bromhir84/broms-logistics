import { useEffect, useState } from 'react'
import { fetchLeaderboard, submitScore } from '../leaderboard/stub'
import type { GameState, LeaderboardEntry } from '../sim'

interface Props {
  open: boolean
  onClose: () => void
  state: GameState
}

export function LeaderboardModal({ open, onClose, state }: Props) {
  const [board, setBoard] = useState<LeaderboardEntry[]>([])
  const [name, setName] = useState('Operator')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    fetchLeaderboard().then((rows) => {
      if (!cancelled) setBoard(rows)
    })
    return () => {
      cancelled = true
    }
  }, [open])

  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-label="Leaderboard"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>Throughput board</h2>
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </header>
        <p className="hint">Async stub — scores stored locally until a thin API is wired.</p>
        <ol className="board">
          {board.map((row, i) => (
            <li key={`${row.name}-${i}`}>
              <span className="rank">{i + 1}</span>
              <span className="name">{row.name}</span>
              <span className="score">
                peak {row.peakThroughput} · {row.lifetimeDeliveries} deliv · ×
                {row.ascendCount} ascend
              </span>
            </li>
          ))}
        </ol>
        <form
          className="submit-row"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            try {
              const next = await submitScore(name, state)
              setBoard(next)
            } finally {
              setBusy(false)
            }
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={18}
            aria-label="Operator name"
          />
          <button type="submit" disabled={busy}>
            {busy ? 'Submitting…' : 'Submit peak'}
          </button>
        </form>
      </div>
    </div>
  )
}
