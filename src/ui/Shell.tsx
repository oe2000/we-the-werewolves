import type { Phase } from '../game/types'
import type { HostSnapshot } from '../net/protocol'
import { Lobby } from './screens/Lobby'
import { Over } from './screens/Over'
import { Reveal } from './screens/Reveal'
import { Table } from './screens/Table'
import { useSession } from './session'

export const phaseOf = (snapshot: HostSnapshot | null): Phase =>
  snapshot?.kind === 'game' ? snapshot.view.phase : 'lobby'

export function Shell({ onLeave }: { onLeave: () => void }) {
  const session = useSession()

  if (session.dead) {
    return (
      <div className="centered">
        <h1 className="title">
          The table
          <em>closed</em>
        </h1>
        <p className="tagline">{session.dead}</p>
        <button type="button" className="primary" onClick={onLeave}>
          Start again
        </button>
      </div>
    )
  }

  const snapshot = session.snapshot
  if (!snapshot) {
    return (
      <div className="centered">
        <p className="tagline">Taking your seat…</p>
      </div>
    )
  }

  if (snapshot.kind === 'lobby') return <Lobby lobby={snapshot.lobby} />

  const view = snapshot.view
  if (view.phase === 'reveal') return <Reveal view={view} />
  if (view.phase === 'over') return <Over view={view} />
  return <Table view={view} />
}
