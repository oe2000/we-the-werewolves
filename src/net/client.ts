import type { Command } from '../game/engine'
import type { ClientMsg, HostMsg, HostSnapshot, LobbyAction } from './protocol'
import type { ClientTransport } from './transport'

export type ClientStatus = 'connecting' | 'joined' | 'rejected' | 'closed'

export interface GameClientOptions {
  transport: ClientTransport
  name: string
  secret: string
}

/** A spoke: sends commands, renders whatever redacted view comes back. */
export class GameClient {
  playerId: string | null = null
  code: string | null = null
  status: ClientStatus = 'connecting'
  /** Last transient refusal, e.g. "You have no letters left." */
  error: string | null = null
  rejection: string | null = null
  snapshot: HostSnapshot | null = null

  private transport: ClientTransport
  private subs = new Set<() => void>()
  private _version = 0

  /** Bumped on every change, so a late subscriber can tell it missed one. */
  get version(): number {
    return this._version
  }

  constructor(opts: GameClientOptions) {
    this.transport = opts.transport
    this.transport.onMessage((msg) => this.receive(msg))
    this.transport.onClose((reason) => {
      if (this.status !== 'rejected') {
        this.status = 'closed'
        this.rejection = reason === 'closed' ? 'The connection to the host closed.' : reason
      }
      this.emit()
    })
    this.transport.send({ t: 'join', name: opts.name, secret: opts.secret })
  }

  subscribe(cb: () => void): () => void {
    this.subs.add(cb)
    return (): void => {
      this.subs.delete(cb)
    }
  }

  send(cmd: Command): void {
    this.error = null
    this.post({ t: 'cmd', cmd })
  }

  lobbyAction(action: LobbyAction): void {
    this.post({ t: 'lobby', action })
  }

  clearError(): void {
    if (this.error === null) return
    this.error = null
    this.emit()
  }

  dispose(): void {
    this.transport.close()
    this.subs.clear()
  }

  private post(msg: ClientMsg): void {
    if (this.status === 'rejected' || this.status === 'closed') return
    this.transport.send(msg)
  }

  private receive(msg: HostMsg): void {
    switch (msg.t) {
      case 'welcome':
        this.playerId = msg.playerId
        this.code = msg.code
        this.status = 'joined'
        this.rejection = null
        break
      case 'lobby':
        this.snapshot = { kind: 'lobby', lobby: msg.lobby }
        break
      case 'view':
        this.snapshot = { kind: 'game', view: msg.view }
        break
      case 'error':
        this.error = msg.message
        break
      case 'rejected':
        this.status = 'rejected'
        this.rejection = msg.reason
        break
      case 'pong':
        return
    }
    this.emit()
  }

  private emit(): void {
    this._version += 1
    for (const cb of this.subs) cb()
  }
}
