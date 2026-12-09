import { ROLES, TEAM_LABEL } from '../../game/roles'
import type { PlayerView } from '../../game/view'
import { Card } from './Card'

/** Your own card, kept in view the way a significator sits at the head of a spread. */
export function Significator({ view }: { view: PlayerView }) {
  const you = view.you
  if (!you) {
    return (
      <section className="significator">
        <Card />
        <div className="lore">
          <h2>Moderator</h2>
          <div className="team">Every card is face up to you</div>
          <p>You hold no role. Keep the game moving and settle what needs settling.</p>
        </div>
      </section>
    )
  }

  const me = view.players.find((p) => p.id === you.id)
  const notes = statusNotes(view)

  return (
    <section className="significator">
      <Card role={you.role} />
      <div className="lore">
        <h2>{you.roleLabel}</h2>
        <div className={`team ${you.team}`}>
          {TEAM_LABEL[you.team]}
          {me?.alive ? '' : ' — dead'}
        </div>
        <p>{you.summary}</p>

        {you.stolenAbility ? (
          <p className="small" style={{ color: 'var(--gild)' }}>
            You wield the power of {ROLES[you.stolenAbility].name}.
          </p>
        ) : null}

        <div className="seals" title={`${you.letters} of ${you.letterCap} letters left`}>
          {Array.from({ length: you.letterCap }, (_, i) => (
            <span key={i} className={`seal${i < you.letters ? '' : ' spent'}`} />
          ))}
          <span className="muted small" style={{ marginLeft: '0.45rem' }}>
            {you.letters} letter{you.letters === 1 ? '' : 's'}
          </span>
        </div>

        {notes.length > 0 ? (
          <div className="stack small" style={{ gap: '0.15rem', marginTop: '0.6rem' }}>
            {notes.map((n) => (
              <div key={n.text} style={{ color: n.color }}>
                {n.text}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

interface Note {
  text: string
  color: string
}

function statusNotes(view: PlayerView): Note[] {
  const you = view.you
  if (!you) return []
  const name = (id: string): string => view.players.find((p) => p.id === id)?.name ?? 'someone'
  const out: Note[] = []

  if (you.loverId) out.push({ text: `${name(you.loverId)} is your lover. Letters between you are free.`, color: 'var(--gild)' })
  if (you.blackmailed) out.push({ text: 'You are being blackmailed.', color: 'var(--blood-bright)' })
  if (you.queenDebtTo) out.push({ text: `You owe ${name(you.queenDebtTo)} a reply.`, color: 'var(--gild)' })
  if (you.plagued) out.push({ text: 'You carry the plague.', color: 'var(--moon)' })
  if (you.knightCharge) out.push({ text: 'You still have one return from death.', color: 'var(--vellum-dim)' })
  if (you.spyTarget) out.push({ text: `You are reading ${name(you.spyTarget)}'s post.`, color: 'var(--moon)' })
  if (you.hunterState === 'spent') out.push({ text: 'Your bow is spent.', color: 'var(--ash)' })
  if (you.hunterState === 'awaitingWolfDeath')
    out.push({ text: 'You must wait until a Werewolf dies.', color: 'var(--ash)' })
  if (you.assassin.blocked) out.push({ text: 'You must rest tonight.', color: 'var(--ash)' })
  if (you.assassin.targets === 2) out.push({ text: 'You may take two tonight.', color: 'var(--blood-bright)' })
  if (you.spyAnnouncementsLeft > 0)
    out.push({ text: 'You have one unsigned announcement left.', color: 'var(--moon)' })

  return out
}
