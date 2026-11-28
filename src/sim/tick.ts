import { addVehicle, pushEvent } from './state'
import type { CargoKind, CargoPackage, GameState } from './types'
import {
  CARGO_DEFS,
  CUSTOMER_IDS,
  NODES,
  UPGRADE_COSTS,
  VEHICLE_CLASSES,
  XP_UNLOCKS,
  travelTicksFor,
} from './world'

function cargoName(kind: CargoKind): string {
  return kind === 'perishable' ? 'Perishable parcel' : 'Standard parcel'
}

function servedCustomerIds(state: GameState): string[] {
  const ids = new Set<string>()
  for (const v of state.vehicles) {
    if (v.routeCustomerId) ids.add(v.routeCustomerId)
  }
  return [...ids]
}

function spawnCargo(state: GameState): void {
  const depot = state.nodes.depot

  // Refresh customer demand slowly
  for (const id of CUSTOMER_IDS) {
    const c = state.nodes[id]
    if (c.demand < c.maxDemand && state.tick % 5 === 0) {
      c.demand += 1
    }
  }

  if (depot.queue.length >= depot.capacity) return

  const served = servedCustomerIds(state)
  const hungryServed = served.filter(
    (id) => state.nodes[id].demand > 0 && state.nodes[id].routeBrokenUntilTick <= state.tick,
  )
  const hungryOther = CUSTOMER_IDS.filter(
    (id) =>
      !served.includes(id) &&
      state.nodes[id].demand > 0 &&
      state.nodes[id].routeBrokenUntilTick <= state.tick,
  )

  // Prefer lanes the player is actually running so the hub can't soft-lock
  // with cargo for unserved destinations while an assigned van sits idle.
  const spare = depot.capacity - depot.queue.length
  let pool = hungryServed
  if (pool.length === 0 && spare >= Math.max(2, Math.ceil(depot.capacity * 0.35))) {
    pool = hungryOther
  } else if (pool.length > 0 && hungryOther.length > 0 && spare >= 3 && Math.random() < 0.15) {
    pool = hungryOther
  }
  if (pool.length === 0) return

  const spawnChance = 0.4 + Math.min(0.35, state.prestigeMult * 0.08)
  if (Math.random() > spawnChance) return

  const destId = pool[Math.floor(Math.random() * pool.length)]!
  const wantPerishable =
    state.upgrades.perishableLicense && Math.random() < 0.28 && state.xp >= XP_UNLOCKS.perishable
  const kind: CargoKind = wantPerishable ? 'perishable' : 'standard'
  const def = CARGO_DEFS[kind]
  const pkg: CargoPackage = {
    id: `c${state.nextCargoId++}`,
    kind,
    destId,
    size: def.size,
    payout: Math.round(def.payout * state.prestigeMult),
    spoilIn: def.spoilIn,
    createdTick: state.tick,
  }
  depot.queue.push(pkg)
}

/** When hub is jammed with cargo no assigned van can take, dump oldest unserved parcels. */
function relieveHubJam(state: GameState): void {
  const depot = state.nodes.depot
  if (depot.queue.length < depot.capacity) return

  const served = new Set(servedCustomerIds(state))
  const idleWaiting = state.vehicles.some(
    (v) =>
      v.status === 'idle' &&
      v.routeCustomerId &&
      !depot.queue.some((p) => p.destId === v.routeCustomerId && p.size <= freeSlots(v)),
  )
  if (!idleWaiting || served.size === 0) return

  const idx = depot.queue.findIndex((p) => !served.has(p.destId))
  if (idx < 0) return
  const [dumped] = depot.queue.splice(idx, 1)
  if (!dumped) return
  state.reputation = Math.max(0, state.reputation - 1)
  pushEvent(
    state,
    'fail',
    `Hub overflow dumped ${cargoName(dumped.kind)} for ${
      NODES.find((n) => n.id === dumped.destId)?.name ?? dumped.destId
    } (no lane assigned). Rep −1.`,
  )
}

