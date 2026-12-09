import Peer, { type DataConnection } from 'peerjs'
import { newCode, peerIdFor } from './code'
import type { ClientMsg, HostMsg } from './protocol'
import type { ClientTransport, HostTransport } from './transport'

const PEER_OPTIONS = { debug: 1 } as const

/**
 * Register a lobby code with the public PeerJS broker and accept spokes.
 * Retries with a fresh code if the id is already taken.
 */
export function createPeerHost(maxAttempts = 6): Promise<HostTransport> {
  return new Promise((resolve, reject) => {
    let attempts = 0

    const attempt = (): void => {
      attempts += 1
      const code = newCode()
      const peer = new Peer(peerIdFor(code), PEER_OPTIONS)
      let opened = false

      peer.on('open', () => {
        opened = true
        resolve(buildHostTransport(peer, code))
      })

      peer.on('error', (err: Error & { type?: string }) => {
        if (opened) return
        peer.destroy()
        if (err.type === 'unavailable-id' && attempts < maxAttempts) attempt()
        else reject(new Error(describePeerError(err)))
      })
    }

    attempt()
  })
}

function buildHostTransport(peer: Peer, code: string): HostTransport {
  const conns = new Map<string, DataConnection>()
  let joinCb: ((id: string) => void) | null = null
  let leaveCb: ((id: string) => void) | null = null
  let msgCb: ((id: string, msg: ClientMsg) => void) | null = null

  // Buffer anything that lands before the GameHost attaches its handlers.
  //
  // The gate is onMessage alone: joining is driven by the client's `join`
  // message, so a host that never registers onJoin is perfectly normal. An
  // earlier version also required joinCb here, which meant the buffer was
  // never drained and every real connection hung after the data channel
  // opened — invisible to the in-memory transport, fatal over WebRTC.
  const pending: Array<() => void> = []
  const run = (fn: () => void): void => {
    if (msgCb) fn()
    else pending.push(fn)
  }
  const drain = (): void => {
    if (!msgCb) return
    while (pending.length) pending.shift()!()
  }

  peer.on('connection', (conn) => {
    conns.set(conn.peer, conn)
    conn.on('open', () => run(() => joinCb?.(conn.peer)))
    conn.on('data', (data) => run(() => msgCb?.(conn.peer, data as ClientMsg)))
    const drop = (): void => {
      conns.delete(conn.peer)
      run(() => leaveCb?.(conn.peer))
    }
    conn.on('close', drop)
    conn.on('error', drop)
  })

  return {
    code,
    onJoin: (cb) => {
      joinCb = cb
      drain()
    },
    onLeave: (cb) => {
      leaveCb = cb
      drain()
    },
    onMessage: (cb) => {
      msgCb = cb
      drain()
    },
    send: (connId, msg) => {
      const conn = conns.get(connId)
      if (conn?.open) conn.send(msg)
    },
    broadcast: (msg) => {
      for (const conn of conns.values()) if (conn.open) conn.send(msg)
    },
    close: () => {
      for (const conn of conns.values()) conn.close()
      conns.clear()
      peer.destroy()
    },
  }
}

/** Dial a host by lobby code. */
export function connectPeerClient(code: string, timeoutMs = 20000): Promise<ClientTransport> {
  return new Promise((resolve, reject) => {
    const peer = new Peer(PEER_OPTIONS)
    let settled = false

    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      peer.destroy()
      reject(new Error('The host did not answer. Check the code and that their tab is still open.'))
    }, timeoutMs)

    const finish = (fn: () => void): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      fn()
    }

    peer.on('open', () => {
      const conn = peer.connect(peerIdFor(code), { reliable: true })
      let msgCb: ((msg: HostMsg) => void) | null = null
      let closeCb: ((reason: string) => void) | null = null
      const queued: HostMsg[] = []

      conn.on('data', (data) => {
        const msg = data as HostMsg
        if (msgCb) msgCb(msg)
        else queued.push(msg)
      })
      conn.on('close', () => closeCb?.('The host closed the game.'))
      conn.on('error', (err: Error) => closeCb?.(describePeerError(err)))

      conn.on('open', () =>
        finish(() =>
          resolve({
            send: (msg: ClientMsg) => {
              if (conn.open) conn.send(msg)
            },
            onMessage: (cb) => {
              msgCb = cb
              while (queued.length) cb(queued.shift()!)
            },
            onClose: (cb) => void (closeCb = cb),
            close: () => {
              conn.close()
              peer.destroy()
            },
          }),
        ),
      )
    })

    peer.on('error', (err: Error & { type?: string }) => {
      finish(() => {
        peer.destroy()
        reject(new Error(describePeerError(err)))
      })
    })
  })
}

function describePeerError(err: Error & { type?: string }): string {
  switch (err.type) {
    case 'peer-unavailable':
      return 'No game is listening on that code.'
    case 'unavailable-id':
      return 'That lobby code is already in use.'
    case 'browser-incompatible':
      return 'This browser cannot do WebRTC.'
    case 'network':
    case 'server-error':
      return 'Could not reach the matchmaking server. Check your connection.'
    case 'webrtc':
      return 'The peer connection failed — a firewall or VPN may be blocking it.'
    default:
      return err.message || 'The connection failed.'
  }
}
