import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { ROLES } from '../../game/roles';
import { Rail } from '../components/Rail';
import { Sidebar } from '../components/Sidebar';
import { useSession } from '../session';
const FATE = {
    lynch: 'hanged',
    werewolf: 'torn apart',
    assassin: 'assassinated',
    hunter: 'shot',
    executioner: 'executed',
    conjurer: 'unmade',
    maniac: 'butchered',
    blackmail: 'silenced',
    witchDoctor: 'sickened',
    king: 'struck down',
    princess: 'taken in another’s place',
    heartbreak: 'died of heartbreak',
    plague: 'taken by the plague',
};
export function Over({ view }) {
    const session = useSession();
    const winner = view.winner;
    const winners = new Set(winner?.winnerIds ?? []);
    const youWon = !!view.you && winners.has(view.you.id);
    return (_jsxs(_Fragment, { children: [_jsx(Rail, { phase: "over", round: view.round, code: view.code }), _jsxs("div", { className: "table-layout", children: [_jsxs("main", { className: "table-main", children: [_jsxs("section", { className: "verdict", children: [_jsxs("h1", { children: [winner?.label ?? 'Nobody', " win"] }), _jsx("p", { className: "because", children: winner?.reason }), view.you ? (_jsx("p", { className: "because", style: { color: youWon ? 'var(--gild)' : 'var(--vellum-dim)' }, children: youWon ? 'You are among them.' : 'You are not among them.' })) : null] }), _jsxs("section", { className: "panel", children: [_jsx("h3", { children: "Every card, face up" }), _jsx("div", { className: "roster", children: view.players
                                            .filter((p) => !p.spectator)
                                            .map((p) => {
                                            const role = view.finalRoles?.[p.id] ?? p.role;
                                            return (_jsxs("div", { className: `line${winners.has(p.id) ? ' won' : ''}`, children: [_jsxs("span", { children: [p.name, " \u2014 ", role ? ROLES[role].name : 'unknown'] }), _jsx("span", { className: "fate", children: p.alive
                                                            ? 'survived'
                                                            : `${FATE[p.deathSource ?? 'lynch']}, round ${p.deathRound ?? '?'}` })] }, p.id));
                                        }) })] }), session.isHost ? (_jsxs("div", { className: "row", children: [_jsx("button", { type: "button", className: "primary", onClick: () => session.lobby({ a: 'restart' }), children: "Back to the lobby" }), _jsx("span", { className: "muted small", children: "Everyone keeps their seat and the same code." })] })) : (_jsx("p", { className: "muted", children: "Waiting for the host to set up another game." }))] }), _jsx(Sidebar, { view: view })] })] }));
}
