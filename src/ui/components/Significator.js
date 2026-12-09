import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ROLES, TEAM_LABEL } from '../../game/roles';
import { Card } from './Card';
/** Your own card, kept in view the way a significator sits at the head of a spread. */
export function Significator({ view }) {
    const you = view.you;
    if (!you) {
        return (_jsxs("section", { className: "significator", children: [_jsx(Card, {}), _jsxs("div", { className: "lore", children: [_jsx("h2", { children: "Moderator" }), _jsx("div", { className: "team", children: "Every card is face up to you" }), _jsx("p", { children: "You hold no role. Keep the game moving and settle what needs settling." })] })] }));
    }
    const me = view.players.find((p) => p.id === you.id);
    const notes = statusNotes(view);
    return (_jsxs("section", { className: "significator", children: [_jsx(Card, { role: you.role }), _jsxs("div", { className: "lore", children: [_jsx("h2", { children: you.roleLabel }), _jsxs("div", { className: `team ${you.team}`, children: [TEAM_LABEL[you.team], me?.alive ? '' : ' — dead'] }), _jsx("p", { children: you.summary }), you.stolenAbility ? (_jsxs("p", { className: "small", style: { color: 'var(--gild)' }, children: ["You wield the power of ", ROLES[you.stolenAbility].name, "."] })) : null, _jsxs("div", { className: "seals", title: `${you.letters} of ${you.letterCap} letters left`, children: [Array.from({ length: you.letterCap }, (_, i) => (_jsx("span", { className: `seal${i < you.letters ? '' : ' spent'}` }, i))), _jsxs("span", { className: "muted small", style: { marginLeft: '0.45rem' }, children: [you.letters, " letter", you.letters === 1 ? '' : 's'] })] }), notes.length > 0 ? (_jsx("div", { className: "stack small", style: { gap: '0.15rem', marginTop: '0.6rem' }, children: notes.map((n) => (_jsx("div", { style: { color: n.color }, children: n.text }, n.text))) })) : null] })] }));
}
function statusNotes(view) {
    const you = view.you;
    if (!you)
        return [];
    const name = (id) => view.players.find((p) => p.id === id)?.name ?? 'someone';
    const out = [];
    if (you.loverId)
        out.push({ text: `${name(you.loverId)} is your lover. Letters between you are free.`, color: 'var(--gild)' });
    if (you.blackmailed)
        out.push({ text: 'You are being blackmailed.', color: 'var(--blood-bright)' });
    if (you.queenDebtTo)
        out.push({ text: `You owe ${name(you.queenDebtTo)} a reply.`, color: 'var(--gild)' });
    if (you.plagued)
        out.push({ text: 'You carry the plague.', color: 'var(--moon)' });
    if (you.knightCharge)
        out.push({ text: 'You still have one return from death.', color: 'var(--vellum-dim)' });
    if (you.spyTarget)
        out.push({ text: `You are reading ${name(you.spyTarget)}'s post.`, color: 'var(--moon)' });
    if (you.hunterState === 'spent')
        out.push({ text: 'Your bow is spent.', color: 'var(--ash)' });
    if (you.hunterState === 'awaitingWolfDeath')
        out.push({ text: 'You must wait until a Werewolf dies.', color: 'var(--ash)' });
    if (you.assassin.blocked)
        out.push({ text: 'You must rest tonight.', color: 'var(--ash)' });
    if (you.assassin.targets === 2)
        out.push({ text: 'You may take two tonight.', color: 'var(--blood-bright)' });
    if (you.spyAnnouncementsLeft > 0)
        out.push({ text: 'You have one unsigned announcement left.', color: 'var(--moon)' });
    return out;
}
