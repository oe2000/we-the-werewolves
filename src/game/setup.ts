import { ALL_ROLE_IDS, INITIAL_CHARGES, ROLES, ROYAL_ROLES } from './roles'
import { Rng } from './rng'
import {
  DEFAULT_SETTINGS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  type GameState,
  type Player,
  type RoleId,
  type Settings,
  type Team,
} from './types'

export interface LobbySeat {
  id: string
  name: string
  isHost: boolean
  connected: boolean
}

/** Smart defaults shown on the lobby sliders. */
export const suggestedCounts = (playerCount: number): { wolfCount: number; neutralCount: number } => ({
  wolfCount: Math.max(1, Math.floor(playerCount / 4)),
  neutralCount: playerCount >= 11 ? 2 : playerCount >= 7 ? 1 : 0,
})

export const allowedRoles = (banned: RoleId[]): RoleId[] =>
  ALL_ROLE_IDS.filter((id) => !banned.includes(id))

/**
 * How many seats a team's allowed pool can fill. A role that may repeat makes
 * the capacity unbounded, so we cap the answer at MAX_PLAYERS.
 */
const teamCapacity = (team: Team, allowed: RoleId[]): number => {
  const pool = allowed.filter((id) => ROLES[id].team === team)
  if (pool.some((id) => ROLES[id].allowDuplicates)) return MAX_PLAYERS
  return pool.reduce((sum, id) => sum + (ROLES[id].groupOf ?? 1), 0)
}

export interface SetupProblem {
  kind: 'ban' | 'count'
  message: string
}

/** Everything that would stop the host pressing Begin. */
export function validateSetup(
  playerCount: number,
  banned: RoleId[],
  settings: Settings,
): SetupProblem[] {
  const problems: SetupProblem[] = []
  const allowed = allowedRoles(banned)

  if (playerCount < MIN_PLAYERS)
    problems.push({ kind: 'count', message: `Needs at least ${MIN_PLAYERS} players.` })
  if (playerCount > MAX_PLAYERS)
    problems.push({ kind: 'count', message: `No more than ${MAX_PLAYERS} players.` })

  if (banned.includes('werewolf'))
    problems.push({ kind: 'ban', message: 'The Werewolf cannot be banned — the wolves need a killer.' })
  if (ROYAL_ROLES.every((id) => banned.includes(id)))
    problems.push({ kind: 'ban', message: 'At least one Royal must stay in the deck.' })

  const { wolfCount, neutralCount } = settings
  const villageCount = playerCount - wolfCount - neutralCount

  if (wolfCount < 1) problems.push({ kind: 'count', message: 'There must be at least one Werewolf.' })
  if (neutralCount < 0) problems.push({ kind: 'count', message: 'Neutral count cannot be negative.' })
  if (villageCount < 1)
    problems.push({ kind: 'count', message: 'At least one seat must be left for the Villagers — a Royal needs it.' })

  if (playerCount >= MIN_PLAYERS && villageCount >= 1) {
    if (teamCapacity('wolf', allowed) < wolfCount)
      problems.push({ kind: 'ban', message: `Not enough Werewolf roles left for ${wolfCount} wolves.` })
    if (neutralCount > 0 && teamCapacity('neutral', allowed) < neutralCount)
      problems.push({ kind: 'ban', message: `Not enough Neutral roles left for ${neutralCount} neutrals.` })
    if (teamCapacity('village', allowed) < villageCount)
      problems.push({ kind: 'ban', message: `Not enough Villager roles left for ${villageCount} villagers.` })
  }

  return problems
}

interface DealtSlot {
  role: RoleId
  /** Shared tag for group roles, so the Lovers find each other. */
  group: number | null
}

/**
 * Draw `count` slots from a team's allowed pool. `required` roles are placed
 * first. Roles that may not repeat are drawn at most once; group roles (the
 * Lovers) consume several slots at once.
 */
function drawSlots(
  pool: RoleId[],
  count: number,
  required: RoleId[],
  rng: Rng,
  groupSeq: { next: number },
): DealtSlot[] {
  const out: DealtSlot[] = []
  const used = new Set<RoleId>()

  const place = (role: RoleId) => {
    const size = ROLES[role].groupOf ?? 1
    const group = size > 1 ? groupSeq.next++ : null
    for (let i = 0; i < size; i++) out.push({ role, group })
    if (!ROLES[role].allowDuplicates) used.add(role)
  }

  for (const role of required) {
    if (out.length >= count) break
    place(role)
  }

  let guard = 0
  while (out.length < count) {
    if (guard++ > 500) throw new Error('Could not fill the role slots from the allowed pool')
    const remaining = count - out.length
    const legal = pool.filter((id) => {
      const d = ROLES[id]
      if (!d.allowDuplicates && used.has(id)) return false
      return (d.groupOf ?? 1) <= remaining
    })
    if (legal.length === 0) throw new Error('Could not fill the role slots from the allowed pool')
    place(rng.pick(legal))
  }

  return out.slice(0, count)
}

