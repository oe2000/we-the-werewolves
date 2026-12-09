import { ROLES } from './roles';
import { apparentRole, findPlayer, living, log, mustFind, nameOf, nextId, nightTargetCount, playing, whisper, } from './helpers';
import { grantLetters, sendLetter } from './letters';
import { buildTally } from './view';
import { evaluateWin } from './win';
import { canAct, mechanicalAbility, resolveLynch, resolveNight, resolveScheduledDeaths, } from './resolve/order';
const ok = { ok: true };
const fail = (error) => ({ ok: false, error });
const REVEAL_SECONDS = 45;
function phaseSeconds(s, phase) {
    switch (phase) {
        case 'reveal':
            return REVEAL_SECONDS;
        case 'day':
            return s.settings.daySeconds;
        case 'afternoon':
            return s.settings.afternoonSeconds;
        case 'night':
            return s.settings.nightSeconds;
        default:
            return null;
    }
}
const PHASE_HEADER = {
    lobby: () => 'Gathering in the square.',
    reveal: () => 'The cards are dealt. Look at yours, and at no one else’s.',
    day: (r) => `Day ${r}. The village gathers.`,
    afternoon: (r) => `Afternoon ${r}. Quietly, everyone decides what to do with the dark.`,
    night: (r) => `Night ${r}. The candles go out.`,
    over: () => 'The game is over.',
};
export function enterPhase(s, phase) {
    s.phase = phase;
    s.lockedIn = [];
    const secs = phaseSeconds(s, phase);
    s.phaseEndsAt = secs == null ? null : Date.now() + secs * 1000;
    log(s, PHASE_HEADER[phase](s.round), 'system');
}
/**
 * Start the clock on a freshly dealt game. createGame leaves phaseEndsAt
 * empty because it knows nothing about timers, so without this the reveal
 * would sit there forever waiting on a player who never locked in.
 */
