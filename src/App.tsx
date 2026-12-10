import type { GameClient } from './net/client'
import type { GameHost } from './net/host'
import { Shell, phaseOf } from './ui/Shell'
import { Home } from './ui/screens/Home'
import {
  SessionProvider,
  useClientSession,
  useConnection,
  useHostSession,
  type Lobbying,
  type Session,
} from './ui/session'
import './ui/theme.css'

export default function App() {
  const lobbying = useConnection()
  const conn = lobbying.connection

  switch (conn.k) {
    case 'host':
      return <AsHost host={conn.host} safety={conn.safety} lobbying={lobbying} />
    case 'guest':
      return <AsGuest client={conn.client} safety={conn.safety} lobbying={lobbying} />
    default:
      return (
        <div className="app" data-phase="night">
          <Home lobbying={lobbying} />
        </div>
      )
  }
}

function AsHost({
  host,
  safety,
  lobbying,
}: {
  host: GameHost
  safety?: string
  lobbying: Lobbying
}) {
  return <Framed session={{ ...useHostSession(host), safety }} onLeave={lobbying.reset} />
}

function AsGuest({
  client,
  safety,
  lobbying,
}: {
  client: GameClient
  safety?: string
  lobbying: Lobbying
}) {
  return <Framed session={{ ...useClientSession(client), safety }} onLeave={lobbying.reset} />
}

function Framed({ session, onLeave }: { session: Session; onLeave: () => void }) {
  return (
    <SessionProvider value={session}>
      <div className="app" data-phase={phaseOf(session.snapshot)}>
        <Shell onLeave={onLeave} />
      </div>
    </SessionProvider>
  )
}
