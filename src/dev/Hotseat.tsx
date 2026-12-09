import { useEffect, useState } from 'react'
import type { GameClient } from '../net/client'
import { GameClient as Client } from '../net/client'
import { GameHost } from '../net/host'
import { createLocalPair } from '../net/transport'
import { Shell, phaseOf } from '../ui/Shell'
import {
  SessionProvider,
  useClientSession,
  useHostSession,
  useVersion,
  type Session,
} from '../ui/session'
import '../ui/theme.css'

const NAMES = [
  'Mara',
  'Ilya',
  'Benedek',
  'Soraya',
  'Tobias',
  'Nerine',
  'Casimir',
  'Oleander',
  'Perpetua',
  'Grigor',
  'Saskia',
  'Vesper',
  'Lucien',
  'Ottoline',
  'Dmitri',
  'Halcyon',
]

interface Rig {
  host: GameHost
  clients: GameClient[]
}

/**
 * Every seat at one table, in one tab, over the in-memory transport. The
 * fastest way to walk a twenty-six-role game end to end on your own.
 */
export function Hotseat({ players }: { players: number }) {
  const [rig, setRig] = useState<Rig | null>(null)
  const [who, setWho] = useState(0)
  useVersion(rig?.host ?? null)

  useEffect(() => {
    const pair = createLocalPair('HOTST')
    const host = new GameHost({
      transport: pair.host,
      hostName: NAMES[0],
      hostSecret: 'hotseat-host',
      tickMs: 400,
    })
    const clients: GameClient[] = []
    for (let i = 1; i < players; i++) {
      clients.push(
        new Client({
          transport: pair.connect(),
          name: NAMES[i % NAMES.length],
          secret: `hotseat-${i}`,
        }),
      )
    }
    setRig({ host, clients })
    // Handy at the dev console while driving a scenario by hand.
    if (import.meta.env.DEV) Object.assign(window, { wtw: { host, clients } })
    return () => {
      for (const c of clients) c.dispose()
      host.dispose()
    }
  }, [players])

  if (!rig) return <div className="centered">Setting the table…</div>

  const snapshot = rig.host.snapshot()
  const seats =
    snapshot.kind === 'lobby'
      ? snapshot.lobby.seats.map((s) => ({ id: s.id, name: s.name, alive: true, ready: false }))
      : snapshot.view.players
          .filter((p) => !p.spectator || p.isHost)
          .map((p) => ({
            id: p.id,
            name: p.name,
            alive: p.alive,
            ready: snapshot.view.lockedIn.includes(p.id),
          }))

  return (
    <div className="hotseat">
      <div className="hotseat-bar">
        <span className="mark">Hotseat</span>
        {seats.map((seat, i) => (
          <button
            key={seat.id}
            type="button"
            className={`hotseat-tab${i === who ? ' on' : ''}${seat.alive ? '' : ' dead'}`}
            onClick={() => setWho(i)}
          >
            {seat.name}
            {seat.ready ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="hotseat-stage">
        {who === 0 ? (
          <HostSeat host={rig.host} />
        ) : (
          <GuestSeat key={who} client={rig.clients[who - 1]} />
        )}
      </div>
    </div>
  )
}

const HostSeat = ({ host }: { host: GameHost }) => <Stage session={useHostSession(host)} />
const GuestSeat = ({ client }: { client: GameClient }) => <Stage session={useClientSession(client)} />

function Stage({ session }: { session: Session }) {
  return (
    <SessionProvider value={session}>
      <div className="app" data-phase={phaseOf(session.snapshot)}>
        <Shell onLeave={() => location.reload()} />
      </div>
    </SessionProvider>
  )
}
