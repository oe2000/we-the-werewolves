import { ROLES } from '../../game/roles'
import type { RoleId } from '../../game/types'

/** One sigil per role, so a revealed card is recognisable at a glance. */
export const GLYPH: Record<RoleId, string> = {
  executioner: '⚔',
  lovers: '❦',
  seer: '✶',
  doctor: '✚',
  magician: '✸',
  duke: '♦',
  knight: '♞',
  princess: '❧',
  king: '♚',
  queen: '♛',
  prince: '♟',
  spy: '◉',
  hunter: '⌖',
  alchemist: '⚗',
  fiend: '☍',
  jester: '♧',
  plagueVictim: '✤',
  witchDoctor: '✜',
  fraudster: '✎',
  werewolf: '☾',
  accomplice: '◌',
  assassin: '†',
  witch: '✹',
  conjurer: '✺',
  blackmailer: '✇',
  maniac: '✖',
}

export interface CardProps {
  /** Omit for a face-down card. */
  role?: RoleId | null
  /** The seat's name, printed beneath the sigil. */
  name?: string
  /** A relationship marker: Pack, Your lover, Royalty. */
  tag?: string | null
}

export function Card({ role, name, tag }: CardProps) {
  const def = role ? ROLES[role] : null
  return (
    <div className={`card${def ? '' : ' back'}`}>
      {name ? <div className="card-seat">{name}</div> : null}
      <div className="card-glyph" aria-hidden>
        {def ? GLYPH[def.id] : '✧'}
      </div>
      {tag ? <div className="card-tag">{tag}</div> : null}
      <div className="card-title">{def ? def.name : 'Unknown'}</div>
    </div>
  )
}
