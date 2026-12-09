import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { ROLES } from '../../game/roles';
import { useSession } from '../session';
/** Letters in, letters out, and the one page you are writing. */
export function Desk({ view }) {
    const session = useSession();
    const you = view.you;
    const [to, setTo] = useState('');
    const [forgeAs, setForgeAs] = useState('');
    const [revealRole, setRevealRole] = useState(false);
    const [text, setText] = useState('');
    const me = view.players.find((p) => p.id === you?.id);
    const canWrite = !!you && !!me?.alive && (view.phase === 'day' || view.phase === 'afternoon');
    const free = !!you?.loverId && to === you.loverId;
    const others = view.players.filter((p) => !p.spectator && p.alive && p.id !== you?.id);
    const debtName = you?.queenDebtTo
        ? (view.players.find((p) => p.id === you.queenDebtTo)?.name ?? 'the Queen')
        : null;
    const send = () => {
        if (!text.trim() || !to)
            return;
        session.send({
            t: 'letter',
            req: {
                to,
                text,
                forgeAs: forgeAs || null,
                revealRole,
            },
        });
        setText('');
        setRevealRole(false);
    };
    const nameOf = (id) => view.players.find((p) => p.id === id)?.name ?? 'someone';
    return (_jsxs("div", { className: "desk", children: [_jsxs("div", { className: "mail", children: [you ? (_jsxs("div", { className: "seals", title: `${you.letters} of ${you.letterCap} letters left`, children: [Array.from({ length: you.letterCap }, (_, i) => (_jsx("span", { className: `seal${i < you.letters ? '' : ' spent'}` }, i))), _jsxs("span", { className: "muted small", style: { marginLeft: '0.5rem' }, children: [you.letters, " left, ", you.letterIncome, " a round"] })] })) : null, debtName ? (_jsxs("p", { className: "small", style: { color: 'var(--gild)', marginTop: '0.7rem' }, children: ["You owe ", debtName, " a reply. Write to her before anyone else."] })) : null, you?.blackmailed ? (_jsx("p", { className: "small err", style: { marginTop: '0.7rem' }, children: "You are being blackmailed. Send a letter revealing your role to the right person before tonight, or you die. Nobody told you who." })) : null, _jsx("div", { style: { marginTop: '1rem' }, children: view.letters.length === 0 ? (_jsx("p", { className: "muted small", children: "No letters yet." })) : ([...view.letters].reverse().map((l) => (_jsxs("article", { className: `letter ${l.channel}`, children: [_jsxs("div", { className: "head", children: [l.channel === 'out'
                                            ? `To ${l.toName}`
                                            : l.channel === 'in'
                                                ? `From ${l.fromName}`
                                                : `${l.fromName} → ${l.toName}`, ' · round ', l.round, l.channel === 'tapped' ? ' · intercepted' : ''] }), _jsx("div", { children: l.text }), l.revealsRole ? (_jsxs("div", { className: "claim", children: ["Signed as ", ROLES[l.revealsRole].name, "."] })) : null] }, l.id)))) })] }), you ? (_jsxs("div", { className: "write", children: [_jsx("div", { className: "row", children: _jsxs("select", { value: to, onChange: (e) => setTo(e.target.value), "aria-label": "Recipient", style: { flex: 1 }, children: [_jsx("option", { value: "", children: "Choose a recipient" }), others.map((p) => (_jsxs("option", { value: p.id, children: [p.name, p.id === you.loverId ? ' (free)' : ''] }, p.id)))] }) }), you.canForgeLetters ? (_jsxs("select", { value: forgeAs, onChange: (e) => setForgeAs(e.target.value), "aria-label": "Sign with another name", children: [_jsx("option", { value: "", children: "Sign your own name" }), view.players
                                .filter((p) => !p.spectator && p.id !== you.id)
                                .map((p) => (_jsxs("option", { value: p.id, children: ["Sign as ", p.name] }, p.id)))] })) : null, _jsx("textarea", { value: text, onChange: (e) => setText(e.target.value), placeholder: canWrite ? 'Write your letter' : 'Letters travel by day, not in the dark.', disabled: !canWrite, maxLength: 500 }), you.blackmailed ? (_jsxs("label", { className: "row small", style: { marginBottom: 0 }, children: [_jsx("input", { type: "checkbox", checked: revealRole, onChange: (e) => setRevealRole(e.target.checked) }), "Reveal my role in this letter"] })) : null, _jsxs("div", { className: "row", children: [_jsxs("button", { type: "button", className: "primary", onClick: send, disabled: !canWrite || !to || !text.trim() || (!free && you.letters < 1), children: ["Send", free ? '' : ' (1 letter)'] }), to ? _jsxs("span", { className: "muted small", children: ["to ", nameOf(to)] }) : null] })] })) : null] }));
}