function ageAndSpoil(state: GameState): void {
  const depot = state.nodes.depot
  const kept: CargoPackage[] = []
  for (const pkg of depot.queue) {
    if (pkg.spoilIn != null) {
      pkg.spoilIn -= 1
      if (pkg.spoilIn <= 0) {
        state.spoiledTotal += 1
        state.reputation = Math.max(0, state.reputation - 4)
        state.brokenRoutesTotal += 1
        const dest = state.nodes[pkg.destId]
        dest.routeBrokenUntilTick = state.tick + 35
        // Clear vehicle assignments on that lane
        for (const v of state.vehicles) {
          if (v.routeCustomerId === pkg.destId && v.status === 'idle') {
            v.routeCustomerId = null
          }
        }
        pushEvent(
          state,
          'fail',
          `${cargoName(pkg.kind)} spoiled at hub → ${NODES.find((n) => n.id === pkg.destId)?.name} lane BROKEN. Rep −4.`,
        )
        continue
      }
    }
    kept.push(pkg)
  }
  depot.queue = kept

  // Spoil cargo on vehicles too
  for (const v of state.vehicles) {
    const surviving: CargoPackage[] = []
    for (const pkg of v.cargo) {
      if (pkg.spoilIn != null) {
        pkg.spoilIn -= 1
        if (pkg.spoilIn <= 0) {
          state.spoiledTotal += 1
          state.reputation = Math.max(0, state.reputation - 6)
          state.cash = Math.max(0, state.cash - Math.round(pkg.payout * 0.5))
          const dest = state.nodes[pkg.destId]
          dest.routeBrokenUntilTick = state.tick + 50
          pushEvent(
            state,
            'fail',
            `In-transit spoil on ${v.id}! Cargo lost, lane broken, penalty billed.`,
          )
          v.status = 'returning'
          v.fromId = v.toId
          v.toId = 'depot'
          v.progress = 0
          v.travelTicks = travelTicksFor(pkg.destId, state.upgrades.routeSpeed, v.speed)
          continue
        }
      }
      surviving.push(pkg)
    }
    v.cargo = surviving
  }
}

function freeSlots(v: GameState['vehicles'][0]): number {
  const used = v.cargo.reduce((s, c) => s + c.size, 0)
  return v.slots - used
}

function processVehicles(state: GameState): void {
  const depot = state.nodes.depot

  for (const v of state.vehicles) {
    if (!v.routeCustomerId) continue
    const customerId = v.routeCustomerId
    const customer = state.nodes[customerId]
    if (customer.routeBrokenUntilTick > state.tick) {
      if (v.status === 'idle') v.routeCustomerId = null
      continue
    }

    if (v.status === 'idle') {
      // Find cargo for this customer
      const idx = depot.queue.findIndex((p) => p.destId === customerId && p.size <= freeSlots(v))
      if (idx >= 0) {
        v.status = 'loading'
        v.loadProgress = 0
        v.loadTicksNeeded = CARGO_DEFS[depot.queue[idx]!.kind].loadTicks
        v.fromId = 'depot'
        v.toId = customerId
      }
      continue
    }

    if (v.status === 'loading') {
      v.loadProgress += 1
      if (v.loadProgress >= v.loadTicksNeeded) {
        // Pull as many packages as fit for this dest
        while (freeSlots(v) > 0) {
          const i = depot.queue.findIndex((p) => p.destId === customerId && p.size <= freeSlots(v))
          if (i < 0) break
          const [pkg] = depot.queue.splice(i, 1)
          if (pkg) v.cargo.push(pkg)
        }
        if (v.cargo.length === 0) {
          v.status = 'idle'
          continue
        }
        v.status = 'enroute'
        v.progress = 0
        v.travelTicks = travelTicksFor(customerId, state.upgrades.routeSpeed, v.speed)
      }
      continue
    }

    if (v.status === 'enroute' || v.status === 'returning') {
      v.progress += 1
      if (v.progress >= v.travelTicks) {
        if (v.status === 'enroute') {
          v.status = 'unloading'
          v.loadProgress = 0
          v.loadTicksNeeded = Math.max(1, v.cargo.length)
        } else {
          v.status = 'idle'
          v.fromId = 'depot'
          v.toId = 'depot'
          v.progress = 0
        }
      }
      continue
    }

    if (v.status === 'unloading') {
      v.loadProgress += 1
      if (v.loadProgress >= v.loadTicksNeeded) {
        let earned = 0
        let delivered = 0
        for (const pkg of v.cargo) {
          earned += pkg.payout
          delivered += 1
          customer.demand = Math.max(0, customer.demand - 1)
        }
        v.cargo = []
        state.cash += earned
        state.xp += delivered * 2
        state.reputation = Math.min(100, state.reputation + (delivered > 1 ? 1 : 0))
        state.lifetimeDeliveries += delivered
        state.deliveriesWindow.push(delivered)
        if (state.deliveriesWindow.length > 60) state.deliveriesWindow.shift()
        const throughput = state.deliveriesWindow.reduce((a, b) => a + b, 0)
        if (throughput > state.peakThroughput) state.peakThroughput = throughput

        if (earned > 0) {
          pushEvent(
            state,
            'earn',
            `Delivered ${delivered} to ${NODES.find((n) => n.id === customerId)?.name} (+$${earned}).`,
          )
        }

        v.status = 'returning'
        v.fromId = customerId
        v.toId = 'depot'
        v.progress = 0
        v.travelTicks = travelTicksFor(customerId, state.upgrades.routeSpeed, v.speed)
      }
    }
  }
}

