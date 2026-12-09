import { useEffect, useRef, useState } from 'react'
import type { PlayerView } from '../../game/view'
import { useSession } from '../session'

/** The public square: open by day, silent the rest of the time. */
export function Square({ view }: { view: PlayerView }) {
  const session = useSession()
  const [draft, setDraft] = useState('')
  const [announcing, setAnnouncing] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [view.chat.length])

  const open = view.phase === 'day' && (view.moderator || !!view.you?.id)
  const dead = !!view.you && !view.players.find((p) => p.id === view.you!.id)?.alive
  const canAnnounce = (view.you?.spyAnnouncementsLeft ?? 0) > 0 && view.phase === 'day' && !dead

  const say = (): void => {
    const text = draft.trim()
    if (!text) return
    session.send(announcing ? { t: 'announce', text } : { t: 'chat', text })
    setDraft('')
    setAnnouncing(false)
  }

  return (
    <div className="square">
      <div className="feed">
        {view.chat.length === 0 ? (
          <p className="muted small">
            {view.phase === 'day' ? 'Nobody has spoken yet.' : 'The square is empty until morning.'}
          </p>
        ) : (
          view.chat.map((m) => (
            <div key={m.id} className={`said${m.anonymous ? ' anon' : ''}`}>
              <span className="who">{m.authorName}</span>{' '}
              <span className="text">{m.text}</span>
            </div>
          ))
        )}
        <div ref={bottom} />
      </div>

      <div className="compose">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') say()
          }}
          disabled={!open || dead}
          placeholder={
            dead
              ? 'The dead do not speak.'
              : open
                ? announcing
                  ? 'Unsigned, read aloud to everyone'
                  : 'Speak to the square'
                : 'Only by day'
          }
          aria-label="Message to the square"
        />
        {canAnnounce ? (
          <button
            type="button"
            className={announcing ? 'primary' : 'quiet'}
            onClick={() => setAnnouncing((v) => !v)}
            title="Your one anonymous announcement"
          >
            Unsigned
          </button>
        ) : null}
        <button type="button" onClick={say} disabled={!open || dead || !draft.trim()}>
          Say
        </button>
      </div>
    </div>
  )
}
