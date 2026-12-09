import {
  apparentOwnRole,
  apparentTeam,
  findPlayer,
  nextId,
  playing,
  roleName,
  whisper,
} from './helpers'
import type { GameState, Letter, Player, RoleId } from './types'

export interface LetterRequest {
  to: string
  text: string
  /** Fraudster only: the name the recipient will see. */
  forgeAs?: string | null
  /** Attach a verified role claim — the blackmailed player's escape hatch. */
  revealRole?: boolean
}

export type LetterCheck = { ok: true; free: boolean } | { ok: false; reason: string }

/** The Lovers write to each other for nothing. */
const isFree = (sender: Player, to: string): boolean => sender.loverId === to

export function checkLetter(s: GameState, senderId: string, req: LetterRequest): LetterCheck {
  const sender = findPlayer(s, senderId)
  const target = findPlayer(s, req.to)

  if (!sender || sender.spectator) return { ok: false, reason: 'Spectators do not write letters.' }
  if (!sender.alive) return { ok: false, reason: 'The dead do not write.' }
  if (!target || target.spectator) return { ok: false, reason: 'No such recipient.' }
  if (!target.alive) return { ok: false, reason: 'They will never read it.' }
  if (target.id === sender.id) return { ok: false, reason: 'You cannot write to yourself.' }
  if (s.phase !== 'day' && s.phase !== 'afternoon')
    return { ok: false, reason: 'Letters are carried by day, not in the dark.' }
  if (!req.text.trim()) return { ok: false, reason: 'The page is blank.' }

  if (sender.queenDebtTo && sender.queenDebtTo !== req.to)
    return {
      ok: false,
      reason: `You owe the Queen a reply. Write to ${findPlayer(s, sender.queenDebtTo)?.name ?? 'her'} first.`,
    }

  if (req.revealRole && !sender.blackmail)
    return { ok: false, reason: 'You have no reason to reveal yourself.' }

  if (req.forgeAs) {
    if (sender.role !== 'fraudster')
      return { ok: false, reason: 'You cannot sign another name.' }
    const forged = findPlayer(s, req.forgeAs)
    if (!forged || forged.spectator || forged.id === sender.id)
      return { ok: false, reason: 'No such name to sign.' }
  }

  const free = isFree(sender, req.to)
  if (!free && sender.letters < 1) return { ok: false, reason: 'You have no letters left.' }

  return { ok: true, free }
}

export function sendLetter(s: GameState, senderId: string, req: LetterRequest): LetterCheck {
  const check = checkLetter(s, senderId, req)
  if (!check.ok) return check

  const sender = findPlayer(s, senderId)!
  const target = findPlayer(s, req.to)!
  const paysQueenDebt = sender.queenDebtTo === req.to

  if (!check.free) sender.letters -= 1
  if (paysQueenDebt) sender.queenDebtTo = null

  const revealed: RoleId | null = req.revealRole ? apparentOwnRole(sender) : null

  const letter: Letter = {
    id: nextId(s),
    round: s.round,
    trueFrom: sender.id,
    apparentFrom: req.forgeAs || sender.id,
    to: target.id,
    text: req.text.trim().slice(0, 500),
    revealsRole: revealed,
    paysQueenDebt,
  }
  s.letters.push(letter)

  // The Queen's correspondence is not optional.
  if (sender.role === 'queen' && !target.queenDebtTo && target.role !== 'queen') {
    target.queenDebtTo = sender.id
    whisper(
      s,
      target.id,
      'The Queen has written to you. You must spend a letter to answer her before you write to anyone else.',
      'system',
    )
  }

  // The Blackmailer's price: a role revealed to one of the wolves.
  if (revealed && sender.blackmail && !sender.blackmail.satisfied) {
    if (apparentTeam(target) === 'wolf') {
      sender.blackmail.satisfied = true
      const text = `A letter bought with blood: ${sender.name} is ${roleName(revealed)}.`
      for (const p of playing(s)) if (p.team === 'wolf') whisper(s, p.id, text, 'reveal')
    }
  }

  return check
}

/** Letters this player is entitled to read. */
export interface VisibleLetter extends Letter {
  /** 'in' | 'out' | 'tapped' */
  channel: 'in' | 'out' | 'tapped'
  /** Name to display as the sender. */
  fromName: string
  toName: string
}

export function visibleLetters(s: GameState, viewerId: string): VisibleLetter[] {
  const viewer = findPlayer(s, viewerId)
  if (!viewer) return []
  const name = (id: string): string => findPlayer(s, id)?.name ?? 'someone'

  const out: VisibleLetter[] = []
  for (const l of s.letters) {
    let channel: VisibleLetter['channel'] | null = null
    if (viewer.spectator) channel = 'tapped'
    else if (l.to === viewerId) channel = 'in'
    else if (l.trueFrom === viewerId) channel = 'out'
    else if (
      viewer.spyTarget &&
      viewer.spyTapFrom != null &&
      // The tap starts working the round after it is placed.
      l.round > viewer.spyTapFrom &&
      (l.to === viewer.spyTarget || l.trueFrom === viewer.spyTarget)
    )
      channel = 'tapped'

    if (!channel) continue
    out.push({
      ...l,
      channel,
      // Only the writer and a moderator see through a forgery.
      fromName:
        channel === 'out' || viewer.spectator ? name(l.trueFrom) : name(l.apparentFrom),
      toName: name(l.to),
    })
  }
  return out
}

/** Letter income at the start of a round, capped at the starting allowance. */
export function grantLetters(s: GameState): void {
  for (const p of playing(s)) {
    if (!p.alive) continue
    p.letters = Math.min(p.letterCap, p.letters + p.letterIncome)
  }
}
