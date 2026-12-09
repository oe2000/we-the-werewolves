import { useEffect, useRef, useState } from 'react'
import { GameClient } from '../net/client'
import { GameHost } from '../net/host'
import { connectPeerClient, createPeerHost } from '../net/peer'
import '../ui/theme.css'

type Status = 'running' | 'pass' | 'fail'

interface Step {
  label: string
  status: Status
  detail?: string
}

/**
 * Opens a real table and dials it from a second peer in this same page, so the
 * whole WebRTC path gets exercised: registering the lobby code with the public
 * broker, the data channel, and a redacted view arriving over the wire.
 *
 * Reachable at ?netcheck=1 in development and on a deployed build, which makes
 * it the first thing to try when a player says they cannot join.
 */
export function NetCheck() {
  const [steps, setSteps] = useState<Step[]>([])
  const [code, setCode] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const push = (label: string, status: Status, detail?: string): void =>
      setSteps((prev) => [...prev.filter((s) => s.label !== label), { label, status, detail }])

    let host: GameHost | null = null
    let guest: GameClient | null = null

    const waitFor = async (what: string, test: () => boolean, ms = 15000): Promise<void> => {
      const deadline = Date.now() + ms
      while (Date.now() < deadline) {
        if (test()) return
        await new Promise((r) => setTimeout(r, 120))
      }
      throw new Error(`Timed out waiting for ${what}`)
    }

    const run = async (): Promise<void> => {
      push('Register a lobby code with the broker', 'running')
      const transport = await createPeerHost()
      host = new GameHost({ transport, hostName: 'Host', hostSecret: 'netcheck-host' })
      setCode(host.code)
      push('Register a lobby code with the broker', 'pass', host.code)

      push('Dial that code from a second peer', 'running')
      const clientTransport = await connectPeerClient(host.code)
      guest = new GameClient({ transport: clientTransport, name: 'Guest', secret: 'netcheck-guest' })
      await waitFor('the welcome', () => guest!.playerId !== null)
      push('Dial that code from a second peer', 'pass', `seated as ${guest.playerId}`)

      push('Receive a lobby view over the data channel', 'running')
      await waitFor('a lobby view', () => guest!.snapshot?.kind === 'lobby')
      const seats =
        guest.snapshot?.kind === 'lobby' ? guest.snapshot.lobby.seats.length : 0
      push('Receive a lobby view over the data channel', 'pass', `${seats} seats visible`)

      push('Send a command back to the host', 'running')
      guest.lobbyAction({ a: 'start' })
      await waitFor('the host to refuse a guest’s start', () => guest!.error !== null)
      push('Send a command back to the host', 'pass', `host replied: “${guest.error}”`)
    }

    run().catch((err: Error) => {
      setSteps((prev) => {
        const i = prev.findIndex((s) => s.status === 'running')
        const failed: Step = {
          label: i === -1 ? 'Connect' : prev[i].label,
          status: 'fail',
          detail: err.message,
        }
        return i === -1 ? [...prev, failed] : [...prev.slice(0, i), failed]
      })
    })

    return () => {
      guest?.dispose()
      host?.dispose()
    }
  }, [])

  const failed = steps.some((s) => s.status === 'fail')
  const done = steps.length === 4 && steps.every((s) => s.status === 'pass')

  return (
    <div className="app" data-phase="night">
      <div className="centered">
        <h1 className="title">
          Connection
          <em>check</em>
        </h1>
        <p className="tagline">
          Two peers, one page, the real WebRTC path. If this passes here, hosting and joining
          work from this browser and network.
        </p>

        <div className="panel" style={{ width: 'min(100%, 36rem)' }}>
          {steps.map((s) => (
            <div key={s.label} className="row" style={{ alignItems: 'flex-start', padding: '0.3rem 0' }}>
              <span
                style={{
                  width: '1.2rem',
                  color:
                    s.status === 'pass'
                      ? 'var(--gild)'
                      : s.status === 'fail'
                        ? 'var(--blood-bright)'
                        : 'var(--ash)',
                }}
              >
                {s.status === 'pass' ? '✓' : s.status === 'fail' ? '✗' : '…'}
              </span>
              <span>
                {s.label}
                {s.detail ? <span className="muted small"> — {s.detail}</span> : null}
              </span>
            </div>
          ))}
          {steps.length === 0 ? <p className="muted small">Starting…</p> : null}
        </div>

        {done ? <p style={{ color: 'var(--gild)' }}>All four passed. {code} answered itself.</p> : null}
        {failed ? (
          <p className="err" style={{ maxWidth: '44ch', textAlign: 'center' }}>
            A firewall, VPN or corporate network is the usual cause. WebRTC needs UDP out.
          </p>
        ) : null}

        <a href="./">Back to the game</a>
      </div>
    </div>
  )
}
