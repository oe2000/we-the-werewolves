/**
 * End-to-end encryption for the relay.
 *
 * The relay is a free public MQTT broker: every topic on it is world-readable,
 * and the room topic is derived from a five-character code. Without this file,
 * joining a game would publish each player's role, their letters and their
 * night actions in plaintext to anyone who cared to subscribe — which would
 * quietly undo the entire point of redactForPlayer.
 *
 * So the broker only ever carries ciphertext. Each client does an ECDH exchange
 * with the host and gets its own AES-GCM key, meaning the broker, and any
 * stranger watching it, sees opaque blobs addressed to opaque ids.
 *
 * What this does not defend against: an active attacker who already knows your
 * lobby code could publish their own host announcement and try to be the host
 * you talk to. The code is mixed into key derivation, so an attacker must at
 * least know it, and `fingerprint()` gives players a four-character check they
 * can say out loud to be certain. Against a passive snooper — the realistic
 * threat on a shared broker — this is sound.
 */

const SUBTLE = (): SubtleCrypto => {
  const c = globalThis.crypto
  if (!c?.subtle) {
    throw new Error('This browser has no Web Crypto, so it cannot join securely.')
  }
  return c.subtle
}

const CURVE = { name: 'ECDH', namedCurve: 'P-256' } as const
const utf8 = (s: string): Uint8Array<ArrayBuffer> => {
  const bytes = new TextEncoder().encode(s)
  const out = new Uint8Array(new ArrayBuffer(bytes.length))
  out.set(bytes)
  return out
}

const INFO = utf8('wtw-relay-v1')

export interface KeyPair {
  privateKey: CryptoKey
  /** Raw uncompressed public point, base64, safe to publish. */
  publicKey: string
}

export async function generateKeyPair(): Promise<KeyPair> {
  const pair = await SUBTLE().generateKey(CURVE, false, ['deriveBits'])
  const raw = await SUBTLE().exportKey('raw', pair.publicKey)
  return { privateKey: pair.privateKey, publicKey: toB64(new Uint8Array(raw)) }
}

/**
 * Turn (my private key, their public key, the lobby code) into one AES key.
 *
 * The code goes in as the HKDF salt rather than as a secret. It does not add
 * real entropy — it is five characters read across a room — but it does bind a
 * derived key to one specific room, so a key agreed for one table is useless at
 * another even between the same two people.
 */
export async function deriveSharedKey(
  myPrivate: CryptoKey,
  theirPublicB64: string,
  code: string,
): Promise<CryptoKey> {
  const subtle = SUBTLE()
  const theirKey = await subtle.importKey('raw', fromB64(theirPublicB64), CURVE, false, [])
  const bits = await subtle.deriveBits({ name: 'ECDH', public: theirKey }, myPrivate, 256)
  const base = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey'])
  return subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: utf8(code), info: INFO },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export interface Sealed {
  /** Nonce, base64. Fresh for every message; never reused under one key. */
  n: string
  /** Ciphertext with its GCM tag, base64. */
  c: string
}

export async function seal(key: CryptoKey, payload: unknown): Promise<Sealed> {
  const iv = new Uint8Array(new ArrayBuffer(12))
  globalThis.crypto.getRandomValues(iv)
  const body = utf8(JSON.stringify(payload))
  const out = await SUBTLE().encrypt({ name: 'AES-GCM', iv }, key, body)
  return { n: toB64(iv), c: toB64(new Uint8Array(out)) }
}

/**
 * Returns null rather than throwing on anything that fails to open. On a shared
 * broker, junk and other people's traffic arrive as a matter of course, and a
 * forged message must be indistinguishable from noise to the caller — GCM's tag
 * check is what makes tampering a decryption failure rather than a bad move.
 */
export async function unseal<T>(key: CryptoKey, sealed: Sealed): Promise<T | null> {
  try {
    const out = await SUBTLE().decrypt(
      { name: 'AES-GCM', iv: fromB64(sealed.n) },
      key,
      fromB64(sealed.c),
    )
    return JSON.parse(new TextDecoder().decode(out)) as T
  } catch {
    return null
  }
}

/**
 * A four-character check on a public key, for reading aloud.
 *
 * If the host's screen and a player's screen show the same four characters,
 * nobody is sitting in between. It is the cheap answer to the one weakness
 * above, and it costs a sentence to use.
 */
export async function fingerprint(publicKeyB64: string): Promise<string> {
  const digest = await SUBTLE().digest('SHA-256', fromB64(publicKeyB64))
  const bytes = new Uint8Array(digest)
  // Same alphabet as the lobby code: no vowels, no look-alikes.
  const ALPHABET = '23456789BCDFGHJKLMNPQRSTVWXYZ'
  let out = ''
  for (let i = 0; i < 4; i++) out += ALPHABET[bytes[i] % ALPHABET.length]
  return out
}

/** A random opaque id, used so a client's topic reveals nothing about them. */
export function randomId(bytes = 12): string {
  const b = new Uint8Array(new ArrayBuffer(bytes))
  globalThis.crypto.getRandomValues(b)
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
}

function toB64(bytes: Uint8Array<ArrayBuffer>): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64)
  const out = new Uint8Array(new ArrayBuffer(s.length))
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}
