import type { ClientMsg, HostMsg } from './protocol'

/** The host side of a star topology: one hub, many spokes. */
export interface HostTransport {
  readonly code: string
  onJoin(cb: (connId: string) => void): void
  onLeave(cb: (connId: string) => void): void
  onMessage(cb: (connId: string, msg: ClientMsg) => void): void
  send(connId: string, msg: HostMsg): void
  broadcast(msg: HostMsg): void
  close(): void
}

export interface ClientTransport {
  send(msg: ClientMsg): void
  onMessage(cb: (msg: HostMsg) => void): void
  onClose(cb: (reason: string) => void): void
  close(): void
}

/**
 * An in-memory transport pair. Used by the hotseat harness to run a whole
 * table in one tab, and by tests that want the real host loop without WebRTC.
 */
export function createLocalPair(code: string): {
  host: HostTransport
  connect: () => ClientTransport
} {
  let joinCb: (id: string) => void = () => {}
  let leaveCb: (id: string) => void = () => {}
  let msgCb: (id: string, m: ClientMsg) => void = () => {}
  const clients = new Map<string, (m: HostMsg) => void>()
  let seq = 0

  const host: HostTransport = {
    code,
    onJoin: (cb) => void (joinCb = cb),
    onLeave: (cb) => void (leaveCb = cb),
    onMessage: (cb) => void (msgCb = cb),
    send: (connId, msg) => clients.get(connId)?.(msg),
    broadcast: (msg) => clients.forEach((fn) => fn(msg)),
    close: () => clients.clear(),
  }

  const connect = (): ClientTransport => {
    const id = `local-${++seq}`
    let onMsg: (m: HostMsg) => void = () => {}
    let onClose: (r: string) => void = () => {}
    clients.set(id, (m) => onMsg(m))
    // Let the caller attach handlers before the host starts talking.
    queueMicrotask(() => joinCb(id))
    return {
      send: (msg) => queueMicrotask(() => msgCb(id, msg)),
      onMessage: (cb) => void (onMsg = cb),
      onClose: (cb) => void (onClose = cb),
      close: () => {
        clients.delete(id)
        leaveCb(id)
        onClose('closed')
      },
    }
  }

  return { host, connect }
}
