import { ROLES } from '../../game/roles'
import type { RoleId } from '../../game/types'
import type { PlayerView } from '../../game/view'
import { useSession } from '../session'

export interface ActionsProps {
  view: PlayerView
  picked: string[]
  guess: RoleId | null
  setGuess: (role: RoleId | null) => void
  clearPicked: () => void
}

const nameIn = (view: PlayerView, id: string): string =>
  view.players.find((p) => p.id === id)?.name ?? id

export function Actions({ view, picked, guess, setGuess, clearPicked }: ActionsProps) {
  const session = useSession()
  const you = view.you
  const me = view.players.find((p) => p.id === you?.id)
  const dead = !!you && !me?.alive

  if (view.moderator) return <ModeratorPanel view={view} />
  if (!you) return null

  const ready = view.lockedIn.includes(you.id)
  const waiting = view.players.filter(
    (p) => p.alive && !p.spectator && p.connected && !view.lockedIn.includes(p.id),
  ).length

  const LockIn = () =>
    dead || view.phase === 'night' ? null : (
      <div className="row" style={{ marginTop: '0.9rem' }}>
        <button
          type="button"
          className={ready ? '' : 'primary'}
          onClick={() => session.send({ t: 'lockIn', locked: !ready })}
        >
          {ready ? 'Wait, I am not ready' : 'Lock it in'}
        </button>
        <span className="muted small">
          {waiting === 0 ? 'Everyone is ready.' : `${waiting} still deciding.`}
        </span>
      </div>
    )

  if (dead) {
    return (
      <section className="panel">
        <h3>You are dead</h3>
        <p className="muted">
          You can still read the record and watch how it ends. You cannot speak, write or vote.
        </p>
      </section>
    )
  }

  if (view.phase === 'night') {
    return (
      <section className="panel">
        <h3>Nighttime</h3>
        <p className="muted">
          The candles are out and everything chosen this afternoon is happening now. What
          reached you will be in the record by morning.
        </p>
      </section>
    )
  }

  if (view.phase === 'day') {
    const myVote = view.votes[you.id]
    return (
      <section className="panel">
        <h3>Daytime</h3>
        {view.voteEnabled ? (
          <>
            <p className="muted">
              Choose a seat above to vote for it. Most votes hangs; a tie hangs nobody.
            </p>
            <div className="row">
              <button
                type="button"
                className={myVote === 'skip' ? 'primary' : ''}
                onClick={() => session.send({ t: 'vote', target: 'skip' })}
              >
                Hang nobody
              </button>
              {myVote ? (
                <button type="button" className="quiet" onClick={() => session.send({ t: 'vote', target: null })}>
                  Take my vote back
                </button>
              ) : null}
              <span className="muted small">
                {myVote
                  ? myVote === 'skip'
                    ? 'You are voting to spare everyone.'
                    : `You are voting for ${nameIn(view, myVote)}.`
                  : 'You have not voted.'}
              </span>
            </div>
            {view.tally.length > 0 ? (
              <div className="tally" style={{ marginTop: '0.9rem' }}>
                {view.tally.map((row) => (
                  <div key={String(row.target)} className="line">
                    <span>
                      {row.target === 'skip' ? 'Hang nobody' : nameIn(view, row.target)}{' '}
                      <span className="muted small">
                        ({row.voters.map((v) => nameIn(view, v)).join(', ')})
                      </span>
                    </span>
                    <span className="row" style={{ gap: '0.5rem' }}>
                      <span className="bar" style={{ width: `${row.weight * 14}px` }} />
                      <span className="muted small">{row.weight}</span>
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </>
        ) : (
          <p className="muted">
            There is no vote on the first day. Talk, write letters, and decide who you trust.
          </p>
        )}
        <LockIn />
      </section>
    )
  }

  // ── afternoon ───────────────────────────────────────────────────
  const ability = you.ability
  if (!ability) {
    return (
      <section className="panel">
        <h3>Afternoon</h3>
        <p className="muted">
          You have no power to use in the night. Spend the afternoon writing letters.
        </p>
        <LockIn />
      </section>
    )
  }

  if (ability.blockedReason) {
    return (
      <section className="panel">
        <h3>{ROLES[ability.ability].name}</h3>
        <p className="muted">{ability.blockedReason}</p>
        <LockIn />
      </section>
    )
  }

  if (ability.chained) return <ManiacPanel view={view} picked={picked} guess={guess} setGuess={setGuess} clearPicked={clearPicked} LockIn={LockIn} />

  const needed = ability.targetCount
  const complete = picked.length === needed && (!ability.guessesRole || !!guess)
  const submitted = you.submitted

  return (
    <section className="panel">
      <h3>{ROLES[ability.ability].name}</h3>
      <p className="muted">
        {ability.verb} {needed === 1 ? 'one player' : `${needed} players`}
        {ability.usesLeft != null ? ` · ${ability.usesLeft} use${ability.usesLeft === 1 ? '' : 's'} left` : ''}
      </p>

      <div className="row">
        {picked.length === 0 ? (
          <span className="muted small">Choose from the spread above.</span>
        ) : (
          <span className="small">
            {ability.verb} {picked.map((id) => nameIn(view, id)).join(', ')}
          </span>
        )}
        {picked.length > 0 ? (
          <button type="button" className="quiet" onClick={clearPicked}>
            Clear
          </button>
        ) : null}
      </div>

      {ability.guessesRole ? (
        <div style={{ marginTop: '0.7rem' }}>
          <label htmlFor="guess">Guess their role</label>
          <select
            id="guess"
            value={guess ?? ''}
            onChange={(e) => setGuess((e.target.value || null) as RoleId | null)}
          >
            <option value="">Choose a role</option>
            {view.rolePool.map((id) => (
              <option key={id} value={id}>
                {ROLES[id].name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="row" style={{ marginTop: '0.9rem' }}>
        <button
          type="button"
          className="primary"
          disabled={!complete}
          onClick={() =>
            session.send({ t: 'action', targets: picked, guess: guess ?? undefined })
          }
        >
          {submitted ? 'Change my choice' : 'Confirm'}
        </button>
        {submitted ? (
          <span className="muted small">
            Chosen: {submitted.targets.map((id) => nameIn(view, id)).join(', ')}
            {submitted.guess ? ` as ${ROLES[submitted.guess].name}` : ''}
          </span>
        ) : null}
      </div>
      <LockIn />
    </section>
  )
}

function ManiacPanel({
  view,
  picked,
  guess,
  setGuess,
  clearPicked,
  LockIn,
}: ActionsProps & { LockIn: () => JSX.Element | null }) {
  const session = useSession()
  const chain = view.you?.maniacChain ?? []
  const broken = chain.length > 0 && !chain[chain.length - 1].correct
  const target = picked[0]

  return (
    <section className="panel">
      <h3>The Maniac</h3>
      <p className="muted">
        Name a player and guess their role. Guess right and you may name another. Everyone you
        name correctly dies tonight.
      </p>

      {chain.length > 0 ? (
        <div className="stack" style={{ gap: '0.2rem', margin: '0.8rem 0' }}>
          {chain.map((g, i) => (
            <div key={i} className="small">
              {nameIn(view, g.target)} — {ROLES[g.guess].name}{' '}
              <span style={{ color: g.correct ? 'var(--gild)' : 'var(--ash)' }}>
                {g.correct ? 'right' : 'wrong'}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {broken ? (
        <p className="muted">Your chain is broken. Tonight is settled.</p>
      ) : (
        <>
          <div className="row">
            <span className="small">
              {target ? `Naming ${nameIn(view, target)}` : 'Choose one seat from the spread above.'}
            </span>
          </div>
          <div style={{ marginTop: '0.6rem' }}>
            <label htmlFor="mguess">Their role</label>
            <select
              id="mguess"
              value={guess ?? ''}
              onChange={(e) => setGuess((e.target.value || null) as RoleId | null)}
            >
              <option value="">Choose a role</option>
              {view.rolePool.map((id) => (
                <option key={id} value={id}>
                  {ROLES[id].name}
                </option>
              ))}
            </select>
          </div>
          <div className="row" style={{ marginTop: '0.9rem' }}>
            <button
              type="button"
              className="primary"
              disabled={!target || !guess}
              onClick={() => {
                if (!target || !guess) return
                session.send({ t: 'maniacGuess', target, guess })
                clearPicked()
                setGuess(null)
              }}
            >
              Name them
            </button>
          </div>
        </>
      )}
      <LockIn />
    </section>
  )
}

function ModeratorPanel({ view }: { view: PlayerView }) {
  const session = useSession()
  return (
    <section className="panel">
      <h3>Moderator</h3>
      <p className="muted">
        You are not playing, so every card is face up to you. Use this to settle arguments and
        to push the game along if someone has wandered off.
      </p>
      <div className="row">
        <button type="button" onClick={() => session.lobby({ a: 'forceAdvance' })}>
          Move to the next phase
        </button>
        <span className="muted small">
          {view.players.filter((p) => p.alive && !p.spectator && !view.lockedIn.includes(p.id)).length}{' '}
          still deciding
        </span>
      </div>
    </section>
  )
}
