import { ROLES, ROYAL_ROLES } from './roles'
import type { GameState, LogEntry, Player, RoleId, Team } from './types'

export const findPlayer = (s: GameState, id: string): Player | undefined =>
  s.players.find((p) => p.id === id)

export const mustFind = (s: GameState, id: string): Player => {
  const p = findPlayer(s, id)
  if (!p) throw new Error(`No such player: ${id}`)
  return p
}

export const playing = (s: GameState): Player[] => s.players.filter((p) => !p.spectator)

export const living = (s: GameState): Player[] => playing(s).filter((p) => p.alive)

/**
 * How other players' abilities read this player's role.
 *
 * - A Fraudster forgery overrides everything.
 * - An unawakened Witch Doctor reads as the Doctor, in line with the role's
 *   promise that it "behaves as such" until the first delayed death lands.
 */
export function apparentRole(p: Player): RoleId {
  if (p.disguisedAs) return p.disguisedAs
  if (p.role === 'witchDoctor' && !p.witchDoctorAwakened) return 'doctor'
  return p.role
}

/**
 * How other players' abilities read this player's team. The Accomplice is
 * explicitly treated as a Villager by anything that targets or affects them.
 */
export function apparentTeam(p: Player): Team {
  const role = apparentRole(p)
  if (role === 'accomplice') return 'village'
  return ROLES[role].team
}

export const isApparentRoyal = (p: Player): boolean => ROYAL_ROLES.includes(apparentRole(p))

export const isTrueRoyal = (p: Player): boolean => ROYAL_ROLES.includes(p.role)

/** Abilities suppressed by the Witch for the current round. */
export const isDisabled = (s: GameState, p: Player): boolean => p.disabledInRound === s.round

/** The ability a player actually wields — the King may be using a stolen one. */
export const effectiveAbility = (p: Player): RoleId => p.stolenAbility ?? apparentOwnRole(p)

/** The role the player themselves believes they hold. */
export function apparentOwnRole(p: Player): RoleId {
  if (p.role === 'witchDoctor' && !p.witchDoctorAwakened) return 'doctor'
  return p.role
}

export const livingWerewolfCount = (s: GameState): number =>
  living(s).filter((p) => p.role === 'werewolf').length

export function nightTargetCount(s: GameState, ability: RoleId): number {
  const def = ROLES[ability].night
  if (!def) return 0
  if (typeof def.targets === 'number') return def.targets
  return def.targets({
    livingWerewolfCount: livingWerewolfCount(s),
    livingCount: living(s).length,
  })
}

export const nextId = (s: GameState): string => `e${s.nextId++}`

export function log(s: GameState, text: string, tone: LogEntry['tone'] = 'neutral'): void {
  s.publicLog.push({ id: nextId(s), round: s.round, phase: s.phase, text, tone })
}

export function whisper(
  s: GameState,
  playerId: string,
  text: string,
  tone: LogEntry['tone'] = 'omen',
): void {
  const list = s.privateLog[playerId] ?? (s.privateLog[playerId] = [])
  list.push({ id: nextId(s), round: s.round, phase: s.phase, text, tone })
}

export function whisperTeam(s: GameState, team: Team, text: string): void {
  for (const p of playing(s)) if (p.team === team) whisper(s, p.id, text)
}

/** Players the Werewolf, Witch, Conjurer and Blackmailer see as allies. */
export const wolfTeammates = (s: GameState, self: Player): Player[] =>
  playing(s).filter((p) => p.team === 'wolf' && p.id !== self.id)

export const fiends = (s: GameState, self: Player): Player[] =>
  playing(s).filter((p) => p.role === 'fiend' && p.id !== self.id)

export const royals = (s: GameState): Player[] => playing(s).filter(isTrueRoyal)

export const roleName = (id: RoleId): string => ROLES[id].name

export const nameOf = (s: GameState, id: string): string => findPlayer(s, id)?.name ?? 'someone'

export const names = (s: GameState, ids: string[]): string =>
  ids.map((id) => nameOf(s, id)).join(', ')

/** Vote weight — the Duke speaks with three voices. */
export const voteWeight = (p: Player): number => (p.role === 'duke' ? 3 : 1)
