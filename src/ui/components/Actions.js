import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { ROLES } from '../../game/roles';
import { useSession } from '../session';
const nameIn = (view, id) => view.players.find((p) => p.id === id)?.name ?? id;
export function Actions({ view, picked, guess, setGuess, clearPicked }) {
    const session = useSession();
    const you = view.you;
    const me = view.players.find((p) => p.id === you?.id);
    const dead = !!you && !me?.alive;
    if (view.moderator)
        return _jsx(ModeratorPanel, { view: view });
    if (!you)
        return null;
    const ready = view.lockedIn.includes(you.id);
    const waiting = view.players.filter((p) => p.alive && !p.spectator && p.connected && !view.lockedIn.includes(p.id)).length;
    const LockIn = () => dead || view.phase === 'night' ? null : (_jsxs("div", { className: "row", style: { marginTop: '0.9rem' }, children: [_jsx("button", { type: "button", className: ready ? '' : 'primary', onClick: () => session.send({ t: 'lockIn', locked: !ready }), children: ready ? 'Wait, I am not ready' : 'Lock it in' }), _jsx("span", { className: "muted small", children: waiting === 0 ? 'Everyone is ready.' : `${waiting} still deciding.` })] }));
    if (dead) {
        return (_jsxs("section", { className: "panel", children: [_jsx("h3", { children: "You are dead" }), _jsx("p", { className: "muted", children: "You can still read the record and watch how it ends. You cannot speak, write or vote." })] }));
    }
    if (view.phase === 'night') {
        return (_jsxs("section", { className: "panel", children: [_jsx("h3", { children: "Nighttime" }), _jsx("p", { className: "muted", children: "The candles are out and everything chosen this afternoon is happening now. What reached you will be in the record by morning." })] }));
    }
    if (view.phase === 'day') {
        const myVote = view.votes[you.id];
        return (_jsxs("section", { className: "panel", children: [_jsx("h3", { children: "Daytime" }), view.voteEnabled ? (_jsxs(_Fragment, { children: [_jsx("p", { className: "muted", children: "Choose a seat above to vote for it. Most votes hangs; a tie hangs nobody." }), _jsxs("div", { className: "row", children: [_jsx("button", { type: "button", className: myVote === 'skip' ? 'primary' : '', onClick: () => session.send({ t: 'vote', target: 'skip' }), children: "Hang nobody" }), myVote ? (_jsx("button", { type: "button", className: "quiet", onClick: () => session.send({ t: 'vote', target: null }), children: "Take my vote back" })) : null, _jsx("span", { className: "muted small", children: myVote
                                        ? myVote === 'skip'
                                            ? 'You are voting to spare everyone.'
                                            : `You are voting for ${nameIn(view, myVote)}.`
                                        : 'You have not voted.' })] }), view.tally.length > 0 ? (_jsx("div", { className: "tally", style: { marginTop: '0.9rem' }, children: view.tally.map((row) => (_jsxs("div", { className: "line", children: [_jsxs("span", { children: [row.target === 'skip' ? 'Hang nobody' : nameIn(view, row.target), ' ', _jsxs("span", { className: "muted small", children: ["(", row.voters.map((v) => nameIn(view, v)).join(', '), ")"] })] }), _jsxs("span", { className: "row", style: { gap: '0.5rem' }, children: [_jsx("span", { className: "bar", style: { width: `${row.weight * 14}px` } }), _jsx("span", { className: "muted small", children: row.weight })] })] }, String(row.target)))) })) : null] })) : (_jsx("p", { className: "muted", children: "There is no vote on the first day. Talk, write letters, and decide who you trust." })), _jsx(LockIn, {})] }));
    }
    // ── afternoon ───────────────────────────────────────────────────
    const ability = you.ability;
    if (!ability) {
        return (_jsxs("section", { className: "panel", children: [_jsx("h3", { children: "Afternoon" }), _jsx("p", { className: "muted", children: "You have no power to use in the night. Spend the afternoon writing letters." }), _jsx(LockIn, {})] }));
    }
    if (ability.blockedReason) {
        return (_jsxs("section", { className: "panel", children: [_jsx("h3", { children: ROLES[ability.ability].name }), _jsx("p", { className: "muted", children: ability.blockedReason }), _jsx(LockIn, {})] }));
    }
    if (ability.chained)
        return _jsx(ManiacPanel, { view: view, picked: picked, guess: guess, setGuess: setGuess, clearPicked: clearPicked, LockIn: LockIn });
    const needed = ability.targetCount;
    const complete = picked.length === needed && (!ability.guessesRole || !!guess);
    const submitted = you.submitted;
    return (_jsxs("section", { className: "panel", children: [_jsx("h3", { children: ROLES[ability.ability].name }), _jsxs("p", { className: "muted", children: [ability.verb, " ", needed === 1 ? 'one player' : `${needed} players`, ability.usesLeft != null ? ` · ${ability.usesLeft} use${ability.usesLeft === 1 ? '' : 's'} left` : ''] }), _jsxs("div", { className: "row", children: [picked.length === 0 ? (_jsx("span", { className: "muted small", children: "Choose from the spread above." })) : (_jsxs("span", { className: "small", children: [ability.verb, " ", picked.map((id) => nameIn(view, id)).join(', ')] })), picked.length > 0 ? (_jsx("button", { type: "button", className: "quiet", onClick: clearPicked, children: "Clear" })) : null] }), ability.guessesRole ? (_jsxs("div", { style: { marginTop: '0.7rem' }, children: [_jsx("label", { htmlFor: "guess", children: "Guess their role" }), _jsxs("select", { id: "guess", value: guess ?? '', onChange: (e) => setGuess((e.target.value || null)), children: [_jsx("option", { value: "", children: "Choose a role" }), view.rolePool.map((id) => (_jsx("option", { value: id, children: ROLES[id].name }, id)))] })] })) : null, _jsxs("div", { className: "row", style: { marginTop: '0.9rem' }, children: [_jsx("button", { type: "button", className: "primary", disabled: !complete, onClick: () => session.send({ t: 'action', targets: picked, guess: guess ?? undefined }), children: submitted ? 'Change my choice' : 'Confirm' }), submitted ? (_jsxs("span", { className: "muted small", children: ["Chosen: ", submitted.targets.map((id) => nameIn(view, id)).join(', '), submitted.guess ? ` as ${ROLES[submitted.guess].name}` : ''] })) : null] }), _jsx(LockIn, {})] }));
}
function ManiacPanel({ view, picked, guess, setGuess, clearPicked, LockIn, }) {
    const session = useSession();
    const chain = view.you?.maniacChain ?? [];
    const broken = chain.length > 0 && !chain[chain.length - 1].correct;
    const target = picked[0];
    return (_jsxs("section", { className: "panel", children: [_jsx("h3", { children: "The Maniac" }), _jsx("p", { className: "muted", children: "Name a player and guess their role. Guess right and you may name another. Everyone you name correctly dies tonight." }), chain.length > 0 ? (_jsx("div", { className: "stack", style: { gap: '0.2rem', margin: '0.8rem 0' }, children: chain.map((g, i) => (_jsxs("div", { className: "small", children: [nameIn(view, g.target), " \u2014 ", ROLES[g.guess].name, ' ', _jsx("span", { style: { color: g.correct ? 'var(--gild)' : 'var(--ash)' }, children: g.correct ? 'right' : 'wrong' })] }, i))) })) : null, broken ? (_jsx("p", { className: "muted", children: "Your chain is broken. Tonight is settled." })) : (_jsxs(_Fragment, { children: [_jsx("div", { className: "row", children: _jsx("span", { className: "small", children: target ? `Naming ${nameIn(view, target)}` : 'Choose one seat from the spread above.' }) }), _jsxs("div", { style: { marginTop: '0.6rem' }, children: [_jsx("label", { htmlFor: "mguess", children: "Their role" }), _jsxs("select", { id: "mguess", value: guess ?? '', onChange: (e) => setGuess((e.target.value || null)), children: [_jsx("option", { value: "", children: "Choose a role" }), view.rolePool.map((id) => (_jsx("option", { value: id, children: ROLES[id].name }, id)))] })] }), _jsx("div", { className: "row", style: { marginTop: '0.9rem' }, children: _jsx("button", { type: "button", className: "primary", disabled: !target || !guess, onClick: () => {
                                if (!target || !guess)
                                    return;
                                session.send({ t: 'maniacGuess', target, guess });
                                clearPicked();
                                setGuess(null);
                            }, children: "Name them" }) })] })), _jsx(LockIn, {})] }));
}
function ModeratorPanel({ view }) {
    const session = useSession();
    return (_jsxs("section", { className: "panel", children: [_jsx("h3", { children: "Moderator" }), _jsx("p", { className: "muted", children: "You are not playing, so every card is face up to you. Use this to settle arguments and to push the game along if someone has wandered off." }), _jsxs("div", { className: "row", children: [_jsx("button", { type: "button", onClick: () => session.lobby({ a: 'forceAdvance' }), children: "Move to the next phase" }), _jsxs("span", { className: "muted small", children: [view.players.filter((p) => p.alive && !p.spectator && !view.lockedIn.includes(p.id)).length, ' ', "still deciding"] })] })] }));
}
