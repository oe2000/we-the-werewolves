import type { Command } from '../game/engine'
import type { SetupProblem } from '../game/setup'
import type { RoleId, Settings } from '../game/types'
import type { PlayerView } from '../game/view'

export interface LobbySeatView {
  id: string
  name: string
  isHost: boolean
  connected: boolean
}

export interface LobbyView {
  code: string
  you: string
  isHost: boolean
  seats: LobbySeatView[]
  banned: RoleId[]
  settings: Settings
  problems: SetupProblem[]
  /** Counts the host's sliders snap back to when the table size changes. */
  suggested: { wolfCount: number; neutralCount: number }
  /** How many seats will actually be dealt a role. */
  playingCount: number
}

export type LobbyAction =
  | { a: 'setBan'; role: RoleId; banned: boolean }
  | { a: 'setBans'; roles: RoleId[] }
  | { a: 'setSettings'; patch: Partial<Settings> }
  | { a: 'start' }
  | { a: 'forceAdvance' }
  | { a: 'kick'; playerId: string }
  | { a: 'restart' }

export type ClientMsg =
  | { t: 'join'; name: string; secret: string }
  | { t: 'cmd'; cmd: Command }
  | { t: 'lobby'; action: LobbyAction }
  | { t: 'ping' }

export type HostMsg =
  | { t: 'welcome'; playerId: string; code: string }
  | { t: 'lobby'; lobby: LobbyView }
  | { t: 'view'; view: PlayerView }
  | { t: 'error'; message: string }
  | { t: 'rejected'; reason: string }
  | { t: 'pong' }

/** What the host's own UI renders from — the same redacted view a client gets. */
export type HostSnapshot =
  | { kind: 'lobby'; lobby: LobbyView }
  | { kind: 'game'; view: PlayerView }
