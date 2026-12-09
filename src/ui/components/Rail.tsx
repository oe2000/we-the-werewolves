import { useEffect, useMemo, useState } from 'react'
import type { Phase } from '../../game/types'

const PHASE_NAME: Record<Phase, string> = {
  lobby: 'The Square',
  reveal: 'The Deal',
  day: 'Daytime',
  afternoon: 'Afternoon',
  night: 'Nighttime',
  over: 'After',
}

const NOTCHES = 12

function Clock({ endsAt, serverNow }: { endsAt: number | null; serverNow: number }) {
  const [, setNow] = useState(0)

  // Captured when a fresh view arrives, not on every render — recomputing it
  // each tick would cancel out the elapsed time and freeze the countdown.
  const offset = useMemo(() => serverNow - Date.now(), [serverNow])

  // The clock's full length, fixed when the phase began.
  const total = useMemo(
    () => (endsAt == null ? 1 : Math.max(1, Math.round((endsAt - serverNow) / 1000))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [endsAt],
  )

  useEffect(() => {
    if (endsAt == null) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [endsAt])

  if (endsAt == null) return null

  const msLeft = Math.max(0, endsAt - (Date.now() + offset))
  const seconds = Math.ceil(msLeft / 1000)
  const lit = Math.ceil((Math.min(seconds, total) / total) * NOTCHES)

  return (
    <div className={`clock${seconds <= 10 ? ' urgent' : ''}`}>
      <div className="notches" aria-hidden>
        {Array.from({ length: NOTCHES }, (_, i) => (
          <span key={i} className={`notch${i < lit ? '' : ' spent'}`} />
        ))}
      </div>
      <span>
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
      </span>
    </div>
  )
}

export function Rail({
  phase,
  round,
  code,
  endsAt,
  serverNow,
  right,
}: {
  phase: Phase
  round: number
  code: string
  endsAt?: number | null
  serverNow?: number
  right?: React.ReactNode
}) {
  return (
    <header className="rail">
      <span className="mark">We the Werewolves</span>
      <span className="phase">
        {PHASE_NAME[phase]}
        {phase === 'day' || phase === 'afternoon' || phase === 'night' ? ` ${round}` : ''}
      </span>
      <span className="spacer" />
      {endsAt !== undefined ? <Clock endsAt={endsAt ?? null} serverNow={serverNow ?? Date.now()} /> : null}
      {right}
      <span className="code" title="Lobby code">
        {code}
      </span>
    </header>
  )
}
