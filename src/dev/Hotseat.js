import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { GameClient as Client } from '../net/client';
import { GameHost } from '../net/host';
import { createLocalPair } from '../net/transport';
import { Shell, phaseOf } from '../ui/Shell';
import { SessionProvider, useClientSession, useHostSession, useVersion, } from '../ui/session';
import '../ui/theme.css';
const NAMES = [
    'Mara',
    'Ilya',
    'Benedek',
    'Soraya',
    'Tobias',
    'Nerine',
    'Casimir',
    'Oleander',
    'Perpetua',
    'Grigor',
    'Saskia',
    'Vesper',
    'Lucien',
    'Ottoline',
    'Dmitri',
    'Halcyon',
];
/**
 * Every seat at one table, in one tab, over the in-memory transport. The
 * fastest way to walk a twenty-six-role game end to end on your own.
 */
export function Hotseat({ players }) {
    const [rig, setRig] = useState(null);
    const [who, setWho] = useState(0);
    useVersion(rig?.host ?? null);
    useEffect(() => {
        const pair = createLocalPair('HOTST');
        const host = new GameHost({
            transport: pair.host,
            hostName: NAMES[0],
            hostSecret: 'hotseat-host',
            tickMs: 400,
        });
        const clients = [];
        for (let i = 1; i < players; i++) {
            clients.push(new Client({
                transport: pair.connect(),
                name: NAMES[i % NAMES.length],
                secret: `hotseat-${i}`,
            }));
        }
        setRig({ host, clients });
        // Handy at the dev console while driving a scenario by hand.
        if (import.meta.env.DEV)
            Object.assign(window, { wtw: { host, clients } });
        return () => {
            for (const c of clients)
                c.dispose();
            host.dispose();
        };
    }, [players]);
    if (!rig)
        return _jsx("div", { className: "centered", children: "Setting the table\u2026" });
    const snapshot = rig.host.snapshot();
    const seats = snapshot.kind === 'lobby'
        ? snapshot.lobby.seats.map((s) => ({ id: s.id, name: s.name, alive: true, ready: false }))
        : snapshot.view.players
            .filter((p) => !p.spectator || p.isHost)
            .map((p) => ({
            id: p.id,
            name: p.name,
            alive: p.alive,
            ready: snapshot.view.lockedIn.includes(p.id),
        }));
    return (_jsxs("div", { className: "hotseat", children: [_jsxs("div", { className: "hotseat-bar", children: [_jsx("span", { className: "mark", children: "Hotseat" }), seats.map((seat, i) => (_jsxs("button", { type: "button", className: `hotseat-tab${i === who ? ' on' : ''}${seat.alive ? '' : ' dead'}`, onClick: () => setWho(i), children: [seat.name, seat.ready ? ' ✓' : ''] }, seat.id)))] }), _jsx("div", { className: "hotseat-stage", children: who === 0 ? (_jsx(HostSeat, { host: rig.host })) : (_jsx(GuestSeat, { client: rig.clients[who - 1] }, who)) })] }));
}
const HostSeat = ({ host }) => _jsx(Stage, { session: useHostSession(host) });
const GuestSeat = ({ client }) => _jsx(Stage, { session: useClientSession(client) });
function Stage({ session }) {
    return (_jsx(SessionProvider, { value: session, children: _jsx("div", { className: "app", "data-phase": phaseOf(session.snapshot), children: _jsx(Shell, { onLeave: () => location.reload() }) }) }));
}