export function beginGame(s) {
    enterPhase(s, 'reveal');
}
function finish(s) {
    const w = evaluateWin(s);
    if (!w)
        return false;
    s.winner = w;
    s.phase = 'over';
    s.phaseEndsAt = null;
    s.lockedIn = [];
    log(s, `${w.label} win. ${w.reason}`, 'reveal');
    return true;
}
function roundUpkeep(s) {
    s.round += 1;
    s.votes = {};
    s.actions = {};
    s.lockedIn = [];
    grantLetters(s);
    for (const p of playing(s)) {
        if (p.blackmail && (p.blackmail.satisfied || p.blackmail.diesInRound < s.round)) {
            p.blackmail = null;
        }
        if (p.alive && p.blackmail && !p.blackmail.satisfied && p.blackmail.diesInRound === s.round) {
            whisper(s, p.id, 'A note was pushed under your door. Reveal your role in a letter to the right person before tonight, or you die. It does not say who.', 'death');
        }
    }
}
/** Plurality; a tie, or a winning Skip, spares everyone. */
function resolveDayVote(s) {
    const tally = buildTally(s);
    if (tally.length === 0) {
        log(s, 'Not one vote was cast. The village does nothing.', 'neutral');
        return;
    }
    const top = tally[0];
    const tied = tally.filter((r) => r.weight === top.weight);
    if (tied.length > 1) {
        log(s, 'The vote was tied. Nobody hangs today.', 'neutral');
        return;
    }
    if (top.target === 'skip') {
        log(s, 'The village chose to spare everyone today.', 'neutral');
        return;
    }
    log(s, `The village condemned ${nameOf(s, top.target)} with ${top.weight} votes.`, 'death');
    resolveLynch(s, top.target);
}
/** Move the game on by one phase. */
export function advance(s) {
    switch (s.phase) {
        case 'reveal':
            enterPhase(s, 'day');
            return;
        case 'day': {
            if (s.round > 1)
                resolveDayVote(s);
            else
                log(s, 'On the first day there is no vote. Only talk.', 'system');
            if (finish(s))
                return;
            enterPhase(s, 'afternoon');
            return;
        }
        case 'afternoon': {
            enterPhase(s, 'night');
            resolveNight(s);
            finish(s);
            return;
        }
        case 'night': {
            if (finish(s))
                return;
            roundUpkeep(s);
            resolveScheduledDeaths(s);
            if (finish(s))
                return;
            enterPhase(s, 'day');
            return;
        }
        default:
            return;
    }
}
/** Living, connected players who still owe the phase a lock-in. */
export function pendingPlayers(s) {
    if (s.phase === 'night' || s.phase === 'over' || s.phase === 'lobby')
        return [];
    return living(s).filter((p) => p.connected && !s.lockedIn.includes(p.id));
}
/** Advance if the clock ran out or everyone is ready. Returns true if it moved. */
export function tick(s, now = Date.now()) {
    if (s.phase === 'lobby' || s.phase === 'over')
        return false;
    const expired = s.phaseEndsAt != null && now >= s.phaseEndsAt;
    const everyoneReady = s.phase !== 'night' && pendingPlayers(s).length === 0 && living(s).length > 0;
    if (!expired && !everyoneReady)
        return false;
    advance(s);
    return true;
}
// ───────────────────────────────────────────────────────────────────
// Commands
// ───────────────────────────────────────────────────────────────────
function validateTargets(s, actor, ability, targets) {
    const def = ROLES[ability].night;
    if (!def)
        return fail('Your role has no power in the night.');
    const unique = [...new Set(targets)];
    if (unique.length !== targets.length)
        return fail('Name different people.');
    const pool = living(s).filter((p) => def.selfTarget || p.id !== actor.id);
    const wanted = Math.min(nightTargetCount(s, ability), pool.length);
    if (unique.length !== wanted)
        return fail(`You must name exactly ${wanted}.`);
    for (const id of unique) {
        const t = findPlayer(s, id);
        if (!t || t.spectator || !t.alive)
            return fail('That person cannot be named.');
        if (!def.selfTarget && t.id === actor.id)
            return fail('You cannot name yourself.');
    }
    return ok;
}
export function applyCommand(s, playerId, cmd) {
    const p = findPlayer(s, playerId);
    if (!p)
        return fail('You are not at this table.');
    switch (cmd.t) {
        case 'chat': {
            const text = cmd.text.trim().slice(0, 400);
            if (!text)
                return fail('Say something.');
            if (s.phase !== 'day')
                return fail('The square is only open by day.');
            if (!p.alive && !p.spectator)
                return fail('The dead do not speak.');
            s.chat.push({
                id: nextId(s),
                round: s.round,
                authorId: p.id,
                authorName: p.spectator ? 'The Moderator' : p.name,
                text,
                anonymous: false,
            });
            return ok;
        }
        case 'announce': {
            const text = cmd.text.trim().slice(0, 400);
            if (!text)
                return fail('Say something.');
            if (s.phase !== 'day')
                return fail('Only by day.');
            if (!p.alive || p.role !== 'spy')
                return fail('That is not yours to do.');
            if ((p.charges.spy ?? 0) <= 0)
                return fail('You have already spoken once.');
            p.charges.spy = 0;
            s.chat.push({
                id: nextId(s),
                round: s.round,
                authorId: null,
                authorName: 'A voice from the crowd',
                text,
                anonymous: true,
            });
            log(s, 'An unsigned note was read aloud in the square.', 'omen');
            return ok;
        }
        case 'vote': {
            if (s.phase !== 'day')
                return fail('Voting happens by day.');
            if (s.round <= 1)
                return fail('There is no vote on the first day.');
            if (!p.alive || p.spectator)
                return fail('You have no vote.');
            if (cmd.target == null) {
                delete s.votes[p.id];
                return ok;
            }
            if (cmd.target !== 'skip') {
                const t = findPlayer(s, cmd.target);
                if (!t || t.spectator || !t.alive)
                    return fail('You cannot vote for them.');
            }
            s.votes[p.id] = cmd.target;
            return ok;
        }
        case 'action': {
            if (s.phase !== 'afternoon')
                return fail('Abilities are chosen in the afternoon.');
            if (!p.alive || p.spectator)
                return fail('You have no part in tonight.');
            if (!canAct(s, p))
                return fail('You cannot use your power tonight.');
            const ability = mechanicalAbility(p);
            if (ROLES[ability].night?.chained)
                return fail('Name them one at a time.');
            const check = validateTargets(s, p, ability, cmd.targets);
            if (!check.ok)
                return check;
            if (ROLES[ability].night?.guessesRole) {
                if (!cmd.guess || !s.rolePool.includes(cmd.guess))
                    return fail('Name a role from this game.');
            }
            s.actions[p.id] = {
                playerId: p.id,
                targets: [...new Set(cmd.targets)],
                guess: cmd.guess,
                ability,
            };
            return ok;
        }
        case 'maniacGuess': {
            if (s.phase !== 'afternoon')
                return fail('Abilities are chosen in the afternoon.');
            if (!p.alive || mechanicalAbility(p) !== 'maniac')
                return fail('That is not yours to do.');
            if (!canAct(s, p))
                return fail('You have already had your night.');
            if (!s.rolePool.includes(cmd.guess))
                return fail('Name a role from this game.');
            const action = s.actions[p.id] ??
                (s.actions[p.id] = { playerId: p.id, targets: [], ability: 'maniac', chain: [] });
            const chain = action.chain ?? (action.chain = []);
            if (chain.length && !chain[chain.length - 1].correct)
                return fail('Your chain is broken.');
            if (chain.some((g) => g.target === cmd.target))
                return fail('You already named them.');
            const t = findPlayer(s, cmd.target);
            if (!t || t.spectator || !t.alive || t.id === p.id)
                return fail('You cannot name them.');
            chain.push({ target: t.id, guess: cmd.guess, correct: apparentRole(t) === cmd.guess });
            action.targets = chain.map((g) => g.target);
            return ok;
        }
        case 'letter': {
            const res = sendLetter(s, p.id, cmd.req);
            return res.ok ? ok : fail(res.reason);
        }
        case 'lockIn': {
            if (s.phase === 'night' || s.phase === 'over' || s.phase === 'lobby')
                return fail('Nothing to confirm.');
            if (!p.alive || p.spectator)
                return fail('Nothing to confirm.');
            const i = s.lockedIn.indexOf(p.id);
            if (cmd.locked && i === -1)
                s.lockedIn.push(p.id);
            if (!cmd.locked && i !== -1)
                s.lockedIn.splice(i, 1);
            return ok;
        }
        default:
            return fail('Unknown command.');
    }
}
/** Called when a seat goes quiet so it stops holding the phase open. */
export function setConnected(s, playerId, connected) {
    const p = findPlayer(s, playerId);
    if (!p)
        return;
    p.connected = connected;
    if (!connected) {
        const i = s.lockedIn.indexOf(playerId);
        if (i !== -1)
            s.lockedIn.splice(i, 1);
    }
}
/** Host override for an away player. */
export function forceAdvance(s) {
    if (s.phase === 'lobby' || s.phase === 'over')
        return;
    advance(s);
}
export const roleLabel = (id) => ROLES[id].name;
export { mustFind };
