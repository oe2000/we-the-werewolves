import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../session';
/** The public square: open by day, silent the rest of the time. */
export function Square({ view }) {
    const session = useSession();
    const [draft, setDraft] = useState('');
    const [announcing, setAnnouncing] = useState(false);
    const bottom = useRef(null);
    useEffect(() => {
        bottom.current?.scrollIntoView({ block: 'end' });
    }, [view.chat.length]);
    const open = view.phase === 'day' && (view.moderator || !!view.you?.id);
    const dead = !!view.you && !view.players.find((p) => p.id === view.you.id)?.alive;
    const canAnnounce = (view.you?.spyAnnouncementsLeft ?? 0) > 0 && view.phase === 'day' && !dead;
    const say = () => {
        const text = draft.trim();
        if (!text)
            return;
        session.send(announcing ? { t: 'announce', text } : { t: 'chat', text });
        setDraft('');
        setAnnouncing(false);
    };
    return (_jsxs("div", { className: "square", children: [_jsxs("div", { className: "feed", children: [view.chat.length === 0 ? (_jsx("p", { className: "muted small", children: view.phase === 'day' ? 'Nobody has spoken yet.' : 'The square is empty until morning.' })) : (view.chat.map((m) => (_jsxs("div", { className: `said${m.anonymous ? ' anon' : ''}`, children: [_jsx("span", { className: "who", children: m.authorName }), ' ', _jsx("span", { className: "text", children: m.text })] }, m.id)))), _jsx("div", { ref: bottom })] }), _jsxs("div", { className: "compose", children: [_jsx("input", { value: draft, onChange: (e) => setDraft(e.target.value), onKeyDown: (e) => {
                            if (e.key === 'Enter')
                                say();
                        }, disabled: !open || dead, placeholder: dead
                            ? 'The dead do not speak.'
                            : open
                                ? announcing
                                    ? 'Unsigned, read aloud to everyone'
                                    : 'Speak to the square'
                                : 'Only by day', "aria-label": "Message to the square" }), canAnnounce ? (_jsx("button", { type: "button", className: announcing ? 'primary' : 'quiet', onClick: () => setAnnouncing((v) => !v), title: "Your one anonymous announcement", children: "Unsigned" })) : null, _jsx("button", { type: "button", onClick: say, disabled: !open || dead || !draft.trim(), children: "Say" })] })] }));
}
