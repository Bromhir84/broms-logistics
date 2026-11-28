import { NODES, type GameState } from '../sim'

interface Props {
  state: GameState
  nodeId: string | null
}

export function NodeInspector({ state, nodeId }: Props) {
  if (!nodeId) {
    return (
      <section className="panel inspector">
        <h2>Inspector</h2>
        <p className="hint">Select a node on the network.</p>
      </section>
    )
  }
  const def = NODES.find((n) => n.id === nodeId)
  const ns = state.nodes[nodeId]
  if (!def || !ns) return null

  const byKind = ns.queue.reduce(
    (acc, c) => {
      acc[c.kind] = (acc[c.kind] ?? 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )
  const byDest = ns.queue.reduce(
    (acc, c) => {
      acc[c.destId] = (acc[c.destId] ?? 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )

  return (
    <section className="panel inspector">
      <h2>{def.name}</h2>
      <p className="eyebrow">{def.kind === 'depot' ? 'Depot' : 'Customer demand'}</p>
      {def.kind === 'depot' ? (
        <>
          <p>
            Queue <strong>{ns.queue.length}</strong> / {ns.capacity}
          </p>
          <p className="hint">
            {Object.entries(byKind)
              .map(([k, n]) => `${n} ${k}`)
              .join(' · ') || 'Empty — waiting for demand spawn.'}
          </p>
          <p className="hint">
            {Object.entries(byDest)
              .map(
                ([id, n]) =>
                  `${n}→${NODES.find((node) => node.id === id)?.name ?? id}`,
              )
              .join(' · ') || null}
          </p>
          {ns.queue.length >= ns.capacity && (
            <p className="warn">
              Hub full — assign more lanes, buy buffer, or clear mismatched cargo.
            </p>
          )}
        </>
      ) : (
        <>
          <p>
            Demand <strong>{ns.demand}</strong> / {ns.maxDemand}
          </p>
          {ns.routeBrokenUntilTick > state.tick ? (
            <p className="warn">
              Lane broken for {ns.routeBrokenUntilTick - state.tick} ticks after harsh failure.
            </p>
          ) : (
            <p className="hint">Assign a vehicle to this lane to pull parcels from the hub.</p>
          )}
        </>
      )}
    </section>
  )
}
