import { ROLES, rolesOfTeam } from '../../game/roles'
import { MAX_PLAYERS, MIN_PLAYERS, type RoleId, type Team } from '../../game/types'
import type { LobbyView } from '../../net/protocol'
import { Rail } from '../components/Rail'
import { useSession } from '../session'

const TEAM_TITLE: Record<Team, string> = {
  village: 'Villagers',
  neutral: 'Neutral',
  wolf: 'Werewolves',
}

export function Lobby({ lobby }: { lobby: LobbyView }) {
  const session = useSession()
  const host = lobby.isHost
  const banned = new Set(lobby.banned)
  const { settings, playingCount } = lobby
  const villagerSeats = playingCount - settings.wolfCount - settings.neutralCount

  const set = (patch: Partial<typeof settings>): void =>
    session.lobby({ a: 'setSettings', patch })

  return (
    <>
      <Rail phase="lobby" round={0} code={lobby.code} />
      <div className="table-main" style={{ maxWidth: '72rem', margin: '0 auto', width: '100%' }}>
        <section className="panel">
          <h3>At the table</h3>
          <div className="row" style={{ gap: '0.9rem' }}>
            {lobby.seats.map((s) => (
              <span key={s.id} className="row" style={{ gap: '0.35rem' }}>
                <span style={{ color: s.connected ? 'var(--vellum)' : 'var(--ash)' }}>
                  {s.name}
                </span>
                {s.isHost ? <span className="muted small">host</span> : null}
                {host && !s.isHost ? (
                  <button
                    type="button"
                    className="quiet small"
                    onClick={() => session.lobby({ a: 'kick', playerId: s.id })}
                    title={`Remove ${s.name}`}
                  >
                    ×
                  </button>
                ) : null}
              </span>
            ))}
          </div>
          <p className="muted small" style={{ marginTop: '0.8rem', marginBottom: 0 }}>
            {playingCount} playing, {MIN_PLAYERS}–{MAX_PLAYERS} allowed.{' '}
            Read out the code{' '}
            <strong style={{ color: 'var(--gild)', letterSpacing: '0.2em' }}>{lobby.code}</strong>{' '}
            to let people in.
            {session.safety ? (
              <>
                {' '}
                Everyone should see{' '}
                <strong style={{ color: 'var(--moon)', letterSpacing: '0.2em' }}>
                  {session.safety}
                </strong>
                ; if someone sees different characters, they joined a different table.
              </>
            ) : null}
          </p>
        </section>

        {host ? (
          <section className="panel">
            <h3>The shape of the game</h3>
            <div className="dials">
              <div className="dial">
                <label htmlFor="wolves">
                  Werewolf team: <span className="value">{settings.wolfCount}</span>
                </label>
                <input
                  id="wolves"
                  type="range"
                  min={1}
                  max={Math.max(1, playingCount - 1)}
                  value={settings.wolfCount}
                  onChange={(e) => set({ wolfCount: Number(e.target.value) })}
                />
              </div>
              <div className="dial">
                <label htmlFor="neutrals">
                  Neutral: <span className="value">{settings.neutralCount}</span>
                </label>
                <input
                  id="neutrals"
                  type="range"
                  min={0}
                  max={Math.max(0, playingCount - settings.wolfCount - 1)}
                  value={settings.neutralCount}
                  onChange={(e) => set({ neutralCount: Number(e.target.value) })}
                />
              </div>
              <div className="dial">
                <label>
                  Villagers: <span className="value">{Math.max(0, villagerSeats)}</span>
                </label>
                <p className="muted small" style={{ margin: 0 }}>
                  Always at least one, to hold a Royal.
                </p>
              </div>
            </div>

            <div className="dials" style={{ marginTop: '1.2rem' }}>
              <div className="dial">
                <label htmlFor="day">
                  Daytime: <span className="value">{settings.daySeconds}s</span>
                </label>
                <input
                  id="day"
                  type="range"
                  min={30}
                  max={600}
                  step={15}
                  value={settings.daySeconds}
                  onChange={(e) => set({ daySeconds: Number(e.target.value) })}
                />
              </div>
              <div className="dial">
                <label htmlFor="noon">
                  Afternoon: <span className="value">{settings.afternoonSeconds}s</span>
                </label>
                <input
                  id="noon"
                  type="range"
                  min={20}
                  max={300}
                  step={10}
                  value={settings.afternoonSeconds}
                  onChange={(e) => set({ afternoonSeconds: Number(e.target.value) })}
                />
              </div>
              <div className="dial">
                <label htmlFor="night">
                  Nighttime: <span className="value">{settings.nightSeconds}s</span>
                </label>
                <input
                  id="night"
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={settings.nightSeconds}
                  onChange={(e) => set({ nightSeconds: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="stack" style={{ marginTop: '1.2rem', gap: '0.5rem' }}>
              <label className="row" style={{ marginBottom: 0 }}>
                <input
                  type="checkbox"
                  checked={settings.hostPlays}
                  onChange={(e) => set({ hostPlays: e.target.checked })}
                />
                I am playing too
                <span className="muted small">
                  {settings.hostPlays ? '' : '— you will moderate and see every card'}
                </span>
              </label>
              <label className="row" style={{ marginBottom: 0 }}>
                <input
                  type="checkbox"
                  checked={settings.revealRoleOnDeath}
                  onChange={(e) => set({ revealRoleOnDeath: e.target.checked })}
                />
                Reveal a player’s role when they die
              </label>
            </div>
          </section>
        ) : null}

        <section className="panel">
          <h3>{host ? 'The deck' : 'Roles in the deck'}</h3>
          {host ? (
            <p className="muted small">
              Uncheck a role to keep it out of this game. There are more roles than seats, so most
              of them will sit out anyway.
            </p>
          ) : null}
          {(['village', 'neutral', 'wolf'] as Team[]).map((team) => {
            const ids = rolesOfTeam(team)
            const inDeck = ids.filter((id) => !banned.has(id)).length
            return (
              <div key={team} className="deck-group">
                <h3>
                  {TEAM_TITLE[team]} — {inDeck} of {ids.length} in the deck
                </h3>
                <div className="deck">
                  {ids.map((id) => (
                    <RolePick key={id} id={id} banned={banned.has(id)} host={host} />
                  ))}
                </div>
              </div>
            )
          })}
        </section>

        {host ? (
          <section className="panel">
            {lobby.problems.length > 0 ? (
              <div className="stack" style={{ gap: '0.2rem', marginBottom: '0.9rem' }}>
                {lobby.problems.map((p) => (
                  <p key={p.message} className="err" style={{ margin: 0 }}>
                    {p.message}
                  </p>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              className="primary"
              disabled={lobby.problems.length > 0}
              onClick={() => session.lobby({ a: 'start' })}
            >
              Deal the cards
            </button>
          </section>
        ) : (
          <p className="muted">Waiting for the host to deal.</p>
        )}
      </div>
    </>
  )
}

function RolePick({ id, banned, host }: { id: RoleId; banned: boolean; host: boolean }) {
  const session = useSession()
  const def = ROLES[id]
  const locked = id === 'werewolf'

  return (
    <label className={`pick${banned ? ' banned' : ''}`} title={def.summary}>
      <input
        type="checkbox"
        checked={!banned}
        disabled={!host || locked}
        onChange={(e) => session.lobby({ a: 'setBan', role: id, banned: !e.target.checked })}
      />
      <span>
        {def.name}
        {locked ? <span className="muted small"> — always in</span> : null}
      </span>
    </label>
  )
}
