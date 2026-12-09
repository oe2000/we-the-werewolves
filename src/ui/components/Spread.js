import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card } from './Card';
const MAX_PIPS = 6;
export function Spread({ view, chosen = [], onPick, pickable }) {
    const weights = new Map(view.tally.map((row) => [row.target, row.weight]));
    return (_jsx("div", { className: "spread", children: view.players
            .filter((p) => !p.spectator)
            .map((p) => {
            const can = !!onPick && !!pickable?.(p);
            const votes = Math.min(MAX_PIPS, weights.get(p.id) ?? 0);
            const classes = [
                'seat',
                p.alive ? '' : 'dead',
                chosen.includes(p.id) ? 'chosen' : '',
                votes > 0 ? 'voted' : '',
                p.connected ? '' : 'offline',
            ]
                .filter(Boolean)
                .join(' ');
            return (_jsxs("button", { type: "button", className: classes, disabled: !can, onClick: can ? () => onPick?.(p.id) : undefined, "aria-pressed": chosen.includes(p.id), title: describe(p, view), children: [votes > 0 ? (_jsx("span", { className: "pips", "aria-label": `${weights.get(p.id)} votes`, children: Array.from({ length: votes }, (_, i) => (_jsx("span", { className: "pip" }, i))) })) : null, p.alive && view.lockedIn.includes(p.id) ? (_jsx("span", { className: "ready", "aria-label": "ready", children: "\u2713" })) : null, _jsx(Card, { role: p.role, name: p.name, tag: p.tag })] }, p.id));
        }) }));
}
function describe(p, view) {
    const bits = [p.name];
    if (!p.alive)
        bits.push(`died in round ${p.deathRound ?? '?'}`);
    if (!p.connected)
        bits.push('disconnected');
    const vote = view.votes[p.id];
    if (vote)
        bits.push(`voting ${vote === 'skip' ? 'to skip' : (view.players.find((q) => q.id === vote)?.name ?? vote)}`);
    return bits.join(' — ');
}
