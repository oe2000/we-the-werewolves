export type Team = 'village' | 'wolf' | 'neutral'

export type Phase = 'lobby' | 'reveal' | 'day' | 'afternoon' | 'night' | 'over'

export type RoleId =
  // Villagers
  | 'executioner'
  | 'lovers'
  | 'seer'
  | 'doctor'
  | 'magician'
  | 'duke'
  | 'knight'
  | 'princess'
  | 'king'
  | 'queen'
  | 'prince'
  | 'spy'
  | 'hunter'
  | 'alchemist'
  // Neutral
  | 'fiend'
  | 'jester'
  | 'plagueVictim'
  | 'witchDoctor'
  | 'fraudster'
  // Werewolves
  | 'werewolf'
  | 'accomplice'
  | 'assassin'
  | 'witch'
  | 'conjurer'
  | 'blackmailer'
  | 'maniac'

/** What knowledge a role grants at game start. */
export type Knowledge = 'wolfTeam' | 'royalty' | 'lover' | 'fiends'

export interface RoleDef {
  id: RoleId
  name: string
  team: Team
  isRoyal: boolean
  /** Only the Lovers, the Fiend and the Werewolf may appear more than once. */
  allowDuplicates: boolean
  /** The Lovers are dealt as a fixed-size group. */
  groupOf?: number
  night?: {
    /** Number of targets; a function for roles that scale with the board. */
    targets: number | ((ctx: TargetCountContext) => number)
    selfTarget: boolean
    /** Total uses for the whole game; omit for unlimited. */
    uses?: number
    /** Blackmailer: only odd-numbered rounds. */
    everyOtherRound?: boolean
    /** Magician, Maniac: the action carries a role guess. */
    guessesRole?: boolean
    /** Maniac: an interactive chain resolved during the Afternoon. */
    chained?: boolean
    /** Label shown on the Afternoon screen. */
    verb: string
  }
  day?: { uses: number; verb: string }
  knows?: Knowledge[]
  /** Card text shown to the player who holds the role. */
  summary: string
}

export interface TargetCountContext {
  /** Living players whose true role is exactly `werewolf`. */
  livingWerewolfCount: number
  /** Living players total. */
  livingCount: number
}

export type HunterState = 'ready' | 'spent' | 'awaitingWolfDeath'

export interface AssassinState {
  /** How many players may be targeted next night. */
  targets: 1 | 2
  /** True when the previous victim was not a Royal: no kill this coming night. */
  blocked: boolean
}

export interface Blackmail {
  by: string
  /** Round in which the mark was placed. */
  placedRound: number
  /** If still unsatisfied when this round's night resolves, the mark dies. */
  diesInRound: number
  satisfied: boolean
}

export interface ScheduledDeath {
  victim: string
  killerId: string
  source: DeathSource
  /** Round whose Day phase announces this death. */
  round: number
}

export type DeathSource =
  | 'lynch'
  | 'werewolf'
  | 'assassin'
  | 'hunter'
  | 'executioner'
  | 'conjurer'
  | 'maniac'
  | 'blackmail'
  | 'witchDoctor'
  | 'king'
  | 'princess'
  | 'heartbreak'
  | 'plague'

export interface Player {
  id: string
  name: string
  seat: number
  isHost: boolean
  /** A non-playing host: sees everything, holds no role. */
  spectator: boolean
  connected: boolean

  role: RoleId
  team: Team
  alive: boolean

  /** Fraudster forgery: how other abilities read this player. */
  disguisedAs: RoleId | null
  /** Role is public knowledge (Executioner caught out, King's steal, Assassin exposed). */
  roleRevealed: boolean

  letters: number
  letterCap: number
  letterIncome: number

  /** Remaining uses, keyed by RoleId of the ability that owns them. */
  charges: Partial<Record<RoleId, number>>

  plagued: boolean
  knightCharge: boolean
  /** Abilities suppressed for this round number (set by the Witch). */
  disabledInRound: number | null

  loverId: string | null
  /** Ability absorbed by the King. */
  stolenAbility: RoleId | null
  hunterState: HunterState
  assassin: AssassinState
  /** Witch Doctor has seen their first delayed kill land and knows what they are. */
  witchDoctorAwakened: boolean
  blackmail: Blackmail | null
  /** Set by the Spy: whose correspondence this player reads. */
  spyTarget: string | null
  /** First round the current tap covers. */
  spyTapFrom: number | null
  /** Owed reply to the Queen; blocks other letters until paid. */
  queenDebtTo: string | null

  deathRound: number | null
  deathSource: DeathSource | null
}

export interface Settings {
  hostPlays: boolean
  wolfCount: number
  neutralCount: number
  daySeconds: number
  afternoonSeconds: number
  nightSeconds: number
  revealRoleOnDeath: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  hostPlays: true,
  wolfCount: 1,
  neutralCount: 0,
  daySeconds: 180,
  afternoonSeconds: 90,
  nightSeconds: 20,
  revealRoleOnDeath: true,
}

export interface LogEntry {
  id: string
  round: number
  phase: Phase
  text: string
  /** Visual emphasis in the log. */
  tone: 'neutral' | 'death' | 'reveal' | 'omen' | 'system'
}

export interface ChatMessage {
  id: string
  round: number
  authorId: string | null
  /** Display name at send time; null author = anonymous announcement. */
  authorName: string
  text: string
  anonymous: boolean
}

export interface Letter {
  id: string
  round: number
  /** The player who actually wrote it. */
  trueFrom: string
  /** The name the recipient sees: forged by the Fraudster, otherwise trueFrom. */
  apparentFrom: string
  to: string
  text: string
  /** Attached a verified role claim (Blackmailer escape hatch). */
  revealsRole: RoleId | null
  /** This letter discharged a Queen debt. */
  paysQueenDebt: boolean
}

export type Vote = string | 'skip'

export interface ManiacGuess {
  target: string
  guess: RoleId
  correct: boolean
}

export interface NightAction {
  playerId: string
  targets: string[]
  guess?: RoleId
  /** Maniac: the resolved chain, built interactively during the Afternoon. */
  chain?: ManiacGuess[]
  /** Which ability was used, so a King using a stolen power is unambiguous. */
  ability: RoleId
}

export interface WinResult {
  team: Team | 'plague' | 'none'
  label: string
  winnerIds: string[]
  reason: string
}

export interface GameState {
  code: string
  phase: Phase
  /** 1-based. Round 1 skips the Day vote. */
  round: number
  players: Player[]
  bannedRoles: RoleId[]
  /** Roles that could have been dealt this game — the Magician's guess pool. */
  rolePool: RoleId[]
  settings: Settings
  publicLog: LogEntry[]
  privateLog: Record<string, LogEntry[]>
  chat: ChatMessage[]
  letters: Letter[]
  votes: Record<string, Vote>
  actions: Record<string, NightAction>
  scheduledDeaths: ScheduledDeath[]
  /** Players who have locked in for the current phase. */
  lockedIn: string[]
  /** Epoch ms when the current phase auto-advances; null in lobby/over. */
  phaseEndsAt: number | null
  seed: number
  rngCursor: number
  winner: WinResult | null
  /** Spy announcement already made this Day, to keep the log honest. */
  nextId: number
}

export const MIN_PLAYERS = 5
export const MAX_PLAYERS = 16
