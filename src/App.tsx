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

  switch (lobbying.connection.k) {
    case 'host':
      return <AsHost host={lobbying.connection.host} lobbying={lobbying} />
    case 'guest':
      return <AsGuest client={lobbying.connection.client} lobbying={lobbying} />
    default:
      return (
        <div className="app" data-phase="night">
          <Home lobbying={lobbying} />
        </div>
      )
  }
}

function AsHost({ host, lobbying }: { host: GameHost; lobbying: Lobbying }) {
  return <Framed session={useHostSession(host)} onLeave={lobbying.reset} />
}

function AsGuest({ client, lobbying }: { client: GameClient; lobbying: Lobbying }) {
  return <Framed session={useClientSession(client)} onLeave={lobbying.reset} />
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
