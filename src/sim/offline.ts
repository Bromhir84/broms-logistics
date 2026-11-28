import type { GameState } from './types'
import { OFFLINE_SOFT_CAP_TICKS, TICK_MS } from './world'
import { runTicks } from './tick'

export function applyOfflineProgress(state: GameState): { ticks: number; capped: boolean } {
  const elapsed = Date.now() - (state.lastRealMs || Date.now())
  if (elapsed < TICK_MS * 2) {
    state.lastRealMs = Date.now()
    return { ticks: 0, capped: false }
  }
  const rawTicks = Math.floor(elapsed / TICK_MS)
  const capped = rawTicks > OFFLINE_SOFT_CAP_TICKS
  const ticks = Math.min(rawTicks, OFFLINE_SOFT_CAP_TICKS)
  if (ticks > 0) {
    // Offline runs at effective 1x with current assignments (idle-friendly)
    const prevSpeed = state.speed
    state.speed = 1
    runTicks(state, ticks)
    state.speed = prevSpeed
  }
  state.lastRealMs = Date.now()
  return { ticks, capped }
}
