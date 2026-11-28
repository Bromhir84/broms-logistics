import type { EdgeDef, NodeDef } from './types'

/** Fixed abstract network: 1 depot + 3 customers */
export const NODES: NodeDef[] = [
  { id: 'depot', kind: 'depot', name: 'Broms Hub', pos: { x: 420, y: 260 } },
  { id: 'harbor', kind: 'customer', name: 'Harbor Point', pos: { x: 140, y: 120 } },
  { id: 'ridge', kind: 'customer', name: 'Ridge Mill', pos: { x: 700, y: 100 } },
  { id: 'metro', kind: 'customer', name: 'Metro Plaza', pos: { x: 520, y: 420 } },
]

export const EDGES: EdgeDef[] = [
  { id: 'e-harbor', from: 'depot', to: 'harbor', baseTravelTicks: 18 },
  { id: 'e-ridge', from: 'depot', to: 'ridge', baseTravelTicks: 22 },
  { id: 'e-metro', from: 'depot', to: 'metro', baseTravelTicks: 14 },
]

export const CUSTOMER_IDS = NODES.filter((n) => n.kind === 'customer').map((n) => n.id)

export const CARGO_DEFS = {
  standard: { size: 1, payout: 28, spoilIn: null as number | null, loadTicks: 2 },
  perishable: { size: 1, payout: 55, spoilIn: 40, loadTicks: 2 },
} as const

export const VEHICLE_CLASSES = {
  van: { slots: 2, speed: 1, cost: 120, label: 'Courier Van' },
  truck: { slots: 5, speed: 0.75, cost: 420, label: 'Freight Truck' },
} as const

export const UPGRADE_COSTS = {
  van: (owned: number) => Math.floor(120 * Math.pow(1.45, owned)),
  truck: (owned: number) => Math.floor(420 * Math.pow(1.5, owned)),
  depotSlot: (level: number) => Math.floor(90 * Math.pow(1.55, level)),
  routeSpeed: (level: number) => Math.floor(150 * Math.pow(1.7, level)),
  perishableLicense: 350,
} as const

export const XP_UNLOCKS = {
  perishable: 80,
  truck: 140,
  prestigeSoftWallDeliveries: 45,
  prestigeSoftWallCash: 800,
} as const

/** Offline catch-up soft cap (~2 hours at 1 tick / 400ms ≈ 18k ticks; use generous soft cap) */
export const OFFLINE_SOFT_CAP_TICKS = 3600
export const TICK_MS = 400

export function edgeForCustomer(customerId: string): EdgeDef {
  const edge = EDGES.find((e) => e.to === customerId || e.from === customerId)
  if (!edge) throw new Error(`No edge for ${customerId}`)
  return edge
}

export function travelTicksFor(customerId: string, routeSpeedLevel: number, vehicleSpeed: number): number {
  const base = edgeForCustomer(customerId).baseTravelTicks
  const roadMult = Math.max(0.45, 1 - routeSpeedLevel * 0.12)
  return Math.max(4, Math.round(base * roadMult / vehicleSpeed))
}
