import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ReactNode } from 'react'
import type { Command } from '../game/engine'
import { GameClient } from '../net/client'
import { GameHost } from '../net/host'
import { mySecret } from '../net/code'
import { createRelayHost, connectRelayClient } from '../net/relay'
import type { HostSnapshot, LobbyAction } from '../net/protocol'
import type { ClientTransport, HostTransport } from '../net/transport'

/** The single interface every screen talks to, host or guest alike. */
export interface Session {
  snapshot: HostSnapshot | null
  isHost: boolean
  youId: string | null
  code: string | null
  /** Transient refusal from the host, e.g. "You have no letters left." */
  error: string | null
  /** Set when the session is over for good. */
  dead: string | null
  /**
   * Four characters derived from the host's key. The relay is a public broker,
   * so a host and a player comparing these out loud is the check that nobody is
   * impersonating the table they meant to join.
   */
  safety?: string
  send(cmd: Command): void
  lobby(action: LobbyAction): void
  clearError(): void
}

const SessionContext = createContext<Session | null>(null)

export const SessionProvider = ({
  value,
  children,
}: {
  value: Session
  children: ReactNode
}) => <SessionContext.Provider value={value}>{children}</SessionContext.Provider>

export function useSession(): Session {
  const s = useContext(SessionContext)
  if (!s) throw new Error('useSession outside a SessionProvider')
  return s
}

const NO_SUB = (): void => {}

/**
 * Track the host's or client's version counter rather than the snapshot
 * object. useSyncExternalStore re-reads after it subscribes, so a push that
 * lands before React attaches its listener is not lost — which it was when
 * this used a plain effect, leaving the lobby stuck showing one seat.
 */
export function useVersion(
  source: { version: number; subscribe(cb: () => void): () => void } | null,
): number {
  return useSyncExternalStore(
    useCallback((cb: () => void) => (source ? source.subscribe(cb) : NO_SUB), [source]),
    () => source?.version ?? 0,
    () => 0,
  )
}

export function useHostSession(host: GameHost | null): Session {
  const version = useVersion(host)
  const [error, setError] = useState<string | null>(null)

  return useMemo<Session>(
    () => ({
      snapshot: host ? host.snapshot() : null,
      isHost: true,
      youId: host?.hostId ?? null,
      code: host?.code ?? null,
      error,
      dead: null,
      send: (cmd) => {
        const res = host?.command(cmd)
        setError(res && !res.ok ? (res.error ?? 'Refused.') : null)
      },
      lobby: (action) => {
        const res = host?.lobbyAction(action)
        setError(res && !res.ok ? (res.error ?? 'Refused.') : null)
      },
      clearError: () => setError(null),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [host, version, error],
  )
}

export function useClientSession(client: GameClient | null): Session {
  const version = useVersion(client)

  return useMemo<Session>(
    () => ({
      snapshot: client?.snapshot ?? null,
      isHost: false,
      youId: client?.playerId ?? null,
      code: client?.code ?? null,
      error: client?.error ?? null,
      dead:
        client && (client.status === 'rejected' || client.status === 'closed')
          ? (client.rejection ?? 'The connection closed.')
          : null,
      send: (cmd) => client?.send(cmd),
      lobby: (action) => client?.lobbyAction(action),
      clearError: () => client?.clearError(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, version],
  )
}

// ── connecting ─────────────────────────────────────────────────────

export type Connection =
  | { k: 'home' }
  | { k: 'busy'; what: string }
  | { k: 'host'; host: GameHost; safety?: string; broker?: string }
  | { k: 'guest'; client: GameClient; safety?: string; broker?: string }
  | { k: 'failed'; message: string }

export interface Lobbying {
  connection: Connection
  openTable(name: string): Promise<void>
  joinTable(code: string, name: string): Promise<void>
  /** Wire up an in-memory table — used by the hotseat harness. */
  openLocalTable(transport: HostTransport, name: string): void
  joinLocal(transport: ClientTransport, name: string, secret: string): GameClient
  reset(): void
}

export function useConnection(): Lobbying {
  const [connection, setConnection] = useState<Connection>({ k: 'home' })
  const live = useRef<{ dispose(): void } | null>(null)

  useEffect(
    () => () => {
      live.current?.dispose()
    },
    [],
  )

  const openTable = async (name: string): Promise<void> => {
    setConnection({ k: 'busy', what: 'Opening a table' })
    try {
      const transport = await createRelayHost()
      const host = new GameHost({ transport, hostName: name, hostSecret: mySecret() })
      live.current = host
      setConnection({
        k: 'host',
        host,
        safety: transport.safetyNumber,
        broker: transport.brokerLabel,
      })
    } catch (err) {
      setConnection({ k: 'failed', message: (err as Error).message })
    }
  }

  const joinTable = async (code: string, name: string): Promise<void> => {
    setConnection({ k: 'busy', what: `Looking for ${code}` })
    try {
      const transport = await connectRelayClient(code)
      const client = new GameClient({ transport, name, secret: mySecret() })
      live.current = client
      setConnection({
        k: 'guest',
        client,
        safety: transport.safetyNumber,
        broker: transport.brokerLabel,
      })
    } catch (err) {
      setConnection({ k: 'failed', message: (err as Error).message })
    }
  }

  const openLocalTable = (transport: HostTransport, name: string): void => {
    const host = new GameHost({ transport, hostName: name, hostSecret: 'local-host', tickMs: 400 })
    live.current = host
    setConnection({ k: 'host', host })
  }

  const joinLocal = (transport: ClientTransport, name: string, secret: string): GameClient =>
    new GameClient({ transport, name, secret })

  return {
    connection,
    openTable,
    joinTable,
    openLocalTable,
    joinLocal,
    reset: () => {
      live.current?.dispose()
      live.current = null
      setConnection({ k: 'home' })
    },
  }
}
