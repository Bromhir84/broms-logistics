import type { GameState, LeaderboardEntry } from '../sim/types'

const KEY = 'broms-logistics-leaderboard-v1'
const SEED: LeaderboardEntry[] = [
  { name: 'LaneShark', peakThroughput: 42, lifetimeDeliveries: 210, ascendCount: 2, prestigeTokens: 8, at: 0 },
  { name: 'HubRunner', peakThroughput: 31, lifetimeDeliveries: 140, ascendCount: 1, prestigeTokens: 4, at: 0 },
  { name: 'ParcelFox', peakThroughput: 18, lifetimeDeliveries: 70, ascendCount: 0, prestigeTokens: 0, at: 0 },
]

/** Thin stub API — localStorage stand-in for async submit/fetch */
export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  await delay(120)
  const raw = localStorage.getItem(KEY)
  if (!raw) {
    localStorage.setItem(KEY, JSON.stringify(SEED))
    return [...SEED]
  }
  try {
    return JSON.parse(raw) as LeaderboardEntry[]
  } catch {
    return [...SEED]
  }
}

export async function submitScore(
  name: string,
  state: GameState,
): Promise<LeaderboardEntry[]> {
  await delay(180)
  const board = await fetchLeaderboard()
  const entry: LeaderboardEntry = {
    name: name.trim().slice(0, 18) || 'Operator',
    peakThroughput: state.peakThroughput,
    lifetimeDeliveries: state.lifetimeDeliveries,
    ascendCount: state.ascendCount,
    prestigeTokens: state.prestigeTokens,
    at: Date.now(),
  }
  const next = [...board.filter((e) => e.name !== entry.name), entry]
    .sort((a, b) => b.peakThroughput - a.peakThroughput || b.lifetimeDeliveries - a.lifetimeDeliveries)
    .slice(0, 12)
  localStorage.setItem(KEY, JSON.stringify(next))
  return next
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}
