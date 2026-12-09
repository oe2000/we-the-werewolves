import { useState } from 'react'
import { isValidCode, normalizeCode, rememberName, rememberedName } from '../../net/code'
import type { Lobbying } from '../session'

export function Home({ lobbying }: { lobbying: Lobbying }) {
  const [name, setName] = useState(rememberedName())
  const [code, setCode] = useState('')
  const { connection } = lobbying

  const open = (): void => {
    rememberName(name)
    void lobbying.openTable(name)
  }
  const join = (): void => {
    rememberName(name)
    void lobbying.joinTable(code, name)
  }

  if (connection.k === 'busy') {
    return (
      <div className="centered">
        <h1 className="title">
          We the
          <em>Werewolves</em>
        </h1>
        <p className="tagline">{connection.what}…</p>
      </div>
    )
  }

  return (
    <div className="centered">
      <h1 className="title">
        We the
        <em>Werewolves</em>
      </h1>
      <p className="tagline">
        Twenty-six roles, three phases to a round, three letters to spend. One player opens the
        table and reads out the code.
      </p>

      {connection.k === 'failed' ? (
        <div className="panel" style={{ maxWidth: '28rem' }}>
          <p className="err" style={{ margin: 0 }}>
            {connection.message}
          </p>
          <div className="row" style={{ marginTop: '0.8rem' }}>
            <button type="button" onClick={lobbying.reset}>
              Back
            </button>
          </div>
        </div>
      ) : null}

      <div className="gate">
        <div>
          <label htmlFor="name">Your name at the table</label>
          <input
            id="name"
            value={name}
            maxLength={16}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mara"
            autoComplete="off"
          />
        </div>

        <button type="button" className="primary" disabled={!name.trim()} onClick={open}>
          Open a table
        </button>

        <div className="or">or join one</div>

        <div>
          <label htmlFor="code">Lobby code</label>
          <input
            id="code"
            className="code-input"
            value={code}
            onChange={(e) => setCode(normalizeCode(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && isValidCode(code) && name.trim()) join()
            }}
            placeholder="K7NMZ"
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <button type="button" disabled={!isValidCode(code) || !name.trim()} onClick={join}>
          Join
        </button>
      </div>

      <p className="muted small" style={{ maxWidth: '38ch', textAlign: 'center' }}>
        The host’s browser runs the game. If they close the tab, the table closes with it.
      </p>
    </div>
  )
}
