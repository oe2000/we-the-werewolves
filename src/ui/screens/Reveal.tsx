import { useState } from 'react'
import { ROLES, TEAM_LABEL } from '../../game/roles'
import type { PlayerView } from '../../game/view'
import { Card } from '../components/Card'
import { Rail } from '../components/Rail'
import { useSession } from '../session'

/** The one orchestrated moment in the interface: turning your own card over. */
export function Reveal({ view }: { view: PlayerView }) {
  const session = useSession()
  const [turned, setTurned] = useState(false)
  const you = view.you
  const ready = !!you && view.lockedIn.includes(you.id)

  if (!you) {
    return (
      <>
        <Rail phase="reveal" round={view.round} code={view.code} endsAt={view.phaseEndsAt} serverNow={view.serverNow} />
        <div className="centered">
          <h1 className="title">The cards are dealt</h1>
          <p className="tagline">
            You are moderating. Every card is face up to you once the day begins.
          </p>
          <button type="button" className="primary" onClick={() => session.lobby({ a: 'forceAdvance' })}>
            Begin the first day
          </button>
        </div>
      </>
    )
  }

  const known = knownTo(view)

  return (
    <>
      <Rail phase="reveal" round={view.round} code={view.code} endsAt={view.phaseEndsAt} serverNow={view.serverNow} />
      <div className="centered">
        <button
          type="button"
          className={`flipper${turned ? ' turned' : ''}`}
          onClick={() => setTurned(true)}
          aria-label={turned ? `Your card: ${you.roleLabel}` : 'Turn your card over'}
          style={{ background: 'none', border: 'none', padding: 0, cursor: turned ? 'default' : 'pointer' }}
        >
          <div className="inner">
            <div className="face back">
              <Card />
            </div>
            <div className="face front">
              <Card role={you.role} />
            </div>
          </div>
        </button>

        {turned ? (
          <>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '1.4rem' }}>{you.roleLabel}</h2>
              <div className={`team ${you.team}`} style={{ letterSpacing: '0.14em', color: 'var(--gild-dim)' }}>
                {TEAM_LABEL[you.team]}
              </div>
            </div>
            <p className="tagline" style={{ maxWidth: '46ch' }}>
              {you.summary}
            </p>
            {known.length > 0 ? (
              <div className="panel" style={{ maxWidth: '34rem' }}>
                <h3>What you already know</h3>
                {known.map((k) => (
                  <p key={k} className="small" style={{ margin: '0.15rem 0' }}>
                    {k}
                  </p>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              className={ready ? '' : 'primary'}
              onClick={() => session.send({ t: 'lockIn', locked: !ready })}
            >
              {ready ? 'Wait, let me look again' : 'I have seen it'}
            </button>
          </>
        ) : (
          <p className="tagline">Turn your card over. Nobody else can see it.</p>
        )}
      </div>
    </>
  )
}

function knownTo(view: PlayerView): string[] {
  const you = view.you
  if (!you) return []
  const out: string[] = []
  const named = (tag: string): string[] =>
    view.players.filter((p) => p.tag === tag).map((p) => p.name)

  if (you.loverId) {
    const lover = view.players.find((p) => p.id === you.loverId)
    out.push(`${lover?.name ?? 'Someone'} is your lover. You die together, and your letters to each other are free.`)
  }
  const pack = named('Pack')
  if (pack.length) out.push(`The wolves’ servants: ${pack.join(', ')}. You do not know their roles.`)
  const fiends = named('Fiend')
  if (fiends.length) out.push(`The other Fiend${fiends.length > 1 ? 's' : ''}: ${fiends.join(', ')}.`)
  const royals = named('Royalty')
  if (royals.length) out.push(`Royalty at this table: ${royals.join(', ')}.`)
  if (ROLES[you.role].night?.uses != null)
    out.push(`This is a once-in-a-game power. Spend it when it counts.`)
  return out
}
