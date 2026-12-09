import { ROLES } from '../roles'
import type { Rng } from '../rng'
import {
  apparentTeam,
  isTrueRoyal,
  log,
  mustFind,
  nameOf,
  playing,
  roleName,
  whisper,
} from '../helpers'
import type { DeathSource, GameState, Player, RoleId, Team } from '../types'

export interface Kill {
  victim: string
  killerId: string
  source: DeathSource
}

export interface SaveContext {
  /** Doctor protections in force tonight: victim id -> protector ids. */
  protectedBy: Map<string, string[]>
  /** Princess id -> the player who dies in her place. */
  princessShield: Map<string, string>
  /** Prince id -> the player he watches tonight. */
  princeWatch: Map<string, string>
  /** Night-only saves (Doctor, Princess, Prince) are off during the day. */
  allowNightSaves: boolean
}

export const emptySaveContext = (allowNightSaves: boolean): SaveContext => ({
  protectedBy: new Map(),
  princessShield: new Map(),
  princeWatch: new Map(),
  allowNightSaves,
})

const SOURCE_TEXT: Record<DeathSource, string> = {
  lynch: 'was dragged from the square and hanged',
  werewolf: 'was found torn apart',
  assassin: 'was found with a blade between the ribs',
  hunter: 'was felled by an arrow',
  executioner: 'was put to death before the crowd',
  conjurer: 'crumbled where they stood',
  maniac: 'was butchered in the dark',
  blackmail: 'was found dead, a letter unwritten',
  witchDoctor: 'sickened in the night and did not wake',
  king: 'was struck down',
  princess: 'was found dead',
  heartbreak: 'died of a broken heart',
  plague: 'succumbed to the plague',
}

/** Turn a player into a Plague Victim. */
export function infect(s: GameState, p: Player): void {
  p.role = 'plagueVictim'
  p.team = 'neutral'
  p.plagued = true
  p.stolenAbility = null
  whisper(
    s,
    p.id,
    'Your skin blisters and your breath turns foul. You are a Plague Victim now.',
    'reveal',
  )
}

/** Change a player's role, carrying its team with it. */
export function setRole(s: GameState, p: Player, role: RoleId, announceToSelf: string): void {
  p.role = role
  p.team = ROLES[role].team
  if (role === 'plagueVictim') p.plagued = true
  if (role === 'knight') p.knightCharge = true
  p.stolenAbility = null
  whisper(s, p.id, announceToSelf, 'reveal')
}

export const revealRolePublicly = (s: GameState, p: Player, why: string): void => {
  p.roleRevealed = true
  log(s, `${why} ${p.name} is ${roleName(p.role)}.`, 'reveal')
}

/**
 * Resolve a batch of kills through the mitigation chain:
 * plague, then Princess, Doctor, Prince, and finally the Knight's one return.
 * Redirects and heartbreak re-enter the queue, so cascades settle here.
 * Returns the ids of players who actually died.
 */
