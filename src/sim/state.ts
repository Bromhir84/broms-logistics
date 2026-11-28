import type { GameEvent, GameState, Vehicle } from './types'
import { CUSTOMER_IDS, NODES, VEHICLE_CLASSES } from './world'

export function pushEvent(state: GameState, kind: GameEvent['kind'], text: string): void {
  state.events.unshift({ tick: state.tick, kind, text })
  if (state.events.length > 40) state.events.length = 40
}

function makeVehicle(
  id: string,
  classId: 'van' | 'truck',
): Vehicle {
  const cls = VEHICLE_CLASSES[classId]
  return {
    id,
    classId,
    status: 'idle',
    routeCustomerId: null,
    cargo: [],
    slots: cls.slots,
    speed: cls.speed,
    progress: 0,
    travelTicks: 0,
    fromId: 'depot',
    toId: 'depot',
    loadProgress: 0,
    loadTicksNeeded: 0,
  }
}

export function createInitialState(prestige?: {
  prestigeTokens: number
  prestigeMult: number
  ascendCount: number
}): GameState {
  const nodes: GameState['nodes'] = {}
  for (const n of NODES) {
    if (n.kind === 'depot') {
      nodes[n.id] = {
        id: n.id,
        queue: [],
        capacity: 8,
        demand: 0,
        maxDemand: 0,
        routeBrokenUntilTick: 0,
      }
    } else {
      nodes[n.id] = {
        id: n.id,
        queue: [],
        capacity: 6,
        demand: 3,
        maxDemand: 6,
        routeBrokenUntilTick: 0,
      }
    }
  }

  const startVans = 1 + Math.min(2, Math.floor((prestige?.ascendCount ?? 0) / 1))
  const vehicles: Vehicle[] = []
  for (let i = 0; i < startVans; i++) {
    vehicles.push(makeVehicle(`v${i + 1}`, 'van'))
  }

  const mult = prestige?.prestigeMult ?? 1

  return {
    version: 1,
    tick: 0,
    lastRealMs: Date.now(),
    speed: 1,
    cash: Math.round(80 * mult),
    xp: 0,
    reputation: 10,
    prestigeTokens: prestige?.prestigeTokens ?? 0,
    prestigeMult: mult,
    ascendCount: prestige?.ascendCount ?? 0,
    nodes,
    vehicles,
    upgrades: {
      vans: startVans,
      trucks: 0,
      depotSlots: 0,
      routeSpeed: 0,
      perishableLicense: false,
      autoHintSeen: false,
    },
    events: [
      {
        tick: 0,
        kind: 'info',
        text:
          prestige && prestige.ascendCount > 0
            ? `Franchise reset #${prestige.ascendCount}. Throughput ×${mult.toFixed(2)} retained.`
            : 'Broms Hub online. Assign a van to a lane and clear the queue.',
      },
    ],
    lifetimeDeliveries: 0,
    deliveriesWindow: [],
    peakThroughput: 0,
    softWallReached: false,
    nextCargoId: 1,
    nextVehicleId: startVans + 1,
    spoiledTotal: 0,
    brokenRoutesTotal: 0,
  }
}

export function serialize(state: GameState): string {
  return JSON.stringify({ ...state, lastRealMs: Date.now() })
}

export function deserialize(raw: string): GameState | null {
  try {
    const data = JSON.parse(raw) as GameState
    if (data.version !== 1 || !data.nodes || !data.vehicles) return null
    return data
  } catch {
    return null
  }
}

export const SAVE_KEY = 'broms-logistics-save-v1'

export function saveGame(state: GameState): void {
  localStorage.setItem(SAVE_KEY, serialize(state))
}

export function loadGame(): GameState | null {
  const raw = localStorage.getItem(SAVE_KEY)
  if (!raw) return null
  return deserialize(raw)
}

export function clearSave(): void {
  localStorage.removeItem(SAVE_KEY)
}

export function assignVehicle(state: GameState, vehicleId: string, customerId: string | null): void {
  const v = state.vehicles.find((x) => x.id === vehicleId)
  if (!v) return
  if (v.status !== 'idle' || v.cargo.length > 0) {
    pushEvent(state, 'info', `${v.id} is busy — wait until idle to reassign.`)
    return
  }
  if (customerId && !CUSTOMER_IDS.includes(customerId)) return
  if (customerId) {
    const node = state.nodes[customerId]
    if (node.routeBrokenUntilTick > state.tick) {
      pushEvent(state, 'fail', `${NODES.find((n) => n.id === customerId)?.name ?? customerId} lane is broken.`)
      return
    }
  }
  v.routeCustomerId = customerId
  pushEvent(
    state,
    'info',
    customerId
      ? `${v.id} assigned to ${NODES.find((n) => n.id === customerId)?.name ?? customerId}.`
      : `${v.id} unassigned.`,
  )
}

export function addVehicle(state: GameState, classId: 'van' | 'truck'): Vehicle {
  const v = makeVehicle(`v${state.nextVehicleId++}`, classId)
  state.vehicles.push(v)
  if (classId === 'van') state.upgrades.vans += 1
  else state.upgrades.trucks += 1
  return v
}
