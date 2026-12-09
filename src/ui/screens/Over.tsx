import { ROLES } from '../../game/roles'
import type { DeathSource } from '../../game/types'
import type { PlayerView } from '../../game/view'
import { Rail } from '../components/Rail'
import { Sidebar } from '../components/Sidebar'
import { useSession } from '../session'

const FATE: Record<DeathSource, string> = {
  lynch: 'hanged',
  werewolf: 'torn apart',
  assassin: 'assassinated',
  hunter: 'shot',
  executioner: 'executed',
  conjurer: 'unmade',
  maniac: 'butchered',
  blackmail: 'silenced',
  witchDoctor: 'sickened',
  king: 'struck down',
  princess: 'taken in another’s place',
  heartbreak: 'died of heartbreak',
  plague: 'taken by the plague',
}

export function Over({ view }: { view: PlayerView }) {
  const session = useSession()
  const winner = view.winner
  const winners = new Set(winner?.winnerIds ?? [])
  const youWon = !!view.you && winners.has(view.you.id)

  return (
    <>
      <Rail phase="over" round={view.round} code={view.code} />
      <div className="table-layout">
        <main className="table-main">
          <section className="verdict">
            <h1>{winner?.label ?? 'Nobody'} win</h1>
            <p className="because">{winner?.reason}</p>
            {view.you ? (
              <p className="because" style={{ color: youWon ? 'var(--gild)' : 'var(--vellum-dim)' }}>
                {youWon ? 'You are among them.' : 'You are not among them.'}
              </p>
            ) : null}
          </section>

          <section className="panel">
            <h3>Every card, face up</h3>
            <div className="roster">
              {view.players
                .filter((p) => !p.spectator)
                .map((p) => {
                  const role = view.finalRoles?.[p.id] ?? p.role
                  return (
                    <div key={p.id} className={`line${winners.has(p.id) ? ' won' : ''}`}>
                      <span>
                        {p.name} — {role ? ROLES[role].name : 'unknown'}
                      </span>
                      <span className="fate">
                        {p.alive
                          ? 'survived'
                          : `${FATE[p.deathSource ?? 'lynch']}, round ${p.deathRound ?? '?'}`}
                      </span>
                    </div>
                  )
                })}
            </div>
          </section>

          {session.isHost ? (
            <div className="row">
              <button type="button" className="primary" onClick={() => session.lobby({ a: 'restart' })}>
                Back to the lobby
              </button>
              <span className="muted small">Everyone keeps their seat and the same code.</span>
            </div>
          ) : (
            <p className="muted">Waiting for the host to set up another game.</p>
          )}
        </main>
        <Sidebar view={view} />
      </div>
    </>
  )
}
