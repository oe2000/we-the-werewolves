import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
const PHASE_NAME = {
    lobby: 'The Square',
    reveal: 'The Deal',
    day: 'Daytime',
    afternoon: 'Afternoon',
    night: 'Nighttime',
    over: 'After',
};
const NOTCHES = 12;
function Clock({ endsAt, serverNow }) {
    const [, setNow] = useState(0);
    // Captured when a fresh view arrives, not on every render — recomputing it
    // each tick would cancel out the elapsed time and freeze the countdown.
    const offset = useMemo(() => serverNow - Date.now(), [serverNow]);
    // The clock's full length, fixed when the phase began.
    const total = useMemo(() => (endsAt == null ? 1 : Math.max(1, Math.round((endsAt - serverNow) / 1000))), 
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [endsAt]);
    useEffect(() => {
        if (endsAt == null)
            return;
        const id = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(id);
    }, [endsAt]);
    if (endsAt == null)
        return null;
    const msLeft = Math.max(0, endsAt - (Date.now() + offset));
    const seconds = Math.ceil(msLeft / 1000);
    const lit = Math.ceil((Math.min(seconds, total) / total) * NOTCHES);
    return (_jsxs("div", { className: `clock${seconds <= 10 ? ' urgent' : ''}`, children: [_jsx("div", { className: "notches", "aria-hidden": true, children: Array.from({ length: NOTCHES }, (_, i) => (_jsx("span", { className: `notch${i < lit ? '' : ' spent'}` }, i))) }), _jsxs("span", { children: [Math.floor(seconds / 60), ":", String(seconds % 60).padStart(2, '0')] })] }));
}
export function Rail({ phase, round, code, endsAt, serverNow, right, }) {
    return (_jsxs("header", { className: "rail", children: [_jsx("span", { className: "mark", children: "We the Werewolves" }), _jsxs("span", { className: "phase", children: [PHASE_NAME[phase], phase === 'day' || phase === 'afternoon' || phase === 'night' ? ` ${round}` : ''] }), _jsx("span", { className: "spacer" }), endsAt !== undefined ? _jsx(Clock, { endsAt: endsAt ?? null, serverNow: serverNow ?? Date.now() }) : null, right, _jsx("span", { className: "code", title: "Lobby code", children: code })] }));
}