export interface DealResult {
  slots: DealtSlot[]
  rolePool: RoleId[]
}

/** Build the full ordered list of roles for the table. */
export function dealRoles(
  playerCount: number,
  banned: RoleId[],
  settings: Settings,
  rng: Rng,
): DealResult {
  const problems = validateSetup(playerCount, banned, settings)
  if (problems.length) throw new Error(problems.map((p) => p.message).join(' '))

  const allowed = allowedRoles(banned)
  const groupSeq = { next: 1 }

  const wolfPool = allowed.filter((id) => ROLES[id].team === 'wolf')
  const neutralPool = allowed.filter((id) => ROLES[id].team === 'neutral')
  const villagePool = allowed.filter((id) => ROLES[id].team === 'village')

  const villageCount = playerCount - settings.wolfCount - settings.neutralCount
  const allowedRoyals = ROYAL_ROLES.filter((id) => allowed.includes(id))

  const slots = [
    ...drawSlots(wolfPool, settings.wolfCount, ['werewolf'], rng, groupSeq),
    ...drawSlots(neutralPool, settings.neutralCount, [], rng, groupSeq),
    ...drawSlots(villagePool, villageCount, [rng.pick(allowedRoyals)], rng, groupSeq),
  ]

  return { slots: rng.shuffle(slots), rolePool: allowed }
}

const basePlayer = (seat: LobbySeat, index: number): Player => ({
  id: seat.id,
  name: seat.name,
  seat: index,
  isHost: seat.isHost,
  spectator: false,
  connected: seat.connected,
  role: 'duke',
  team: 'village',
  alive: true,
  disguisedAs: null,
  roleRevealed: false,
  letters: 3,
  letterCap: 3,
  letterIncome: 1,
  charges: {},
  plagued: false,
  knightCharge: false,
  disabledInRound: null,
  loverId: null,
  stolenAbility: null,
  hunterState: 'ready',
  assassin: { targets: 1, blocked: false },
  witchDoctorAwakened: false,
  blackmail: null,
  spyTarget: null,
  spyTapFrom: null,
  queenDebtTo: null,
  deathRound: null,
  deathSource: null,
})

export function applyRole(p: Player, role: RoleId, playerCount: number): void {
  p.role = role
  p.team = ROLES[role].team
  p.knightCharge = role === 'knight'
  p.plagued = role === 'plagueVictim'
  p.charges = { ...INITIAL_CHARGES }
  if (role === 'princess' && playerCount <= 5) p.charges.princess = 2
  if (role === 'fraudster') {
    p.letters = 6
    p.letterCap = 6
    p.letterIncome = 2
  }
}

export interface CreateGameArgs {
  code: string
  seats: LobbySeat[]
  banned: RoleId[]
  settings: Settings
  seed: number
}

export function createGame(args: CreateGameArgs): GameState {
  const { code, seats, banned, settings, seed } = args
  const playing = settings.hostPlays ? seats : seats.filter((s) => !s.isHost)
  const rng = new Rng(seed, 0)
  const { slots, rolePool } = dealRoles(playing.length, banned, settings, rng)

  const players: Player[] = seats.map((s, i) => basePlayer(s, i))
  const byId = new Map(players.map((p) => [p.id, p]))

  playing.forEach((seat, i) => {
    const p = byId.get(seat.id)!
    applyRole(p, slots[i].role, playing.length)
  })

  // Spectating host holds no role.
  for (const p of players) {
    if (!playing.some((s) => s.id === p.id)) {
      p.spectator = true
      p.alive = false
      p.letters = 0
    }
  }

  // Pair the Lovers by their shared group tag.
  const groups = new Map<number, string[]>()
  playing.forEach((seat, i) => {
    const g = slots[i].group
    if (g == null) return
    const list = groups.get(g) ?? []
    list.push(seat.id)
    groups.set(g, list)
  })
  for (const ids of groups.values()) {
    if (ids.length !== 2) continue
    byId.get(ids[0])!.loverId = ids[1]
    byId.get(ids[1])!.loverId = ids[0]
  }

  return {
    code,
    phase: 'reveal',
    round: 1,
    players,
    bannedRoles: banned,
    rolePool,
    settings: { ...DEFAULT_SETTINGS, ...settings },
    publicLog: [],
    privateLog: Object.fromEntries(players.map((p) => [p.id, []])),
    chat: [],
    letters: [],
    votes: {},
    actions: {},
    scheduledDeaths: [],
    lockedIn: [],
    phaseEndsAt: null,
    seed,
    rngCursor: rng.position,
    winner: null,
    nextId: 1,
  }
}
