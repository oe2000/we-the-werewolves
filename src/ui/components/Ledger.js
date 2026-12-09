import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef } from 'react';
/**
 * The village record. Round numbers sit in the margin because the rounds
 * genuinely are a sequence — they are the spine of the whole game.
 */
export function Ledger({ entries }) {
    const bottom = useRef(null);
    useEffect(() => {
        bottom.current?.scrollIntoView({ block: 'end' });
    }, [entries.length]);
    if (entries.length === 0) {
        return (_jsx("div", { className: "ledger scroll", children: _jsx("p", { className: "muted small", children: "Nothing has happened yet." }) }));
    }
    return (_jsxs("div", { className: "ledger scroll", children: [entries.map((e) => (_jsxs("div", { className: `entry ${e.tone}`, children: [_jsx("span", { className: "round", children: e.round }), _jsx("span", { className: "text", children: e.text })] }, e.id))), _jsx("div", { ref: bottom })] }));
}
