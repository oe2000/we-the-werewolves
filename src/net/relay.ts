import mqtt, { type MqttClient } from 'mqtt'
import { newCode } from './code'
import {
  deriveSharedKey,
  fingerprint,
  generateKeyPair,
  randomId,
  seal,
  unseal,
  type KeyPair,
  type Sealed,
} from './crypto'
import type { ClientMsg, HostMsg } from './protocol'
import type { ClientTransport, HostTransport } from './transport'

/**
 * The transport, over a public MQTT broker.
 *
 * This replaced WebRTC because WebRTC did not work. PeerJS's default ICE config
 * pointed at eu-0 and us-0.turn.peerjs.com, and neither host resolves in DNS
 * any more, so there was no relay candidate at all: two players connected only
 * when their NATs happened to allow a direct path. Its signalling broker was
 * also not reachable for every player, which is why one of them could not even
 * open a table. One outbound WSS connection on 443 now does both jobs.
 *
 * Two things learned the hard way, both of which shape the design below:
 *
 * 1. EMQX's public broker silently discards retained messages. A first version
 *    had the host leave a retained announcement for joiners to find, which
 *    worked on HiveMQ and failed on EMQX with "no game is listening on that
 *    code". Nothing here relies on retention now: discovery is a live
 *    request/response, so it behaves the same on any broker.
 * 2. Host and joiner must end up on the SAME broker. Picking one independently
 *    at each end means a host on EMQX and a guest on HiveMQ never meet. The
 *    joiner therefore hunts: it asks each broker in turn until a host answers.
 *
 * Everything the broker carries is encrypted per client — see crypto.ts for
 * why that is not optional on a world-readable relay.
 */

interface Broker {
  url: string
  label: string
}

// HiveMQ first: it behaved correctly on every probe, including retention, which
// suggests a less heavily throttled deployment. EMQX is a different operator,
// so it covers the case where HiveMQ is down or blocked.
const BROKERS: Broker[] = [
  { url: 'wss://broker.hivemq.com:8884/mqtt', label: 'HiveMQ' },
  { url: 'wss://broker.emqx.io:8084/mqtt', label: 'EMQX' },
]

const CONNECT_TIMEOUT_MS = 7000
const CLAIM_WINDOW_MS = 800
/** Per broker, while a joiner is hunting for the host. */
const HOST_ANSWER_MS = 4000
const HEARTBEAT_MS = 2000
const OFFLINE_AFTER_MS = 7000

const PREFIX = 'wtw/1'

const topics = (code: string) => ({
  up: `${PREFIX}/${code}/up`,
  dn: (id: string) => `${PREFIX}/${code}/dn/${id}`,
  ping: `${PREFIX}/${code}/ping`,
  pong: `${PREFIX}/${code}/pong`,
  bye: `${PREFIX}/${code}/bye`,
  hb: `${PREFIX}/${code}/hb`,
})

type Up =
  | { k: 'hello'; id: string; pub: string }
  | ({ k: 'msg'; id: string } & Sealed)

type Dn = { k: 'key'; pub: string } | { k: 'rekey' } | ({ k: 'msg' } & Sealed)

const decode = <T,>(payload: Uint8Array): T | null => {
  try {
    return JSON.parse(new TextDecoder().decode(payload)) as T
  } catch {
    return null
  }
}

function openBroker(broker: Broker, will?: { topic: string; payload: string }): Promise<MqttClient> {
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(broker.url, {
      clientId: `wtw_${randomId(8)}`,
      clean: true,
      protocolVersion: 4,
      keepalive: 30,
      // Failover is handled here, one broker at a time, rather than letting
      // mqtt.js retry one that is blocked on this network forever.
      reconnectPeriod: 0,
      connectTimeout: CONNECT_TIMEOUT_MS,
      ...(will ? { will: { ...will, qos: 1 as const, retain: false } } : {}),
    })
    const timer = setTimeout(() => {
      client.end(true)
      reject(new Error('timed out'))
    }, CONNECT_TIMEOUT_MS)
    client.once('connect', () => {
      clearTimeout(timer)
      resolve(client)
    })
    client.once('error', (err) => {
      clearTimeout(timer)
      client.end(true)
      reject(err)
    })
  })
}

const subscribe = (client: MqttClient, topic: string | string[]): Promise<void> =>
  new Promise((resolve, reject) =>
    client.subscribe(topic, { qos: 1 }, (err) => (err ? reject(err) : resolve())),
  )

const publish = (client: MqttClient, topic: string, body: unknown): Promise<void> =>
  new Promise((resolve) =>
    client.publish(topic, typeof body === 'string' ? body : JSON.stringify(body), { qos: 1 }, () =>
      resolve(),
    ),
  )

export interface RelayHost extends HostTransport {
  /** Read aloud with the code so players can confirm whose table they joined. */
  readonly safetyNumber: string
  readonly brokerLabel: string
}

