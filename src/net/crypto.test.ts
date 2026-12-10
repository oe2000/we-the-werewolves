import { describe, expect, it } from 'vitest'
import {
  deriveSharedKey,
  fingerprint,
  generateKeyPair,
  randomId,
  seal,
  unseal,
} from './crypto'

const CODE = 'K7NMZ'

/** Host and one client, as the relay sets them up. */
async function pair(code = CODE) {
  const host = await generateKeyPair()
  const client = await generateKeyPair()
  return {
    host,
    client,
    hostKey: await deriveSharedKey(host.privateKey, client.publicKey, code),
    clientKey: await deriveSharedKey(client.privateKey, host.publicKey, code),
  }
}

describe('relay encryption', () => {
  it('lets the two ends agree on a key without sending it', async () => {
    const { hostKey, clientKey } = await pair()
    const sealed = await seal(clientKey, { t: 'join', name: 'Mara' })
    expect(await unseal(hostKey, sealed)).toEqual({ t: 'join', name: 'Mara' })
  })

  it('carries a redacted view back the other way', async () => {
    const { hostKey, clientKey } = await pair()
    const view = { t: 'view', view: { you: { role: 'werewolf' } } }
    const sealed = await seal(hostKey, view)
    expect(await unseal(clientKey, sealed)).toEqual(view)
  })

  it('keeps an eavesdropper on the broker out', async () => {
    const { host, client, hostKey } = await pair()
    // A snooper sees both public keys and every byte published. That is all.
    const snooper = await generateKeyPair()
    const guess = await deriveSharedKey(snooper.privateKey, host.publicKey, CODE)
    const sealed = await seal(hostKey, { t: 'view', secret: 'the wolves are Ilya and Tobias' })
    expect(await unseal(guess, sealed)).toBeNull()
    // Nor does knowing the client's public key help.
    const guess2 = await deriveSharedKey(snooper.privateKey, client.publicKey, CODE)
    expect(await unseal(guess2, sealed)).toBeNull()
  })

  it('rejects a tampered message instead of returning half of one', async () => {
    const { hostKey, clientKey } = await pair()
    const sealed = await seal(clientKey, { t: 'vote', target: 'p2' })
    const bytes = atob(sealed.c).split('')
    bytes[0] = String.fromCharCode(bytes[0].charCodeAt(0) ^ 0xff)
    expect(await unseal(hostKey, { ...sealed, c: btoa(bytes.join('')) })).toBeNull()
  })

  it('will not open a message replayed into a different room', async () => {
    const host = await generateKeyPair()
    const client = await generateKeyPair()
    const inRoomA = await deriveSharedKey(host.privateKey, client.publicKey, 'AAAAA')
    const inRoomB = await deriveSharedKey(client.privateKey, host.publicKey, 'BBBBB')
    const sealed = await seal(inRoomA, { t: 'ping' })
    expect(await unseal(inRoomB, sealed)).toBeNull()
  })

  it('never repeats a nonce', async () => {
    const { clientKey } = await pair()
    const nonces = new Set<string>()
    for (let i = 0; i < 64; i++) nonces.add((await seal(clientKey, { i })).n)
    expect(nonces.size).toBe(64)
  })

  it('gives both ends the same safety number, and a different one per host', async () => {
    const a = await generateKeyPair()
    const b = await generateKeyPair()
    const fa = await fingerprint(a.publicKey)
    expect(await fingerprint(a.publicKey)).toBe(fa)
    expect(fa).toHaveLength(4)
    expect(fa).toMatch(/^[23456789BCDFGHJKLMNPQRSTVWXYZ]{4}$/)
    expect(await fingerprint(b.publicKey)).not.toBe(fa)
  })

  it('hands out ids that do not collide', () => {
    const ids = new Set<string>()
    for (let i = 0; i < 500; i++) ids.add(randomId())
    expect(ids.size).toBe(500)
  })
})
