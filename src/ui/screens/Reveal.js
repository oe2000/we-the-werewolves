import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { ROLES, TEAM_LABEL } from '../../game/roles';
import { Card } from '../components/Card';
import { Rail } from '../components/Rail';
import { useSession } from '../session';
/** The one orchestrated moment in the interface: turning your own card over. */
export function Reveal({ view }) {
    const session = useSession();
    const [turned, setTurned] = useState(false);
    const you = view.you;
    const ready = !!you && view.lockedIn.includes(you.id);
    if (!you) {
        return (_jsxs(_Fragment, { children: [_jsx(Rail, { phase: "reveal", round: view.round, code: view.code, endsAt: view.phaseEndsAt, serverNow: view.serverNow }), _jsxs("div", { className: "centered", children: [_jsx("h1", { className: "title", children: "The cards are dealt" }), _jsx("p", { className: "tagline", children: "You are moderating. Every card is face up to you once the day begins." }), _jsx("button", { type: "button", className: "primary", onClick: () => session.lobby({ a: 'forceAdvance' }), children: "Begin the first day" })] })] }));
    }
    const known = knownTo(view);
    return (_jsxs(_Fragment, { children: [_jsx(Rail, { phase: "reveal", round: view.round, code: view.code, endsAt: view.phaseEndsAt, serverNow: view.serverNow }), _jsxs("div", { className: "centered", children: [_jsx("button", { type: "button", className: `flipper${turned ? ' turned' : ''}`, onClick: () => setTurned(true), "aria-label": turned ? `Your card: ${you.roleLabel}` : 'Turn your card over', style: { background: 'none', border: 'none', padding: 0, cursor: turned ? 'default' : 'pointer' }, children: _jsxs("div", { className: "inner", children: [_jsx("div", { className: "face back", children: _jsx(Card, {}) }), _jsx("div", { className: "face front", children: _jsx(Card, { role: you.role }) })] }) }), turned ? (_jsxs(_Fragment, { children: [_jsxs("div", { style: { textAlign: 'center' }, children: [_jsx("h2", { style: { fontSize: '1.4rem' }, children: you.roleLabel }), _jsx("div", { className: `team ${you.team}`, style: { letterSpacing: '0.14em', color: 'var(--gild-dim)' }, children: TEAM_LABEL[you.team] })] }), _jsx("p", { className: "tagline", style: { maxWidth: '46ch' }, children: you.summary }), known.length > 0 ? (_jsxs("div", { className: "panel", style: { maxWidth: '34rem' }, children: [_jsx("h3", { children: "What you already know" }), known.map((k) => (_jsx("p", { className: "small", style: { margin: '0.15rem 0' }, children: k }, k)))] })) : null, _jsx("button", { type: "button", className: ready ? '' : 'primary', onClick: () => session.send({ t: 'lockIn', locked: !ready }), children: ready ? 'Wait, let me look again' : 'I have seen it' })] })) : (_jsx("p", { className: "tagline", children: "Turn your card over. Nobody else can see it." }))] })] }));
}
function knownTo(view) {
    const you = view.you;
    if (!you)
        return [];
    const out = [];
    const named = (tag) => view.players.filter((p) => p.tag === tag).map((p) => p.name);
    if (you.loverId) {
        const lover = view.players.find((p) => p.id === you.loverId);
        out.push(`${lover?.name ?? 'Someone'} is your lover. You die together, and your letters to each other are free.`);
    }
    const pack = named('Pack');
    if (pack.length)
        out.push(`The wolves’ servants: ${pack.join(', ')}. You do not know their roles.`);
    const fiends = named('Fiend');
    if (fiends.length)
        out.push(`The other Fiend${fiends.length > 1 ? 's' : ''}: ${fiends.join(', ')}.`);
    const royals = named('Royalty');
    if (royals.length)
        out.push(`Royalty at this table: ${royals.join(', ')}.`);
    if (ROLES[you.role].night?.uses != null)
        out.push(`This is a once-in-a-game power. Spend it when it counts.`);
    return out;
}
