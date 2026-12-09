import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Lobby } from './screens/Lobby';
import { Over } from './screens/Over';
import { Reveal } from './screens/Reveal';
import { Table } from './screens/Table';
import { useSession } from './session';
export const phaseOf = (snapshot) => snapshot?.kind === 'game' ? snapshot.view.phase : 'lobby';
export function Shell({ onLeave }) {
    const session = useSession();
    if (session.dead) {
        return (_jsxs("div", { className: "centered", children: [_jsxs("h1", { className: "title", children: ["The table", _jsx("em", { children: "closed" })] }), _jsx("p", { className: "tagline", children: session.dead }), _jsx("button", { type: "button", className: "primary", onClick: onLeave, children: "Start again" })] }));
    }
    const snapshot = session.snapshot;
    if (!snapshot) {
        return (_jsx("div", { className: "centered", children: _jsx("p", { className: "tagline", children: "Taking your seat\u2026" }) }));
    }
    if (snapshot.kind === 'lobby')
        return _jsx(Lobby, { lobby: snapshot.lobby });
    const view = snapshot.view;
    if (view.phase === 'reveal')
        return _jsx(Reveal, { view: view });
    if (view.phase === 'over')
        return _jsx(Over, { view: view });
    return _jsx(Table, { view: view });
}
