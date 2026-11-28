import { useState } from 'react'
import { EventLog } from './components/EventLog'
import { FleetPanel } from './components/FleetPanel'
import { LeaderboardModal } from './components/LeaderboardModal'
import { NetworkMap } from './components/NetworkMap'
import { NodeInspector } from './components/NodeInspector'
import { UpgradesPanel } from './components/UpgradesPanel'
import { useGame } from './hooks/useGame'
import type { SpeedMode } from './sim'
import './App.css'

const SPEEDS: { value: SpeedMode; label: string }[] = [
  { value: 0, label: 'Pause' },
  { value: 1, label: '1×' },
  { value: 5, label: '5×' },
  { value: 20, label: 'Max' },
]

export default function App() {
  const game = useGame()
  const { state } = game
  const [boardOpen, setBoardOpen] = useState(false)
  const throughput = state.deliveriesWindow.reduce((a, b) => a + b, 0)

  return (
    <div className="app-shell">
      <div className="atmosphere" aria-hidden />
      <header className="hero-chrome">
        <div className="brand-block">
          <p className="brand-mark">Broms</p>
          <h1>Incremental Logistics</h1>
          <p className="tagline">Route cargo. Clear the jam. Compound throughput.</p>
        </div>
        <div className="hud">
          <div className="stat">
            <span className="label">Cash</span>
            <strong>${state.cash}</strong>
          </div>
          <div className="stat">
            <span className="label">XP</span>
            <strong>{state.xp}</strong>
          </div>
          <div className="stat">
            <span className="label">Rep</span>
            <strong>{state.reputation}</strong>
          </div>
          <div className="stat">
            <span className="label">Peak /60t</span>
            <strong>
              {state.peakThroughput}
              <span className="dim"> ({throughput})</span>
            </strong>
          </div>
          <div className="stat">
            <span className="label">Prestige</span>
            <strong>
              {state.prestigeTokens} · ×{state.prestigeMult.toFixed(2)}
            </strong>
          </div>
        </div>
        <div className="controls">
          <div className="speed-group" role="group" aria-label="Simulation speed">
            {SPEEDS.map((s) => (
              <button
                key={s.value}
                type="button"
                className={state.speed === s.value ? 'active' : ''}
                onClick={() => game.setSpeed(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={game.doSave}>
            Save
          </button>
          <button type="button" onClick={game.doLoad}>
            Load
          </button>
          <button type="button" onClick={() => setBoardOpen(true)}>
            Board
          </button>
          {game.canAscend && (
            <button type="button" className="ascend" onClick={game.doAscend}>
              Ascend
            </button>
          )}
        </div>
      </header>

      <main className="playfield">
        <div className="map-stage">
          <NetworkMap
            state={state}
            selectedNode={game.selectedNode}
            onSelectNode={game.setSelectedNode}
          />
        </div>
        <aside className="side-rail">
          <FleetPanel
            state={state}
            selectedVehicle={game.selectedVehicle}
            onSelectVehicle={game.setSelectedVehicle}
            onAssign={game.assign}
          />
          <NodeInspector state={state} nodeId={game.selectedNode} />
          <UpgradesPanel state={state} onUpgrade={game.upgrade} />
          <EventLog state={state} />
          <button type="button" className="ghost danger" onClick={game.doReset}>
            New game
          </button>
        </aside>
      </main>

      <LeaderboardModal open={boardOpen} onClose={() => setBoardOpen(false)} state={state} />
    </div>
  )
}
