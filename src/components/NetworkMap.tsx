import { EDGES, NODES, type GameState } from '../sim'

interface Props {
  state: GameState
  selectedNode: string | null
  onSelectNode: (id: string) => void
}

export function NetworkMap({ state, selectedNode, onSelectNode }: Props) {
  return (
    <svg className="network-map" viewBox="0 0 840 520" role="img" aria-label="Broms logistics network">
      <defs>
        <radialGradient id="nodeGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(62, 196, 180, 0.45)" />
          <stop offset="100%" stopColor="rgba(62, 196, 180, 0)" />
        </radialGradient>
        <filter id="softBlur">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      {/* Atmosphere blobs */}
      <circle cx="420" cy="260" r="160" fill="url(#nodeGlow)" filter="url(#softBlur)" opacity="0.7" />
      <circle cx="140" cy="120" r="70" fill="rgba(232, 168, 74, 0.12)" filter="url(#softBlur)" />
      <circle cx="700" cy="100" r="60" fill="rgba(94, 160, 220, 0.12)" filter="url(#softBlur)" />

      {EDGES.map((edge) => {
        const from = NODES.find((n) => n.id === edge.from)!
        const to = NODES.find((n) => n.id === edge.to)!
        const customerId = edge.to === 'depot' ? edge.from : edge.to
        const broken = state.nodes[customerId]!.routeBrokenUntilTick > state.tick
        const traffic = state.vehicles.filter(
          (v) =>
            v.routeCustomerId === customerId &&
            (v.status === 'enroute' || v.status === 'returning' || v.status === 'loading'),
        ).length
        return (
          <g key={edge.id}>
            <line
              x1={from.pos.x}
              y1={from.pos.y}
              x2={to.pos.x}
              y2={to.pos.y}
              className={`edge ${broken ? 'broken' : ''} ${traffic ? 'busy' : ''}`}
            />
            {broken && (
              <text
                x={(from.pos.x + to.pos.x) / 2}
                y={(from.pos.y + to.pos.y) / 2 - 10}
                className="edge-label fail"
              >
                BROKEN
              </text>
            )}
          </g>
        )
      })}

      {state.vehicles.map((v) => {
        if (v.status !== 'enroute' && v.status !== 'returning') return null
        const from = NODES.find((n) => n.id === v.fromId)
        const to = NODES.find((n) => n.id === v.toId)
        if (!from || !to) return null
        const t = v.travelTicks > 0 ? v.progress / v.travelTicks : 0
        const x = from.pos.x + (to.pos.x - from.pos.x) * t
        const y = from.pos.y + (to.pos.y - from.pos.y) * t
        return (
          <g key={v.id} className="vehicle-dot" transform={`translate(${x}, ${y})`}>
            <circle r={v.classId === 'truck' ? 8 : 6} className={`veh ${v.classId}`} />
            <title>
              {v.id} · {v.status} · {v.cargo.length} cargo
            </title>
          </g>
        )
      })}

      {NODES.map((node) => {
        const ns = state.nodes[node.id]!
        const selected = selectedNode === node.id
        const queue = ns.queue.length
        const idleHere =
          node.kind === 'depot'
            ? state.vehicles.filter((v) => v.status === 'idle' && (!v.routeCustomerId || true)).length
            : 0
        return (
          <g
            key={node.id}
            className={`node ${node.kind} ${selected ? 'selected' : ''}`}
            transform={`translate(${node.pos.x}, ${node.pos.y})`}
            onClick={() => onSelectNode(node.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelectNode(node.id)
            }}
          >
            <circle r={node.kind === 'depot' ? 34 : 26} className="node-ring" />
            <circle r={node.kind === 'depot' ? 26 : 18} className="node-core" />
            <text className="node-name" y={node.kind === 'depot' ? 52 : 42} textAnchor="middle">
              {node.name}
            </text>
            <text className="node-meta" y={node.kind === 'depot' ? 68 : 56} textAnchor="middle">
              {node.kind === 'depot'
                ? `Q ${queue}/${ns.capacity}${idleHere ? ` · ${idleHere} idle` : ''}`
                : `Demand ${ns.demand}/${ns.maxDemand}${
                    ns.routeBrokenUntilTick > state.tick ? ' · DOWN' : ''
                  }`}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