function upkeep(state: GameState): void {
  // Light fleet drain so idle networks don't print money, but early jam
  // shouldn't bankrupt the player before they can buy a buffer.
  if (state.tick > 0 && state.tick % 40 === 0) {
    const fleet = state.vehicles.length
    const cost = Math.max(1, Math.floor(fleet * state.prestigeMult))
    state.cash = Math.max(0, state.cash - cost)
  }
}

function checkSoftWall(state: GameState): void {
  if (state.softWallReached) return
  if (
    state.lifetimeDeliveries >= XP_UNLOCKS.prestigeSoftWallDeliveries &&
    state.cash >= XP_UNLOCKS.prestigeSoftWallCash
  ) {
    state.softWallReached = true
    pushEvent(
      state,
      'prestige',
      'Soft wall reached — Ascend is available. Franchise reset keeps permanent multipliers.',
    )
  }
}

export function tickOnce(state: GameState): void {
  state.tick += 1
  spawnCargo(state)
  ageAndSpoil(state)
  relieveHubJam(state)
  processVehicles(state)
  upkeep(state)
  checkSoftWall(state)
  state.lastRealMs = Date.now()
}

export function runTicks(state: GameState, count: number): void {
  const n = Math.max(0, Math.floor(count))
  for (let i = 0; i < n; i++) tickOnce(state)
}

export function buyUpgrade(
  state: GameState,
  kind: 'van' | 'truck' | 'depotSlot' | 'routeSpeed' | 'perishable',
): boolean {
  if (kind === 'van') {
    const cost = UPGRADE_COSTS.van(state.upgrades.vans)
    if (state.cash < cost) return false
    state.cash -= cost
    addVehicle(state, 'van')
    pushEvent(state, 'unlock', `Bought ${VEHICLE_CLASSES.van.label} (−$${cost}).`)
    return true
  }
  if (kind === 'truck') {
    if (state.xp < XP_UNLOCKS.truck) {
      pushEvent(state, 'info', `Trucks unlock at ${XP_UNLOCKS.truck} XP.`)
      return false
    }
    const cost = UPGRADE_COSTS.truck(state.upgrades.trucks)
    if (state.cash < cost) return false
    state.cash -= cost
    addVehicle(state, 'truck')
    pushEvent(state, 'unlock', `Bought ${VEHICLE_CLASSES.truck.label} (−$${cost}).`)
    return true
  }
  if (kind === 'depotSlot') {
    const cost = UPGRADE_COSTS.depotSlot(state.upgrades.depotSlots)
    if (state.cash < cost) return false
    state.cash -= cost
    state.upgrades.depotSlots += 1
    state.nodes.depot.capacity += 4
    pushEvent(state, 'unlock', `Depot slots +4 (cap ${state.nodes.depot.capacity}).`)
    return true
  }
  if (kind === 'routeSpeed') {
    const cost = UPGRADE_COSTS.routeSpeed(state.upgrades.routeSpeed)
    if (state.cash < cost) return false
    state.cash -= cost
    state.upgrades.routeSpeed += 1
    pushEvent(state, 'unlock', `Lane speed upgraded (tier ${state.upgrades.routeSpeed}).`)
    return true
  }
  if (kind === 'perishable') {
    if (state.upgrades.perishableLicense) return false
    if (state.xp < XP_UNLOCKS.perishable) {
      pushEvent(state, 'info', `Perishable license needs ${XP_UNLOCKS.perishable} XP.`)
      return false
    }
    const cost = UPGRADE_COSTS.perishableLicense
    if (state.cash < cost) return false
    state.cash -= cost
    state.upgrades.perishableLicense = true
    pushEvent(
      state,
      'unlock',
      'Perishable license online — higher payouts, but spoil breaks lanes. Harsh.',
    )
    return true
  }
  return false
}

export function canAscend(state: GameState): boolean {
  return state.softWallReached || state.lifetimeDeliveries >= XP_UNLOCKS.prestigeSoftWallDeliveries
}

export function prestigeSnapshot(state: GameState): {
  prestigeTokens: number
  prestigeMult: number
  ascendCount: number
  tokensGained: number
} {
  const tokensGained = Math.max(
    1,
    Math.floor(state.peakThroughput / 5) + Math.floor(state.lifetimeDeliveries / 30),
  )
  const prestigeTokens = state.prestigeTokens + tokensGained
  return {
    prestigeTokens,
    prestigeMult: 1 + prestigeTokens * 0.08,
    ascendCount: state.ascendCount + 1,
    tokensGained,
  }
}
