import { jsx as _jsx } from "react/jsx-runtime";
import { Shell, phaseOf } from './ui/Shell';
import { Home } from './ui/screens/Home';
import { SessionProvider, useClientSession, useConnection, useHostSession, } from './ui/session';
import './ui/theme.css';
export default function App() {
    const lobbying = useConnection();
    switch (lobbying.connection.k) {
        case 'host':
            return _jsx(AsHost, { host: lobbying.connection.host, lobbying: lobbying });
        case 'guest':
            return _jsx(AsGuest, { client: lobbying.connection.client, lobbying: lobbying });
        default:
            return (_jsx("div", { className: "app", "data-phase": "night", children: _jsx(Home, { lobbying: lobbying }) }));
    }
}
function AsHost({ host, lobbying }) {
    return _jsx(Framed, { session: useHostSession(host), onLeave: lobbying.reset });
}
function AsGuest({ client, lobbying }) {
    return _jsx(Framed, { session: useClientSession(client), onLeave: lobbying.reset });
}
function Framed({ session, onLeave }) {
    return (_jsx(SessionProvider, { value: session, children: _jsx("div", { className: "app", "data-phase": phaseOf(session.snapshot), children: _jsx(Shell, { onLeave: onLeave }) }) }));
}