export function processKills(
  s: GameState,
  kills: Kill[],
  ctx: SaveContext,
  _rng: Rng,
): string[] {
  // The Knight keeps his return only while no royalty has yet fallen; deaths
  // landing in this same batch do not disarm him.
  const royaltyAlreadyFallen = playing(s).some((p) => !p.alive && isTrueRoyal(p))

  const queue: Kill[] = [...kills]
  const died: string[] = []
  const princessUsed = new Set<string>()
  let guard = 0

  while (queue.length) {
    if (guard++ > 200) break
    const kill = queue.shift()!
    const victim = mustFind(s, kill.victim)
    if (!victim.alive || victim.spectator) continue

    const unstoppable = kill.source === 'heartbreak'

    // a. The plague turns the knife around.
    if (!unstoppable && victim.role === 'plagueVictim' && kill.source !== 'lynch') {
      const killer = s.players.find((p) => p.id === kill.killerId)
      if (killer && killer.alive && killer.id !== victim.id && killer.role !== 'plagueVictim') {
        infect(s, killer)
        whisper(s, victim.id, 'Someone tried to kill you. The plague took them instead.')
        continue
      }
      // No valid killer to infect (or they are already plagued): the victim lives on.
      if (killer && killer.role === 'plagueVictim') {
        whisper(s, victim.id, 'Someone tried to kill you, but they already carry the plague.')
        continue
      }
    }

    // b. The Princess puts another body in her place.
    if (
      !unstoppable &&
      ctx.allowNightSaves &&
      victim.role === 'princess' &&
      ctx.princessShield.has(victim.id) &&
      !princessUsed.has(victim.id)
    ) {
      princessUsed.add(victim.id)
      const substitute = ctx.princessShield.get(victim.id)!
      whisper(
        s,
        victim.id,
        `Death came for you tonight. ${nameOf(s, substitute)} was taken in your place.`,
        'reveal',
      )
      queue.push({ victim: substitute, killerId: kill.killerId, source: kill.source })
      continue
    }

    // c. The Doctor pulls them back.
    if (!unstoppable && ctx.allowNightSaves && ctx.protectedBy.has(victim.id)) {
      for (const docId of ctx.protectedBy.get(victim.id)!) {
        whisper(s, docId, `Your patient ${victim.name} was attacked tonight. You saved them.`, 'reveal')
      }
      whisper(s, victim.id, 'Someone came for your life tonight. A healer dragged you back.', 'reveal')
      continue
    }

    // d. The Prince was watching the right person.
    if (
      !unstoppable &&
      ctx.allowNightSaves &&
      victim.role === 'prince' &&
      ctx.princeWatch.get(victim.id) === kill.killerId
    ) {
      whisper(s, victim.id, 'You were killed tonight — and the one you watched brought you back.', 'reveal')
      continue
    }

    // e. The Knight returns, once.
    if (!unstoppable && victim.role === 'knight' && victim.knightCharge && !royaltyAlreadyFallen) {
      victim.knightCharge = false
      whisper(s, victim.id, 'You fell, and you rose again. That was your one return.', 'reveal')
      const killer = s.players.find((p) => p.id === kill.killerId)
      if (killer && killer.team === 'wolf' && kill.source !== 'lynch') {
        whisper(s, victim.id, `You saw the face of your killer: ${killer.name}.`, 'reveal')
      }
      continue
    }

    victim.alive = false
    victim.deathRound = s.round
    victim.deathSource = kill.source
    died.push(victim.id)

    // Heartbreak is not survivable.
    if (victim.loverId) {
      const lover = s.players.find((p) => p.id === victim.loverId)
      if (lover?.alive) queue.push({ victim: lover.id, killerId: victim.id, source: 'heartbreak' })
    }
  }

  return died
}

/** Announce deaths and apply the knock-on effects of who died. */
export function applyDeathFallout(s: GameState, died: string[]): void {
  for (const id of died) {
    const p = mustFind(s, id)
    const how = SOURCE_TEXT[p.deathSource ?? 'lynch']
    const tail = s.settings.revealRoleOnDeath || p.roleRevealed ? ` They were ${roleName(p.role)}.` : ''
    log(s, `${p.name} ${how}.${tail}`, 'death')
  }

  if (died.length === 0) return

  // Any royal death strips every Knight of his return.
  if (died.some((id) => isTrueRoyal(mustFind(s, id)))) {
    for (const p of playing(s)) {
      if (p.knightCharge) {
        p.knightCharge = false
        whisper(s, p.id, 'Royalty has fallen. Your second life is spent with them.', 'reveal')
      }
    }
  }

  // A dead Werewolf frees a Hunter who shot one of its servants.
  if (died.some((id) => mustFind(s, id).role === 'werewolf')) {
    for (const p of playing(s)) {
      if (p.hunterState === 'awaitingWolfDeath') {
        p.hunterState = 'ready'
        whisper(s, p.id, 'A Werewolf lies dead. You may hunt again.')
      }
    }
  }
}

export const teamOf = (p: Player): Team => p.team
export const apparent = apparentTeam
