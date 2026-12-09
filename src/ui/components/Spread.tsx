import type { PlayerView, PublicPlayerView } from '../../game/view'
import { Card } from './Card'

export interface SpreadProps {
  view: PlayerView
  /** Seats the viewer has currently selected. */
  chosen?: string[]
  onPick?: (id: string) => void
  /** Which seats respond to a click right now. */
  pickable?: (p: PublicPlayerView) => boolean
}

const MAX_PIPS = 6

export function Spread({ view, chosen = [], onPick, pickable }: SpreadProps) {
  const weights = new Map(view.tally.map((row) => [row.target, row.weight]))

  return (
    <div className="spread">
      {view.players
        .filter((p) => !p.spectator)
        .map((p) => {
          const can = !!onPick && !!pickable?.(p)
          const votes = Math.min(MAX_PIPS, weights.get(p.id) ?? 0)
          const classes = [
            'seat',
            p.alive ? '' : 'dead',
            chosen.includes(p.id) ? 'chosen' : '',
            votes > 0 ? 'voted' : '',
            p.connected ? '' : 'offline',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <button
              key={p.id}
              type="button"
              className={classes}
              disabled={!can}
              onClick={can ? () => onPick?.(p.id) : undefined}
              aria-pressed={chosen.includes(p.id)}
              title={describe(p, view)}
            >
              {votes > 0 ? (
                <span className="pips" aria-label={`${weights.get(p.id)} votes`}>
                  {Array.from({ length: votes }, (_, i) => (
                    <span key={i} className="pip" />
                  ))}
                </span>
              ) : null}
              {p.alive && view.lockedIn.includes(p.id) ? (
                <span className="ready" aria-label="ready">
                  ✓
                </span>
              ) : null}
              <Card role={p.role} name={p.name} tag={p.tag} />
            </button>
          )
        })}
    </div>
  )
}

function describe(p: PublicPlayerView, view: PlayerView): string {
  const bits: string[] = [p.name]
  if (!p.alive) bits.push(`died in round ${p.deathRound ?? '?'}`)
  if (!p.connected) bits.push('disconnected')
  const vote = view.votes[p.id]
  if (vote) bits.push(`voting ${vote === 'skip' ? 'to skip' : (view.players.find((q) => q.id === vote)?.name ?? vote)}`)
  return bits.join(' — ')
}
