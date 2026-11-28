import { UPGRADE_COSTS, VEHICLE_CLASSES, XP_UNLOCKS, type GameState } from '../sim'

interface Props {
  state: GameState
  onUpgrade: (kind: 'van' | 'truck' | 'depotSlot' | 'routeSpeed' | 'perishable') => void
}

export function UpgradesPanel({ state, onUpgrade }: Props) {
  const u = state.upgrades
  const items: {
    kind: 'van' | 'truck' | 'depotSlot' | 'routeSpeed' | 'perishable'
    label: string
    detail: string
    cost: number
    locked?: string
    done?: boolean
  }[] = [
    {
      kind: 'van',
      label: VEHICLE_CLASSES.van.label,
      detail: 'Fixes idle capacity — more concurrent lanes.',
      cost: UPGRADE_COSTS.van(u.vans),
    },
    {
      kind: 'truck',
      label: VEHICLE_CLASSES.truck.label,
      detail: '5 slots, slower — clears fat hub queues.',
      cost: UPGRADE_COSTS.truck(u.trucks),
      locked: state.xp < XP_UNLOCKS.truck ? `${XP_UNLOCKS.truck} XP` : undefined,
    },
    {
      kind: 'depotSlot',
      label: 'Depot buffer +4',
      detail: 'Stops overflow when vans lag demand.',
      cost: UPGRADE_COSTS.depotSlot(u.depotSlots),
    },
    {
      kind: 'routeSpeed',
      label: `Lane speed tier ${u.routeSpeed + 1}`,
      detail: 'Shortens travel — cuts perishable spoil risk.',
      cost: UPGRADE_COSTS.routeSpeed(u.routeSpeed),
    },
    {
      kind: 'perishable',
      label: 'Perishable license',
      detail: 'Premium payouts. Spoil breaks lanes — harsh.',
      cost: UPGRADE_COSTS.perishableLicense,
      locked: state.xp < XP_UNLOCKS.perishable ? `${XP_UNLOCKS.perishable} XP` : undefined,
      done: u.perishableLicense,
    },
  ]

  return (
    <section className="panel upgrades-panel">
      <h2>Upgrades</h2>
      <ul className="upgrade-list">
        {items.map((item) => (
          <li key={item.kind}>
            <div>
              <strong>{item.label}</strong>
              <p>{item.detail}</p>
            </div>
            <button
              type="button"
              disabled={!!item.done || !!item.locked || state.cash < item.cost}
              onClick={() => onUpgrade(item.kind)}
            >
              {item.done ? 'Owned' : item.locked ? item.locked : `$${item.cost}`}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
