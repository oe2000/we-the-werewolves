import { ROLES } from './roles';
import { apparentOwnRole, findPlayer, isTrueRoyal, nightTargetCount, playing, voteWeight, } from './helpers';
import { visibleLetters } from './letters';
import { actionBlockedReason, mechanicalAbility } from './resolve/order';
/** How much history travels in a single view push. */
const LOG_WINDOW = 200;
const knows = (p, k) => (ROLES[p.role].knows ?? []).includes(k);
function visibleRole(s, viewer, p) {
    const over = s.phase === 'over';
    if (viewer.spectator || over)
        return p.spectator ? null : p.role;
    if (p.id === viewer.id)
        return apparentOwnRole(p);
    if (p.spectator)
        return null;
    if (p.roleRevealed)
        return p.role;
    if (!p.alive && s.settings.revealRoleOnDeath)
        return p.role;
    if (viewer.loverId === p.id)
        return p.role;
    if (viewer.role === 'fiend' && p.role === 'fiend')
        return 'fiend';
    return null;
}
function relationshipTag(viewer, p) {
    if (p.id === viewer.id)
        return 'You';
    if (viewer.loverId === p.id)
        return 'Your lover';
    if (viewer.role === 'fiend' && p.role === 'fiend')
        return 'Fiend';
    if (knows(viewer, 'wolfTeam') && p.team === 'wolf')
        return 'Pack';
    if (viewer.role === 'queen' && isTrueRoyal(p))
        return 'Royalty';
    if (viewer.spyTarget === p.id)
        return 'Shadowed';
    return null;
}
function abilityView(s, p) {
    const ability = mechanicalAbility(p);
    const def = ROLES[ability].night;
    if (!def)
        return null;
    return {
        ability,
        verb: def.verb,
        targetCount: nightTargetCount(s, ability),
        selfTarget: def.selfTarget,
        guessesRole: !!def.guessesRole,
        chained: !!def.chained,
        usesLeft: def.uses != null ? (p.charges[ability] ?? 0) : null,
        blockedReason: actionBlockedReason(s, p),
    };
}
function selfView(s, p) {
    const shownRole = apparentOwnRole(p);
    return {
        id: p.id,
        name: p.name,
        role: shownRole,
        roleLabel: ROLES[shownRole].name,
        team: ROLES[shownRole].team,
        summary: ROLES[shownRole].summary,
        letters: p.letters,
        letterCap: p.letterCap,
        letterIncome: p.letterIncome,
        loverId: p.loverId,
        blackmailed: !!p.blackmail && !p.blackmail.satisfied,
        queenDebtTo: p.queenDebtTo,
        plagued: p.plagued,
        knightCharge: p.knightCharge,
        stolenAbility: p.stolenAbility,
        hunterState: p.hunterState,
        assassin: p.assassin,
        spyTarget: p.spyTarget,
        spyAnnouncementsLeft: p.role === 'spy' ? (p.charges.spy ?? 0) : 0,
        canForgeLetters: p.role === 'fraudster',
        ability: abilityView(s, p),
        submitted: s.actions[p.id] ?? null,
        maniacChain: s.actions[p.id]?.chain ?? [],
    };
}
export function buildTally(s) {
    const rows = new Map();
    for (const [voterId, target] of Object.entries(s.votes)) {
        const voter = findPlayer(s, voterId);
        if (!voter?.alive)
            continue;
        const row = rows.get(target) ?? { target, weight: 0, voters: [] };
        row.weight += voteWeight(voter);
        row.voters.push(voterId);
        rows.set(target, row);
    }
    return [...rows.values()].sort((a, b) => b.weight - a.weight);
}
/** The only thing a client ever receives. */
export function redactForPlayer(s, viewerId) {
    const viewer = findPlayer(s, viewerId);
    const moderator = !!viewer?.spectator;
    const players = s.players
        .filter((p) => !p.spectator || p.isHost)
        .map((p) => ({
        id: p.id,
        name: p.name,
        seat: p.seat,
        alive: p.alive,
        connected: p.connected,
        isHost: p.isHost,
        spectator: p.spectator,
        role: viewer ? visibleRole(s, viewer, p) : null,
        tag: viewer ? relationshipTag(viewer, p) : null,
        roleRevealed: p.roleRevealed,
        deathRound: p.deathRound,
        deathSource: p.deathSource,
    }));
    return {
        code: s.code,
        phase: s.phase,
        round: s.round,
        phaseEndsAt: s.phaseEndsAt,
        serverNow: Date.now(),
        moderator,
        you: viewer && !viewer.spectator ? selfView(s, viewer) : null,
        players,
        // Trimmed so a long game does not grow the payload without bound.
        publicLog: s.publicLog.slice(-LOG_WINDOW),
        privateLog: (s.privateLog[viewerId] ?? []).slice(-LOG_WINDOW),
        chat: s.chat.slice(-LOG_WINDOW),
        letters: visibleLetters(s, viewerId),
        votes: s.votes,
        tally: buildTally(s),
        lockedIn: s.lockedIn,
        voteEnabled: s.round > 1,
        rolePool: s.rolePool,
        bannedRoles: s.bannedRoles,
        settings: s.settings,
        winner: s.winner,
        finalRoles: s.phase === 'over'
            ? Object.fromEntries(playing(s).map((p) => [p.id, p.role]))
            : null,
    };
}
