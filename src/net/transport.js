/**
 * An in-memory transport pair. Used by the hotseat harness to run a whole
 * table in one tab, and by tests that want the real host loop without WebRTC.
 */
export function createLocalPair(code) {
    let joinCb = () => { };
    let leaveCb = () => { };
    let msgCb = () => { };
    const clients = new Map();
    let seq = 0;
    const host = {
        code,
        onJoin: (cb) => void (joinCb = cb),
        onLeave: (cb) => void (leaveCb = cb),
        onMessage: (cb) => void (msgCb = cb),
        send: (connId, msg) => clients.get(connId)?.(msg),
        broadcast: (msg) => clients.forEach((fn) => fn(msg)),
        close: () => clients.clear(),
    };
    const connect = () => {
        const id = `local-${++seq}`;
        let onMsg = () => { };
        let onClose = () => { };
        clients.set(id, (m) => onMsg(m));
        // Let the caller attach handlers before the host starts talking.
        queueMicrotask(() => joinCb(id));
        return {
            send: (msg) => queueMicrotask(() => msgCb(id, msg)),
            onMessage: (cb) => void (onMsg = cb),
            onClose: (cb) => void (onClose = cb),
            close: () => {
                clients.delete(id);
                leaveCb(id);
                onClose('closed');
            },
        };
    };
    return { host, connect };
}
