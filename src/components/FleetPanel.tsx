import { CUSTOMER_IDS, NODES, type GameState } from '../sim'

interface Props {
  state: GameState
  selectedVehicle: string | null
  onSelectVehicle: (id: string | null) => void
  onAssign: (vehicleId: string, customerId: string | null) => void
}

export function FleetPanel({ state, selectedVehicle, onSelectVehicle, onAssign }: Props) {
  return (
    <section className="panel fleet-panel">
      <h2>Fleet</h2>
      <ul className="fleet-list">
        {state.vehicles.map((v) => {
          const dest = v.routeCustomerId
            ? NODES.find((n) => n.id === v.routeCustomerId)?.name
            : 'Unassigned'
          const selected = selectedVehicle === v.id
          return (
            <li key={v.id} className={selected ? 'selected' : ''}>
              <button type="button" className="fleet-row" onClick={() => onSelectVehicle(v.id)}>
                <span className="fleet-id">
                  {v.id} · {v.classId === 'truck' ? 'Truck' : 'Van'}
                </span>
                <span className={`status ${v.status}`}>{v.status}</span>
                <span className="fleet-meta">
                  {dest} · {v.cargo.length}/{v.slots} slots
                </span>
              </button>
              {selected && (
                <div className="assign-row">
                  <span>Lane</span>
                  <select
                    value={v.routeCustomerId ?? ''}
                    onChange={(e) => onAssign(v.id, e.target.value || null)}
                    disabled={v.status !== 'idle' || v.cargo.length > 0}
                  >
                    <option value="">— none —</option>
                    {CUSTOMER_IDS.map((id) => {
                      const broken = state.nodes[id]!.routeBrokenUntilTick > state.tick
                      return (
                        <option key={id} value={id} disabled={broken}>
                          {NODES.find((n) => n.id === id)?.name}
                          {broken ? ' (broken)' : ''}
                        </option>
                      )
                    })}
                  </select>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="hint">Idle vans + full hub queue = bottleneck. Assign lanes.</p>
    </section>
  )
}
