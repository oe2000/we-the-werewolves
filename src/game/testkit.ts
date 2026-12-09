/**
 * Helpers for the engine tests: build a table with exactly the roles a
 * scenario needs, then push it through a night.
 */
import { advance } from './engine'
import { mustFind } from './helpers'
import { mechanicalAbility } from './resolve/order'
import { applyRole, createGame, type LobbySeat } from './setup'
import { DEFAULT_SETTINGS, type GameState, type ManiacGuess, type RoleId, type Settings } from './types'

export interface TableOptions {
  seed?: number
  settings?: Partial<Settings>
}

/** A table whose seats hold exactly `roles`, in order, named A, B, C… */
export function table(roles: RoleId[], opts: TableOptions = {}): GameState {
  const seats: LobbySeat[] = roles.map((_, i) => ({
    id: `p${i}`,
    name: String.fromCharCode(65 + i),
    isHost: i === 0,
    connected: true,
  }))

  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    wolfCount: 1,
    neutralCount: 0,
    ...opts.settings,
  }

  const s = createGame({
    code: 'TEST',
    seats,
    banned: [],
    settings,
    seed: opts.seed ?? 1,
  })

  // Overwrite the dealt roles with the scenario's exact line-up.
  roles.forEach((role, i) => {
    const p = s.players[i]
    p.loverId = null
    applyRole(p, role, roles.length)
  })

  // Pair any Lovers in seat order.
  const lovers = s.players.filter((p) => p.role === 'lovers')
  for (let i = 0; i + 1 < lovers.length; i += 2) {
    lovers[i].loverId = lovers[i + 1].id
    lovers[i + 1].loverId = lovers[i].id
  }

  return s
}

export interface ActionSpec {
  targets?: string[]
  guess?: RoleId
  chain?: ManiacGuess[]
}

/** Queue the given afternoon actions and resolve the night. */
export function runNight(s: GameState, actions: Record<string, ActionSpec>): GameState {
  s.phase = 'afternoon'
  s.actions = {}
  for (const [id, spec] of Object.entries(actions)) {
    const p = mustFind(s, id)
    s.actions[id] = {
      playerId: id,
      targets: spec.targets ?? [],
      guess: spec.guess,
      chain: spec.chain,
      ability: mechanicalAbility(p),
    }
  }
  advance(s) // afternoon -> night, resolving everything
  return s
}

/** Night -> next day, which lands any delayed deaths. */
export function nextDay(s: GameState): GameState {
  advance(s)
  return s
}

export const alive = (s: GameState, id: string): boolean => mustFind(s, id).alive
export const roleOf = (s: GameState, id: string): RoleId => mustFind(s, id).role
export const whispers = (s: GameState, id: string): string =>
  (s.privateLog[id] ?? []).map((e) => e.text).join('\n')
export const publicText = (s: GameState): string => s.publicLog.map((e) => e.text).join('\n')

/**
 * Some abilities roll dice. Scan seeds until the scenario produces the
 * outcome a test wants, so the assertion stays exact instead of flaky.
 */
export function findSeed(
  build: (seed: number) => GameState,
  wanted: (s: GameState) => boolean,
  limit = 400,
): GameState {
  for (let seed = 1; seed <= limit; seed++) {
    const s = build(seed)
    if (wanted(s)) return s
  }
  throw new Error('No seed produced the wanted outcome')
}
