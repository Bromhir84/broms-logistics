import { useCallback, useEffect, useRef, useState } from 'react'
import {
  applyOfflineProgress,
  assignVehicle,
  buyUpgrade,
  canAscend,
  clearSave,
  createInitialState,
  loadGame,
  prestigeSnapshot,
  pushEvent,
  runTicks,
  saveGame,
  type GameState,
  type SpeedMode,
  TICK_MS,
} from '../sim'

export function useGame() {
  const [state, setState] = useState<GameState>(() => {
    const loaded = loadGame()
    if (loaded) {
      const { ticks, capped } = applyOfflineProgress(loaded)
      if (ticks > 0) {
        pushEvent(
          loaded,
          'info',
          capped
            ? `Offline catch-up: ${ticks} ticks (soft-capped).`
            : `Offline catch-up: ${ticks} ticks while you were away.`,
        )
      }
      return loaded
    }
    return createInitialState()
  })

  const stateRef = useRef(state)
  stateRef.current = state

  const [selectedVehicle, setSelectedVehicle] = useState<string | null>(null)
  const [selectedNode, setSelectedNode] = useState<string | null>('depot')

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = stateRef.current
      if (s.speed === 0) return
      const copy = structuredClone(s)
      runTicks(copy, copy.speed)
      setState(copy)
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => {
      saveGame(stateRef.current)
    }, 5000)
    return () => window.clearInterval(id)
  }, [])

  const mutate = useCallback((fn: (s: GameState) => void) => {
    setState((prev) => {
      const next = structuredClone(prev)
      fn(next)
      return next
    })
  }, [])

  const setSpeed = useCallback(
    (speed: SpeedMode) => {
      mutate((s) => {
        s.speed = speed
      })
    },
    [mutate],
  )

  const assign = useCallback(
    (vehicleId: string, customerId: string | null) => {
      mutate((s) => assignVehicle(s, vehicleId, customerId))
    },
    [mutate],
  )

  const upgrade = useCallback(
    (kind: 'van' | 'truck' | 'depotSlot' | 'routeSpeed' | 'perishable') => {
      mutate((s) => {
        buyUpgrade(s, kind)
      })
    },
    [mutate],
  )

  const doSave = useCallback(() => {
    saveGame(stateRef.current)
    mutate((s) => pushEvent(s, 'info', 'Save written.'))
  }, [mutate])

  const doLoad = useCallback(() => {
    const loaded = loadGame()
    if (!loaded) {
      mutate((s) => pushEvent(s, 'info', 'No save found.'))
      return
    }
    const { ticks, capped } = applyOfflineProgress(loaded)
    if (ticks > 0) {
      pushEvent(
        loaded,
        'info',
        capped
          ? `Loaded with ${ticks} offline ticks (capped).`
          : `Loaded with ${ticks} offline ticks.`,
      )
    }
    setState(loaded)
  }, [mutate])

  const doAscend = useCallback(() => {
    const s = stateRef.current
    if (!canAscend(s)) return
    const snap = prestigeSnapshot(s)
    const next = createInitialState(snap)
    pushEvent(
      next,
      'prestige',
      `Ascended! +${snap.tokensGained} prestige tokens. Throughput ×${snap.prestigeMult.toFixed(2)}.`,
    )
    setState(next)
    saveGame(next)
  }, [])

  const doReset = useCallback(() => {
    clearSave()
    const next = createInitialState()
    setState(next)
  }, [])

  return {
    state,
    selectedVehicle,
    setSelectedVehicle,
    selectedNode,
    setSelectedNode,
    setSpeed,
    assign,
    upgrade,
    doSave,
    doLoad,
    doAscend,
    doReset,
    canAscend: canAscend(state),
  }
}
