import Peer from 'peerjs';
import { newCode, peerIdFor } from './code';
const PEER_OPTIONS = { debug: 1 };
/**
 * Register a lobby code with the public PeerJS broker and accept spokes.
 * Retries with a fresh code if the id is already taken.
 */
export function createPeerHost(maxAttempts = 6) {
    return new Promise((resolve, reject) => {
        let attempts = 0;
        const attempt = () => {
            attempts += 1;
            const code = newCode();
            const peer = new Peer(peerIdFor(code), PEER_OPTIONS);
            let opened = false;
            peer.on('open', () => {
                opened = true;
                resolve(buildHostTransport(peer, code));
            });
            peer.on('error', (err) => {
                if (opened)
                    return;
                peer.destroy();
                if (err.type === 'unavailable-id' && attempts < maxAttempts)
                    attempt();
                else
                    reject(new Error(describePeerError(err)));
            });
        };
        attempt();
    });
}
function buildHostTransport(peer, code) {
    const conns = new Map();
    let joinCb = null;
    let leaveCb = null;
    let msgCb = null;
    // Buffer anything that lands before the GameHost attaches its handlers.
    //
    // The gate is onMessage alone: joining is driven by the client's `join`
    // message, so a host that never registers onJoin is perfectly normal. An
    // earlier version also required joinCb here, which meant the buffer was
    // never drained and every real connection hung after the data channel
    // opened — invisible to the in-memory transport, fatal over WebRTC.
    const pending = [];
    const run = (fn) => {
        if (msgCb)
            fn();
        else
            pending.push(fn);
    };
    const drain = () => {
        if (!msgCb)
            return;
        while (pending.length)
            pending.shift()();
    };
    peer.on('connection', (conn) => {
        conns.set(conn.peer, conn);
        conn.on('open', () => run(() => joinCb?.(conn.peer)));
        conn.on('data', (data) => run(() => msgCb?.(conn.peer, data)));
        const drop = () => {
            conns.delete(conn.peer);
            run(() => leaveCb?.(conn.peer));
        };
        conn.on('close', drop);
        conn.on('error', drop);
    });
    return {
        code,
        onJoin: (cb) => {
            joinCb = cb;
            drain();
        },
        onLeave: (cb) => {
            leaveCb = cb;
            drain();
        },
        onMessage: (cb) => {
            msgCb = cb;
            drain();
        },
        send: (connId, msg) => {
            const conn = conns.get(connId);
            if (conn?.open)
                conn.send(msg);
        },
        broadcast: (msg) => {
            for (const conn of conns.values())
                if (conn.open)
                    conn.send(msg);
        },
        close: () => {
            for (const conn of conns.values())
                conn.close();
            conns.clear();
            peer.destroy();
        },
    };
}
/** Dial a host by lobby code. */
export function connectPeerClient(code, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
        const peer = new Peer(PEER_OPTIONS);
        let settled = false;
        const timer = setTimeout(() => {
            if (settled)
                return;
            settled = true;
            peer.destroy();
            reject(new Error('The host did not answer. Check the code and that their tab is still open.'));
        }, timeoutMs);
        const finish = (fn) => {
            if (settled)
                return;
            settled = true;
            clearTimeout(timer);
            fn();
        };
        peer.on('open', () => {
            const conn = peer.connect(peerIdFor(code), { reliable: true });
            let msgCb = null;
            let closeCb = null;
            const queued = [];
            conn.on('data', (data) => {
                const msg = data;
                if (msgCb)
                    msgCb(msg);
                else
                    queued.push(msg);
            });
            conn.on('close', () => closeCb?.('The host closed the game.'));
            conn.on('error', (err) => closeCb?.(describePeerError(err)));
            conn.on('open', () => finish(() => resolve({
                send: (msg) => {
                    if (conn.open)
                        conn.send(msg);
                },
                onMessage: (cb) => {
                    msgCb = cb;
                    while (queued.length)
                        cb(queued.shift());
                },
                onClose: (cb) => void (closeCb = cb),
                close: () => {
                    conn.close();
                    peer.destroy();
                },
            })));
        });
        peer.on('error', (err) => {
            finish(() => {
                peer.destroy();
                reject(new Error(describePeerError(err)));
            });
        });
    });
}
function describePeerError(err) {
    switch (err.type) {
        case 'peer-unavailable':
            return 'No game is listening on that code.';
        case 'unavailable-id':
            return 'That lobby code is already in use.';
        case 'browser-incompatible':
            return 'This browser cannot do WebRTC.';
        case 'network':
        case 'server-error':
            return 'Could not reach the matchmaking server. Check your connection.';
        case 'webrtc':
            return 'The peer connection failed — a firewall or VPN may be blocking it.';
        default:
            return err.message || 'The connection failed.';
    }
}
