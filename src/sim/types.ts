export type CargoKind = 'standard' | 'perishable'
export type NodeKind = 'depot' | 'customer'
export type VehicleStatus = 'idle' | 'loading' | 'enroute' | 'unloading' | 'returning'
export type SpeedMode = 0 | 1 | 5 | 20

export interface Vec2 {
  x: number
  y: number
}

export interface NodeDef {
  id: string
  kind: NodeKind
  name: string
  pos: Vec2
}

export interface EdgeDef {
  id: string
  from: string
  to: string
  baseTravelTicks: number
}

export interface NodeState {
  id: string
  /** Depot outbound queue / customer inbound waiting */
  queue: CargoPackage[]
  capacity: number
  /** Customer demand waiting to be fulfilled (pull) */
  demand: number
  maxDemand: number
  /** Broken route flag (harsh failure) */
  routeBrokenUntilTick: number
}

export interface CargoPackage {
  id: string
  kind: CargoKind
  destId: string
  size: number
  payout: number
  /** Ticks remaining before spoil; null = no expiry */
  spoilIn: number | null
  createdTick: number
}

export interface Vehicle {
  id: string
  classId: 'van' | 'truck'
  status: VehicleStatus
  /** Assigned customer lane (depot ↔ customer) */
  routeCustomerId: string | null
  cargo: CargoPackage[]
  slots: number
  speed: number
  /** Progress along current edge 0..travelTicks */
  progress: number
  travelTicks: number
  fromId: string
  toId: string
  loadProgress: number
  loadTicksNeeded: number
}

export interface UpgradeLevels {
  vans: number
  trucks: number
  depotSlots: number
  routeSpeed: number
  perishableLicense: boolean
  autoHintSeen: boolean
}

export interface GameEvent {
  tick: number
  kind: 'info' | 'earn' | 'fail' | 'unlock' | 'prestige'
  text: string
}

export interface GameState {
  version: 1
  tick: number
  lastRealMs: number
  speed: SpeedMode
  cash: number
  xp: number
  reputation: number
  prestigeTokens: number
  prestigeMult: number
  ascendCount: number
  nodes: Record<string, NodeState>
  vehicles: Vehicle[]
  upgrades: UpgradeLevels
  events: GameEvent[]
  lifetimeDeliveries: number
  deliveriesWindow: number[]
  peakThroughput: number
  softWallReached: boolean
  nextCargoId: number
  nextVehicleId: number
  spoiledTotal: number
  brokenRoutesTotal: number
}

export interface LeaderboardEntry {
  name: string
  peakThroughput: number
  lifetimeDeliveries: number
  ascendCount: number
  prestigeTokens: number
  at: number
}