/** Claim a free code on a relay and accept joiners. */
export async function createRelayHost(maxAttempts = 4): Promise<RelayHost> {
  const keys = await generateKeyPair()
  const failures: string[] = []

  for (const broker of BROKERS) {
    let client: MqttClient
    try {
      client = await openBroker(broker)
    } catch (err) {
      failures.push(`${broker.label}: ${(err as Error).message}`)
      continue
    }

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const code = newCode()
      if (await isFree(client, code)) return buildHost(client, broker, code, keys)
    }
    client.end(true)
    failures.push(`${broker.label}: every code tried was in use`)
  }

  throw new Error(
    `Could not open a table. ${failures.join('; ')}. If this keeps happening, something may be blocking outbound WSS on 443.`,
  )
}

/**
 * Ask whether anyone is already hosting this code.
 *
 * A live question rather than a retained flag, because one of the two brokers
 * drops retained messages. An existing host answers on /pong; silence means the
 * code is ours. Silence is also what an unreachable broker produces, but we
 * only get here on a connected client.
 */
function isFree(client: MqttClient, code: string): Promise<boolean> {
  const t = topics(code)
  return new Promise((resolve) => {
    let settled = false
    const finish = (free: boolean): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      client.removeListener('message', onMessage)
      client.unsubscribe(t.pong)
      resolve(free)
    }
    const onMessage = (topic: string): void => {
      if (topic === t.pong) finish(false)
    }
    const timer = setTimeout(() => finish(true), CLAIM_WINDOW_MS)

    client.on('message', onMessage)
    client.subscribe(t.pong, { qos: 1 }, (err) => {
      if (err) finish(false)
      else void publish(client, t.ping, { k: 'anyone' })
    })
  })
}

interface Spoke {
  id: string
  key: CryptoKey
  lastSeen: number
}

async function buildHost(
  client: MqttClient,
  broker: Broker,
  code: string,
  keys: KeyPair,
): Promise<RelayHost> {
  const t = topics(code)
  const spokes = new Map<string, Spoke>()
  let joinCb: ((id: string) => void) | null = null
  let leaveCb: ((id: string) => void) | null = null
  let msgCb: ((id: string, msg: ClientMsg) => void) | null = null

  // Anything that lands before GameHost attaches its handlers has to wait, or
  // the first join is silently dropped. The gate is onMessage alone, because
  // joining is driven by the client's own `join` message.
  const pending: Array<() => void> = []
  const run = (fn: () => void): void => {
    if (msgCb) fn()
    else pending.push(fn)
  }
  const drain = (): void => {
    if (!msgCb) return
    while (pending.length) pending.shift()!()
  }

  const handle = async (topic: string, payload: Uint8Array): Promise<void> => {
    if (topic === t.ping) {
      // Another browser is checking whether this code is taken.
      await publish(client, t.pong, { k: 'here' })
      return
    }
    if (topic !== t.up) return

    const up = decode<Up>(payload)
    if (!up) return

    if (up.k === 'hello') {
      if (typeof up.id !== 'string' || typeof up.pub !== 'string') return
      try {
        const key = await deriveSharedKey(keys.privateKey, up.pub, code)
        const existing = spokes.get(up.id)
        spokes.set(up.id, { id: up.id, key, lastSeen: Date.now() })
        // Reply in the clear: this is the public half of the exchange, and the
        // joiner cannot read anything sealed until it has it.
        await publish(client, t.dn(up.id), { k: 'key', pub: keys.publicKey } satisfies Dn)
        if (!existing) run(() => joinCb?.(up.id))
      } catch {
        /* a public key we cannot import is not a player */
      }
      return
    }

    if (up.k !== 'msg' || typeof up.id !== 'string') return
    const spoke = spokes.get(up.id)
    if (!spoke) {
      // We have forgotten this client — pruned as idle, or this host restarted.
      // Ask for a fresh hello rather than leaving them on a dead seat.
      await publish(client, t.dn(up.id), { k: 'rekey' } satisfies Dn)
      return
    }

    const msg = await unseal<ClientMsg>(spoke.key, up)
    // A message that will not open is either noise from the shared broker or a
    // forgery. Either way it is not a move.
    if (!msg) return

    spoke.lastSeen = Date.now()
    if (msg.t === 'ping') return
    run(() => msgCb?.(spoke.id, msg))
  }

  client.on('message', (topic, payload) => void handle(topic, payload))

  // A will would be the natural way to announce a dead host, but its topic has
  // to be named at connect time and the code is not known until after the
  // claim. A beat covers the same ground and does not care whether the broker
  // honours wills: players see the table close either way.
  const beat = setInterval(() => void publish(client, t.hb, { k: 'alive' }), HEARTBEAT_MS)

  const sweep = setInterval(() => {
    const now = Date.now()
    for (const spoke of [...spokes.values()]) {
      if (now - spoke.lastSeen <= OFFLINE_AFTER_MS) continue
      spokes.delete(spoke.id)
      run(() => leaveCb?.(spoke.id))
    }
  }, HEARTBEAT_MS)

  const sendTo = async (spoke: Spoke, msg: HostMsg): Promise<void> => {
    const sealed = await seal(spoke.key, msg)
    await publish(client, t.dn(spoke.id), { k: 'msg', ...sealed } satisfies Dn)
  }

  await subscribe(client, [t.up, t.ping])

  return {
    code,
    safetyNumber: await fingerprint(keys.publicKey),
    brokerLabel: broker.label,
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
    send: (id, msg) => {
      const spoke = spokes.get(id)
      if (spoke) void sendTo(spoke, msg)
    },
    broadcast: (msg) => {
      // One ciphertext per spoke: each holds a different key, so there is no
      // single payload that could be published once.
      for (const spoke of spokes.values()) void sendTo(spoke, msg)
    },
    close: () => {
      clearInterval(sweep)
      clearInterval(beat)
      void publish(client, t.bye, { k: 'bye' }).then(() => client.end(true))
    },
  }
}

