import { applyCommand, beginGame, forceAdvance, setConnected, tick, } from '../game/engine';
import { createGame, suggestedCounts, validateSetup } from '../game/setup';
import { DEFAULT_SETTINGS, MAX_PLAYERS } from '../game/types';
import { redactForPlayer } from '../game/view';
import { newSeed } from '../game/rng';
/**
 * The authoritative game server, living in the host's browser.
 *
 * Every client only ever receives `redactForPlayer`, so a player's role,
 * letters and pending actions never leave this object.
 */
export class GameHost {
    code;
    hostId = 'p-host';
    transport;
    seats = [];
    state = null;
    banned = new Set();
    settings = { ...DEFAULT_SETTINGS };
    countsTouched = false;
    subs = new Set();
    timer;
    seatSeq = 0;
    _version = 0;
    /**
     * Bumped on every push. Subscribers read this rather than a fresh object,
     * so a listener that attaches late still notices it missed something.
     */
    get version() {
        return this._version;
    }
    constructor(opts) {
        this.transport = opts.transport;
        this.code = opts.transport.code;
        const hostName = opts.hostName.trim().slice(0, 16);
        if (!hostName)
            throw new Error('The host needs a name before opening a table.');
        this.seats.push({
            id: this.hostId,
            name: hostName,
            secret: opts.hostSecret,
            isHost: true,
            connId: null,
            connected: true,
        });
        this.syncSuggestedCounts();
        this.transport.onMessage((connId, msg) => this.handle(connId, msg));
        this.transport.onLeave((connId) => this.handleLeave(connId));
        this.timer = setInterval(() => {
            if (this.state && tick(this.state))
                this.pushAll();
        }, opts.tickMs ?? 500);
    }
    // ── local host UI ────────────────────────────────────────────────
    subscribe(cb) {
        this.subs.add(cb);
        return () => {
            this.subs.delete(cb);
        };
    }
    snapshot() {
        if (!this.state)
            return { kind: 'lobby', lobby: this.lobbyView(this.hostId) };
        return { kind: 'game', view: redactForPlayer(this.state, this.hostId) };
    }
    /** A command from the host's own seat. */
    command(cmd) {
        if (!this.state)
            return { ok: false, error: 'The game has not begun.' };
        const res = applyCommand(this.state, this.hostId, cmd);
        this.afterMutation();
        return res.ok ? { ok: true } : { ok: false, error: res.error };
    }
    lobbyAction(action) {
        return this.runLobbyAction(this.hostId, action);
    }
    dispose() {
        clearInterval(this.timer);
        this.transport.close();
        this.subs.clear();
    }
    // ── wire handling ────────────────────────────────────────────────
    handle(connId, msg) {
        const m = msg;
        if (!m || typeof m.t !== 'string')
            return;
        if (m.t === 'ping') {
            this.transport.send(connId, { t: 'pong' });
            return;
        }
        if (m.t === 'join') {
            this.handleJoin(connId, m);
            return;
        }
        const seat = this.seats.find((s) => s.connId === connId);
        if (!seat) {
            this.transport.send(connId, { t: 'rejected', reason: 'Join the table first.' });
            return;
        }
        if (m.t === 'cmd') {
            if (!this.state) {
                this.transport.send(connId, { t: 'error', message: 'The game has not begun.' });
                return;
            }
            const res = applyCommand(this.state, seat.id, m.cmd);
            if (!res.ok)
                this.transport.send(connId, { t: 'error', message: res.error });
            this.afterMutation();
            return;
        }
        if (m.t === 'lobby') {
            const res = this.runLobbyAction(seat.id, m.action);
            if (!res.ok)
                this.transport.send(connId, { t: 'error', message: res.error ?? 'Refused.' });
            return;
        }
    }
    handleJoin(connId, msg) {
        const existing = this.seats.find((s) => s.secret === msg.secret);
        if (existing) {
            // Reclaiming a seat after a refresh or a dropped connection.
            existing.connId = connId;
            existing.connected = true;
            if (this.state)
                setConnected(this.state, existing.id, true);
            this.transport.send(connId, { t: 'welcome', playerId: existing.id, code: this.code });
            this.pushAll();
            return;
        }
        if (this.state) {
            this.transport.send(connId, { t: 'rejected', reason: 'That game is already under way.' });
            return;
        }
        if (this.seats.length >= MAX_PLAYERS) {
            this.transport.send(connId, { t: 'rejected', reason: 'The table is full.' });
            return;
        }
        const name = msg.name.trim().slice(0, 16);
        if (!name) {
            this.transport.send(connId, { t: 'rejected', reason: 'Give a name to take a seat.' });
            return;
        }
        const seat = {
            id: `p${++this.seatSeq}`,
            name: this.uniqueName(name),
            secret: msg.secret,
            isHost: false,
            connId,
            connected: true,
        };
        this.seats.push(seat);
        this.syncSuggestedCounts();
        this.transport.send(connId, { t: 'welcome', playerId: seat.id, code: this.code });
        this.pushAll();
    }
    handleLeave(connId) {
        const seat = this.seats.find((s) => s.connId === connId);
        if (!seat)
            return;
        seat.connId = null;
        seat.connected = false;
        if (this.state) {
            setConnected(this.state, seat.id, false);
        }
        else {
            // Nobody is invested yet, so free the chair.
            this.seats = this.seats.filter((s) => s.id !== seat.id);
            this.syncSuggestedCounts();
        }
        this.pushAll();
    }
    // ── lobby ────────────────────────────────────────────────────────
    // Disambiguates a collision with a suffix. It never invents a name: a seat is
    // only ever called what its player typed, so a blank is refused in handleJoin
    // rather than papered over with a placeholder.
    uniqueName(base) {
        if (!this.seats.some((s) => s.name.toLowerCase() === base.toLowerCase()))
            return base;
        for (let i = 2; i < 40; i++) {
            const candidate = `${base} ${i}`;
            if (!this.seats.some((s) => s.name.toLowerCase() === candidate.toLowerCase()))
                return candidate;
        }
        return `${base} ${Date.now() % 1000}`;
    }
    get playingCount() {
        return this.settings.hostPlays ? this.seats.length : this.seats.length - 1;
    }
    syncSuggestedCounts() {
        if (this.countsTouched)
            return;
        const { wolfCount, neutralCount } = suggestedCounts(Math.max(1, this.playingCount));
        this.settings.wolfCount = wolfCount;
        this.settings.neutralCount = neutralCount;
    }
    lobbyView(forSeat) {
        const banned = [...this.banned];
        return {
            code: this.code,
            you: forSeat,
            isHost: forSeat === this.hostId,
            seats: this.seats.map((s) => ({
                id: s.id,
                name: s.name,
                isHost: s.isHost,
                connected: s.connected,
            })),
            banned,
            settings: { ...this.settings },
            problems: validateSetup(this.playingCount, banned, this.settings),
            suggested: suggestedCounts(Math.max(1, this.playingCount)),
            playingCount: this.playingCount,
        };
    }
    runLobbyAction(seatId, action) {
        if (seatId !== this.hostId)
            return { ok: false, error: 'Only the host decides that.' };
        switch (action.a) {
            case 'setBan':
                if (this.state)
                    return { ok: false, error: 'Too late to change the deck.' };
                if (action.banned)
                    this.banned.add(action.role);
                else
                    this.banned.delete(action.role);
                break;
            case 'setBans':
                if (this.state)
                    return { ok: false, error: 'Too late to change the deck.' };
                this.banned = new Set(action.roles);
                break;
            case 'setSettings': {
                const patch = action.patch;
                if (this.state) {
                    // Mid-game the host may still retune the clocks.
                    const clocks = {
                        ...this.state.settings,
                        daySeconds: patch.daySeconds ?? this.state.settings.daySeconds,
                        afternoonSeconds: patch.afternoonSeconds ?? this.state.settings.afternoonSeconds,
                        nightSeconds: patch.nightSeconds ?? this.state.settings.nightSeconds,
                    };
                    this.state.settings = clocks;
                    break;
                }
                if (patch.wolfCount != null || patch.neutralCount != null)
                    this.countsTouched = true;
                this.settings = { ...this.settings, ...patch };
                if (patch.hostPlays != null)
                    this.syncSuggestedCounts();
                break;
            }
            case 'kick': {
                if (this.state)
                    return { ok: false, error: 'Too late to remove anyone.' };
                if (action.playerId === this.hostId)
                    return { ok: false, error: 'You cannot remove yourself.' };
                const seat = this.seats.find((s) => s.id === action.playerId);
                if (seat?.connId)
                    this.transport.send(seat.connId, { t: 'rejected', reason: 'The host removed you.' });
                this.seats = this.seats.filter((s) => s.id !== action.playerId);
                this.syncSuggestedCounts();
                break;
            }
            case 'start': {
                if (this.state)
                    return { ok: false, error: 'Already under way.' };
                const problems = validateSetup(this.playingCount, [...this.banned], this.settings);
                if (problems.length)
                    return { ok: false, error: problems[0].message };
                const seats = this.seats.map((s) => ({
                    id: s.id,
                    name: s.name,
                    isHost: s.isHost,
                    connected: s.connected,
                }));
                this.state = createGame({
                    code: this.code,
                    seats,
                    banned: [...this.banned],
                    settings: { ...this.settings },
                    seed: newSeed(),
                });
                beginGame(this.state);
                break;
            }
            case 'forceAdvance':
                if (!this.state)
                    return { ok: false, error: 'Nothing to advance.' };
                forceAdvance(this.state);
                break;
            case 'restart':
                this.state = null;
                this.countsTouched = false;
                this.syncSuggestedCounts();
                break;
        }
        this.pushAll();
        return { ok: true };
    }
    // ── pushing views ────────────────────────────────────────────────
    afterMutation() {
        if (this.state)
            tick(this.state);
        this.pushAll();
    }
    pushAll() {
        this._version += 1;
        for (const seat of this.seats) {
            if (!seat.connId)
                continue;
            const msg = this.state
                ? { t: 'view', view: redactForPlayer(this.state, seat.id) }
                : { t: 'lobby', lobby: this.lobbyView(seat.id) };
            this.transport.send(seat.connId, msg);
        }
        for (const cb of this.subs)
            cb();
    }
}
