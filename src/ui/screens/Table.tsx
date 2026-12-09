import { useEffect, useState } from 'react'
import type { RoleId } from '../../game/types'
import type { PlayerView, PublicPlayerView } from '../../game/view'
import { Actions } from '../components/Actions'
import { Rail } from '../components/Rail'
import { Sidebar } from '../components/Sidebar'
import { Significator } from '../components/Significator'
import { Spread } from '../components/Spread'
import { useSession } from '../session'

export function Table({ view }: { view: PlayerView }) {
  const session = useSession()
  const [picked, setPicked] = useState<string[]>([])
  const [guess, setGuess] = useState<RoleId | null>(null)

  // A new phase is a clean slate.
  useEffect(() => {
    setPicked([])
    setGuess(null)
  }, [view.phase, view.round])

  const you = view.you
  const me = view.players.find((p) => p.id === you?.id)
  const ability = you?.ability ?? null
  const myVote = you ? view.votes[you.id] : undefined

  const voting = view.phase === 'day' && view.voteEnabled && !!me?.alive
  const targeting =
    view.phase === 'afternoon' && !!me?.alive && !!ability && !ability.blockedReason

  const pickable = (p: PublicPlayerView): boolean => {
    if (!p.alive || p.spectator) return false
    if (voting) return true
    if (targeting && you && ability) {
      if (!ability.selfTarget && p.id === you.id) return false
      if (ability.chained) return !you.maniacChain.some((g) => g.target === p.id)
      return true
    }
    return false
  }

  const chosen = voting
    ? myVote && myVote !== 'skip'
      ? [myVote]
      : []
    : picked

  const onPick = (id: string): void => {
    if (voting) {
      session.send({ t: 'vote', target: id })
      return
    }
    if (!targeting || !ability) return
    const limit = ability.chained ? 1 : ability.targetCount
    setPicked((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (limit === 1) return [id]
      if (prev.length >= limit) return [...prev.slice(1), id]
      return [...prev, id]
    })
  }

  return (
    <>
      <Rail
        phase={view.phase}
        round={view.round}
        code={view.code}
        endsAt={view.phaseEndsAt}
        serverNow={view.serverNow}
        right={
          session.isHost ? (
            <button
              type="button"
              className="quiet small"
              onClick={() => session.lobby({ a: 'forceAdvance' })}
              title="Move everyone on without waiting"
            >
              Skip ahead
            </button>
          ) : null
        }
      />

      <div className="table-layout">
        <main className="table-main">
          <Significator view={view} />
          <Spread view={view} chosen={chosen} onPick={onPick} pickable={pickable} />
          <Actions
            view={view}
            picked={picked}
            guess={guess}
            setGuess={setGuess}
            clearPicked={() => setPicked([])}
          />
          {session.error ? (
            <p className="err" role="alert">
              {session.error}
            </p>
          ) : null}
        </main>
        <Sidebar view={view} />
      </div>
    </>
  )
}
