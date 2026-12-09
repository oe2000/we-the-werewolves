import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { isValidCode, normalizeCode, rememberName, rememberedName } from '../../net/code';
export function Home({ lobbying }) {
    const [name, setName] = useState(rememberedName());
    const [code, setCode] = useState('');
    const { connection } = lobbying;
    const open = () => {
        rememberName(name);
        void lobbying.openTable(name);
    };
    const join = () => {
        rememberName(name);
        void lobbying.joinTable(code, name);
    };
    if (connection.k === 'busy') {
        return (_jsxs("div", { className: "centered", children: [_jsxs("h1", { className: "title", children: ["We the", _jsx("em", { children: "Werewolves" })] }), _jsxs("p", { className: "tagline", children: [connection.what, "\u2026"] })] }));
    }
    return (_jsxs("div", { className: "centered", children: [_jsxs("h1", { className: "title", children: ["We the", _jsx("em", { children: "Werewolves" })] }), _jsx("p", { className: "tagline", children: "Twenty-six roles, three phases to a round, three letters to spend. One player opens the table and reads out the code." }), connection.k === 'failed' ? (_jsxs("div", { className: "panel", style: { maxWidth: '28rem' }, children: [_jsx("p", { className: "err", style: { margin: 0 }, children: connection.message }), _jsx("div", { className: "row", style: { marginTop: '0.8rem' }, children: _jsx("button", { type: "button", onClick: lobbying.reset, children: "Back" }) })] })) : null, _jsxs("div", { className: "gate", children: [_jsxs("div", { children: [_jsx("label", { htmlFor: "name", children: "Your name at the table" }), _jsx("input", { id: "name", value: name, maxLength: 16, onChange: (e) => setName(e.target.value), autoComplete: "off" })] }), _jsx("button", { type: "button", className: "primary", disabled: !name.trim(), onClick: open, children: "Open a table" }), _jsx("div", { className: "or", children: "or join one" }), _jsxs("div", { children: [_jsx("label", { htmlFor: "code", children: "Lobby code" }), _jsx("input", { id: "code", className: "code-input", value: code, onChange: (e) => setCode(normalizeCode(e.target.value)), onKeyDown: (e) => {
                                    if (e.key === 'Enter' && isValidCode(code) && name.trim())
                                        join();
                                }, placeholder: "K7NMZ", autoComplete: "off", spellCheck: false })] }), _jsx("button", { type: "button", disabled: !isValidCode(code) || !name.trim(), onClick: join, children: "Join" })] }), _jsx("p", { className: "muted small", style: { maxWidth: '38ch', textAlign: 'center' }, children: "The host\u2019s browser runs the game. If they close the tab, the table closes with it." })] }));
}
