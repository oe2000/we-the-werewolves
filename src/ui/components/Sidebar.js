import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { Desk } from './Desk';
import { Ledger } from './Ledger';
import { Square } from './Square';
const idOrder = (e) => Number(e.id.replace(/\D/g, '')) || 0;
/**
 * One chronological record rather than two: what the village saw and what
 * only you were told, interleaved, with your own entries ruled off.
 */
export function Sidebar({ view }) {
    const [tab, setTab] = useState('record');
    const record = useMemo(() => {
        const mine = new Set(view.privateLog.map((e) => e.id));
        return [...view.publicLog, ...view.privateLog]
            .sort((a, b) => idOrder(a) - idOrder(b))
            .map((e) => (mine.has(e.id) ? { ...e, tone: e.tone, id: e.id, mine: true } : { ...e, mine: false }));
    }, [view.publicLog, view.privateLog]);
    const inbox = view.letters.filter((l) => l.channel === 'in' && l.round === view.round).length;
    return (_jsxs("aside", { className: "table-side", children: [_jsxs("nav", { className: "tabs", children: [_jsx("button", { type: "button", className: tab === 'record' ? 'on' : '', onClick: () => setTab('record'), children: "Record" }), _jsx("button", { type: "button", className: tab === 'square' ? 'on' : '', onClick: () => setTab('square'), children: "Square" }), _jsxs("button", { type: "button", className: tab === 'letters' ? 'on' : '', onClick: () => setTab('letters'), children: ["Letters ", inbox > 0 ? _jsx("span", { className: "badge", children: inbox }) : null] })] }), tab === 'record' ? _jsx(RecordTab, { entries: record }) : null, tab === 'square' ? _jsx(Square, { view: view }) : null, tab === 'letters' ? _jsx(Desk, { view: view }) : null] }));
}
function RecordTab({ entries }) {
    return (_jsx("div", { className: "scroll", children: _jsxs("div", { className: "ledger", children: [entries.length === 0 ? _jsx("p", { className: "muted small", children: "Nothing has happened yet." }) : null, entries.map((e) => (_jsxs("div", { className: `entry ${e.tone}${e.mine ? ' mine' : ''}`, children: [_jsx("span", { className: "round", children: e.round }), _jsx("span", { className: "text", children: e.text })] }, e.id)))] }) }));
}
export { Ledger };
