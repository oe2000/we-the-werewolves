import { useState } from 'react'
import { ROLES } from '../../game/roles'
import type { PlayerView } from '../../game/view'
import { useSession } from '../session'

/** Letters in, letters out, and the one page you are writing. */
export function Desk({ view }: { view: PlayerView }) {
  const session = useSession()
  const you = view.you
  const [to, setTo] = useState('')
  const [forgeAs, setForgeAs] = useState('')
  const [revealRole, setRevealRole] = useState(false)
  const [text, setText] = useState('')

  const me = view.players.find((p) => p.id === you?.id)
  const canWrite =
    !!you && !!me?.alive && (view.phase === 'day' || view.phase === 'afternoon')
  const free = !!you?.loverId && to === you.loverId
  const others = view.players.filter((p) => !p.spectator && p.alive && p.id !== you?.id)
  const debtName = you?.queenDebtTo
    ? (view.players.find((p) => p.id === you.queenDebtTo)?.name ?? 'the Queen')
    : null

  const send = (): void => {
    if (!text.trim() || !to) return
    session.send({
      t: 'letter',
      req: {
        to,
        text,
        forgeAs: forgeAs || null,
        revealRole,
      },
    })
    setText('')
    setRevealRole(false)
  }

  const nameOf = (id: string): string => view.players.find((p) => p.id === id)?.name ?? 'someone'

  return (
    <div className="desk">
      <div className="mail">
        {you ? (
          <div className="seals" title={`${you.letters} of ${you.letterCap} letters left`}>
            {Array.from({ length: you.letterCap }, (_, i) => (
              <span key={i} className={`seal${i < you.letters ? '' : ' spent'}`} />
            ))}
            <span className="muted small" style={{ marginLeft: '0.5rem' }}>
              {you.letters} left, {you.letterIncome} a round
            </span>
          </div>
        ) : null}

        {debtName ? (
          <p className="small" style={{ color: 'var(--gild)', marginTop: '0.7rem' }}>
            You owe {debtName} a reply. Write to her before anyone else.
          </p>
        ) : null}

        {you?.blackmailed ? (
          <p className="small err" style={{ marginTop: '0.7rem' }}>
            You are being blackmailed. Send a letter revealing your role to the right person
            before tonight, or you die. Nobody told you who.
          </p>
        ) : null}

        <div style={{ marginTop: '1rem' }}>
          {view.letters.length === 0 ? (
            <p className="muted small">No letters yet.</p>
          ) : (
            [...view.letters].reverse().map((l) => (
              <article key={l.id} className={`letter ${l.channel}`}>
                <div className="head">
                  {l.channel === 'out'
                    ? `To ${l.toName}`
                    : l.channel === 'in'
                      ? `From ${l.fromName}`
                      : `${l.fromName} → ${l.toName}`}
                  {' · round '}
                  {l.round}
                  {l.channel === 'tapped' ? ' · intercepted' : ''}
                </div>
                <div>{l.text}</div>
                {l.revealsRole ? (
                  <div className="claim">Signed as {ROLES[l.revealsRole].name}.</div>
                ) : null}
              </article>
            ))
          )}
        </div>
      </div>

      {you ? (
        <div className="write">
          <div className="row">
            <select
              value={to}
              onChange={(e) => setTo(e.target.value)}
              aria-label="Recipient"
              style={{ flex: 1 }}
            >
              <option value="">Choose a recipient</option>
              {others.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.id === you.loverId ? ' (free)' : ''}
                </option>
              ))}
            </select>
          </div>

          {you.canForgeLetters ? (
            <select
              value={forgeAs}
              onChange={(e) => setForgeAs(e.target.value)}
              aria-label="Sign with another name"
            >
              <option value="">Sign your own name</option>
              {view.players
                .filter((p) => !p.spectator && p.id !== you.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    Sign as {p.name}
                  </option>
                ))}
            </select>
          ) : null}

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={canWrite ? 'Write your letter' : 'Letters travel by day, not in the dark.'}
            disabled={!canWrite}
            maxLength={500}
          />

          {you.blackmailed ? (
            <label className="row small" style={{ marginBottom: 0 }}>
              <input
                type="checkbox"
                checked={revealRole}
                onChange={(e) => setRevealRole(e.target.checked)}
              />
              Reveal my role in this letter
            </label>
          ) : null}

          <div className="row">
            <button
              type="button"
              className="primary"
              onClick={send}
              disabled={!canWrite || !to || !text.trim() || (!free && you.letters < 1)}
            >
              Send{free ? '' : ' (1 letter)'}
            </button>
            {to ? <span className="muted small">to {nameOf(to)}</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
