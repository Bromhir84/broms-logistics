import type { GameState } from '../sim'

export function EventLog({ state }: { state: GameState }) {
  return (
    <section className="panel event-log">
      <h2>Ops log</h2>
      <ul>
        {state.events.slice(0, 12).map((e, i) => (
          <li key={`${e.tick}-${i}`} className={e.kind}>
            <span className="tick">t{e.tick}</span> {e.text}
          </li>
        ))}
      </ul>
    </section>
  )
}
