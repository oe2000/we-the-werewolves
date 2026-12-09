/** A spoke: sends commands, renders whatever redacted view comes back. */
export class GameClient {
    playerId = null;
    code = null;
    status = 'connecting';
    /** Last transient refusal, e.g. "You have no letters left." */
    error = null;
    rejection = null;
    snapshot = null;
    transport;
    subs = new Set();
    _version = 0;
    /** Bumped on every change, so a late subscriber can tell it missed one. */
    get version() {
        return this._version;
    }
    constructor(opts) {
        this.transport = opts.transport;
        this.transport.onMessage((msg) => this.receive(msg));
        this.transport.onClose((reason) => {
            if (this.status !== 'rejected') {
                this.status = 'closed';
                this.rejection = reason === 'closed' ? 'The connection to the host closed.' : reason;
            }
            this.emit();
        });
        this.transport.send({ t: 'join', name: opts.name, secret: opts.secret });
    }
    subscribe(cb) {
        this.subs.add(cb);
        return () => {
            this.subs.delete(cb);
        };
    }
    send(cmd) {
        this.error = null;
        this.post({ t: 'cmd', cmd });
    }
    lobbyAction(action) {
        this.post({ t: 'lobby', action });
    }
    clearError() {
        if (this.error === null)
            return;
        this.error = null;
        this.emit();
    }
    dispose() {
        this.transport.close();
        this.subs.clear();
    }
    post(msg) {
        if (this.status === 'rejected' || this.status === 'closed')
            return;
        this.transport.send(msg);
    }
    receive(msg) {
        switch (msg.t) {
            case 'welcome':
                this.playerId = msg.playerId;
                this.code = msg.code;
                this.status = 'joined';
                this.rejection = null;
                break;
            case 'lobby':
                this.snapshot = { kind: 'lobby', lobby: msg.lobby };
                break;
            case 'view':
                this.snapshot = { kind: 'game', view: msg.view };
                break;
            case 'error':
                this.error = msg.message;
                break;
            case 'rejected':
                this.status = 'rejected';
                this.rejection = msg.reason;
                break;
            case 'pong':
                return;
        }
        this.emit();
    }
    emit() {
        this._version += 1;
        for (const cb of this.subs)
            cb();
    }
}
