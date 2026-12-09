/** No vowels (so no code spells anything) and no 0/O/1/I lookalikes. */
const ALPHABET = '23456789BCDFGHJKLMNPQRSTVWXYZ'
export const CODE_LENGTH = 5

export function newCode(): string {
  let out = ''
  const bytes = new Uint8Array(CODE_LENGTH)
  crypto.getRandomValues(bytes)
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length]
  return out
}

/** Keep only characters a code can actually contain, so typos fall away. */
export const normalizeCode = (raw: string): string =>
  [...raw.toUpperCase()].filter((c) => ALPHABET.includes(c)).join('').slice(0, CODE_LENGTH)

export const isValidCode = (code: string): boolean =>
  code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c))

/** The PeerJS id a lobby code maps to. */
export const peerIdFor = (code: string): string => `wtw-${code.toLowerCase()}`

const SECRET_KEY = 'wtw.secret'

/** A stable per-browser secret, so a refresh reclaims the same seat. */
export function mySecret(): string {
  const existing = localStorage.getItem(SECRET_KEY)
  if (existing) return existing
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const secret = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
  localStorage.setItem(SECRET_KEY, secret)
  return secret
}

const NAME_KEY = 'wtw.name'
export const rememberName = (name: string): void => localStorage.setItem(NAME_KEY, name)
export const rememberedName = (): string => localStorage.getItem(NAME_KEY) ?? ''
