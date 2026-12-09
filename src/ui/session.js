import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, } from 'react';
import { GameClient } from '../net/client';
import { GameHost } from '../net/host';
import { mySecret } from '../net/code';
import { createPeerHost, connectPeerClient } from '../net/peer';
const SessionContext = createContext(null);
export const SessionProvider = ({ value, children, }) => _jsx(SessionContext.Provider, { value: value, children: children });
export function useSession() {
    const s = useContext(SessionContext);
    if (!s)
        throw new Error('useSession outside a SessionProvider');
    return s;
}
const NO_SUB = () => { };
/**
 * Track the host's or client's version counter rather than the snapshot
 * object. useSyncExternalStore re-reads after it subscribes, so a push that
 * lands before React attaches its listener is not lost — which it was when
 * this used a plain effect, leaving the lobby stuck showing one seat.
 */
export function useVersion(source) {
    return useSyncExternalStore(useCallback((cb) => (source ? source.subscribe(cb) : NO_SUB), [source]), () => source?.version ?? 0, () => 0);
}
export function useHostSession(host) {
    const version = useVersion(host);
    const [error, setError] = useState(null);
    return useMemo(() => ({
        snapshot: host ? host.snapshot() : null,
        isHost: true,
        youId: host?.hostId ?? null,
        code: host?.code ?? null,
        error,
        dead: null,
        send: (cmd) => {
            const res = host?.command(cmd);
            setError(res && !res.ok ? (res.error ?? 'Refused.') : null);
        },
        lobby: (action) => {
            const res = host?.lobbyAction(action);
            setError(res && !res.ok ? (res.error ?? 'Refused.') : null);
        },
        clearError: () => setError(null),
    }), 
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [host, version, error]);
}
export function useClientSession(client) {
    const version = useVersion(client);
    return useMemo(() => ({
        snapshot: client?.snapshot ?? null,
        isHost: false,
        youId: client?.playerId ?? null,
        code: client?.code ?? null,
        error: client?.error ?? null,
        dead: client && (client.status === 'rejected' || client.status === 'closed')
            ? (client.rejection ?? 'The connection closed.')
            : null,
        send: (cmd) => client?.send(cmd),
        lobby: (action) => client?.lobbyAction(action),
        clearError: () => client?.clearError(),
    }), 
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, version]);
}
export function useConnection() {
    const [connection, setConnection] = useState({ k: 'home' });
    const live = useRef(null);
    useEffect(() => () => {
        live.current?.dispose();
    }, []);
    const openTable = async (name) => {
        setConnection({ k: 'busy', what: 'Opening a table' });
        try {
            const transport = await createPeerHost();
            const host = new GameHost({ transport, hostName: name, hostSecret: mySecret() });
            live.current = host;
            setConnection({ k: 'host', host });
        }
        catch (err) {
            setConnection({ k: 'failed', message: err.message });
        }
    };
    const joinTable = async (code, name) => {
        setConnection({ k: 'busy', what: `Looking for ${code}` });
        try {
            const transport = await connectPeerClient(code);
            const client = new GameClient({ transport, name, secret: mySecret() });
            live.current = client;
            setConnection({ k: 'guest', client });
        }
        catch (err) {
            setConnection({ k: 'failed', message: err.message });
        }
    };
    const openLocalTable = (transport, name) => {
        const host = new GameHost({ transport, hostName: name, hostSecret: 'local-host', tickMs: 400 });
        live.current = host;
        setConnection({ k: 'host', host });
    };
    const joinLocal = (transport, name, secret) => new GameClient({ transport, name, secret });
    return {
        connection,
        openTable,
        joinTable,
        openLocalTable,
        joinLocal,
        reset: () => {
            live.current?.dispose();
            live.current = null;
            setConnection({ k: 'home' });
        },
    };
}
