import { useEffect, useRef } from 'react'
import type { LogEntry } from '../../game/types'

/**
 * The village record. Round numbers sit in the margin because the rounds
 * genuinely are a sequence — they are the spine of the whole game.
 */
export function Ledger({ entries }: { entries: LogEntry[] }) {
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [entries.length])

  if (entries.length === 0) {
    return (
      <div className="ledger scroll">
        <p className="muted small">Nothing has happened yet.</p>
      </div>
    )
  }

  return (
    <div className="ledger scroll">
      {entries.map((e) => (
        <div key={e.id} className={`entry ${e.tone}`}>
          <span className="round">{e.round}</span>
          <span className="text">{e.text}</span>
        </div>
      ))}
      <div ref={bottom} />
    </div>
  )
}