export interface RelayClient extends ClientTransport {
  readonly safetyNumber: string
  readonly brokerLabel: string
}

/**
 * Join a table by code, hunting across brokers until a host answers.
 *
 * The hunt is the point: the host is on exactly one broker and the joiner has
 * no way to know which, so trying each in turn is what makes a mismatch
 * invisible instead of fatal.
 */
export async function connectRelayClient(code: string): Promise<RelayClient> {
  const failures: string[] = []

  for (const broker of BROKERS) {
    try {
      const found = await tryBroker(broker, code)
      if (found) return found
      failures.push(`${broker.label}: no host answered`)
    } catch (err) {
      failures.push(`${broker.label}: ${(err as Error).message}`)
    }
  }

  throw new Error(
    failures.every((f) => f.includes('no host answered'))
      ? 'No game is listening on that code. Check the code, and that the host still has their tab open.'
      : `Could not reach a relay. ${failures.join('; ')}.`,
  )
}

async function tryBroker(broker: Broker, code: string): Promise<RelayClient | null> {
  const t = topics(code)
  const keys = await generateKeyPair()
  const myId = randomId()
  const client = await openBroker(broker)

  let msgCb: ((msg: HostMsg) => void) | null = null
  let closeCb: ((reason: string) => void) | null = null
  const queued: HostMsg[] = []
  let key: CryptoKey | null = null
  let hostPub: string | null = null
  let closed = false
  let lastHostSeen = Date.now()

  const fail = (reason: string): void => {
    if (closed) return
    closed = true
    client.end(true)
    closeCb?.(reason)
  }

  const handle = async (topic: string, payload: Uint8Array): Promise<void> => {
    if (topic === t.hb) {
      lastHostSeen = Date.now()
      return
    }
    if (topic === t.bye) {
      if (key) fail('The host closed the game.')
      return
    }
    if (topic !== t.dn(myId)) return

    const dn = decode<Dn>(payload)
    if (!dn) return

    if (dn.k === 'key') {
      if (hostPub === dn.pub) return
      hostPub = dn.pub
      key = await deriveSharedKey(keys.privateKey, dn.pub, code)
      return
    }
    if (dn.k === 'rekey') {
      await publish(client, t.up, { k: 'hello', id: myId, pub: keys.publicKey } satisfies Up)
      return
    }
    if (dn.k !== 'msg' || !key) return

    const msg = await unseal<HostMsg>(key, dn)
    if (!msg) return
    if (msgCb) msgCb(msg)
    else queued.push(msg)
  }

  client.on('message', (topic, payload) => void handle(topic, payload))

  // Our own downstream topic first, so the host's answer cannot outrun us.
  await subscribe(client, [t.dn(myId), t.bye, t.hb])
  await publish(client, t.up, { k: 'hello', id: myId, pub: keys.publicKey } satisfies Up)

  const deadline = Date.now() + HOST_ANSWER_MS
  while (!key && Date.now() < deadline) await pause(100)
  if (!key) {
    client.end(true)
    return null
  }

  client.on('close', () => fail('The connection to the relay closed.'))

  const post = async (msg: ClientMsg): Promise<void> => {
    if (closed || !key) return
    const sealed = await seal(key, msg)
    await publish(client, t.up, { k: 'msg', id: myId, ...sealed } satisfies Up)
  }

  const heartbeat = setInterval(() => void post({ t: 'ping' }), HEARTBEAT_MS)
  // Three missed beats. Generous, because a public broker occasionally stalls
  // for a second and closing a live game by mistake is worse than being slow.
  const watchHost = setInterval(() => {
    if (Date.now() - lastHostSeen > OFFLINE_AFTER_MS + HEARTBEAT_MS) {
      clearInterval(watchHost)
      fail('Lost the host. Their tab may have closed.')
    }
  }, HEARTBEAT_MS)

  return {
    safetyNumber: await fingerprint(hostPub!),
    brokerLabel: broker.label,
    send: (msg) => void post(msg),
    onMessage: (cb) => {
      msgCb = cb
      while (queued.length) cb(queued.shift()!)
    },
    onClose: (cb) => void (closeCb = cb),
    close: () => {
      clearInterval(heartbeat)
      clearInterval(watchHost)
      closed = true
      client.end(true)
    },
  }
}

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
