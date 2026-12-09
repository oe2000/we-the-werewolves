import { useMemo, useState } from 'react'
import type { LogEntry } from '../../game/types'
import type { PlayerView } from '../../game/view'
import { Desk } from './Desk'
import { Ledger } from './Ledger'
import { Square } from './Square'

type Tab = 'record' | 'square' | 'letters'

const idOrder = (e: LogEntry): number => Number(e.id.replace(/\D/g, '')) || 0

/**
 * One chronological record rather than two: what the village saw and what
 * only you were told, interleaved, with your own entries ruled off.
 */
export function Sidebar({ view }: { view: PlayerView }) {
  const [tab, setTab] = useState<Tab>('record')

  const record = useMemo(() => {
    const mine = new Set(view.privateLog.map((e) => e.id))
    return [...view.publicLog, ...view.privateLog]
      .sort((a, b) => idOrder(a) - idOrder(b))
      .map((e) => (mine.has(e.id) ? { ...e, tone: e.tone, id: e.id, mine: true } : { ...e, mine: false }))
  }, [view.publicLog, view.privateLog])

  const inbox = view.letters.filter((l) => l.channel === 'in' && l.round === view.round).length

  return (
    <aside className="table-side">
      <nav className="tabs">
        <button type="button" className={tab === 'record' ? 'on' : ''} onClick={() => setTab('record')}>
          Record
        </button>
        <button type="button" className={tab === 'square' ? 'on' : ''} onClick={() => setTab('square')}>
          Square
        </button>
        <button type="button" className={tab === 'letters' ? 'on' : ''} onClick={() => setTab('letters')}>
          Letters {inbox > 0 ? <span className="badge">{inbox}</span> : null}
        </button>
      </nav>

      {tab === 'record' ? <RecordTab entries={record} /> : null}
      {tab === 'square' ? <Square view={view} /> : null}
      {tab === 'letters' ? <Desk view={view} /> : null}
    </aside>
  )
}

function RecordTab({ entries }: { entries: Array<LogEntry & { mine: boolean }> }) {
  return (
    <div className="scroll">
      <div className="ledger">
        {entries.length === 0 ? <p className="muted small">Nothing has happened yet.</p> : null}
        {entries.map((e) => (
          <div key={e.id} className={`entry ${e.tone}${e.mine ? ' mine' : ''}`}>
            <span className="round">{e.round}</span>
            <span className="text">{e.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export { Ledger }
