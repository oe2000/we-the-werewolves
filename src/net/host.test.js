import { describe, expect, it, vi } from 'vitest';
import { GameClient } from './client';
import { GameHost } from './host';
import { createLocalPair } from './transport';
const settle = async (times = 6) => {
    for (let i = 0; i < times; i++)
        await Promise.resolve();
};
async function tableOf(playerCount) {
    const pair = createLocalPair('HOTST');
    const host = new GameHost({
        transport: pair.host,
        hostName: 'Mara',
        hostSecret: 'secret-host',
        tickMs: 100000,
    });
    const clients = [];
    for (let i = 1; i < playerCount; i++) {
        clients.push(new GameClient({ transport: pair.connect(), name: `P${i}`, secret: `secret-${i}` }));
    }
    await settle();
    return { host, clients, pair };
}
describe('the host loop', () => {
    it('seats everyone who joins', async () => {
        const { host, clients } = await tableOf(9);
        const snap = host.snapshot();
        expect(snap.kind).toBe('lobby');
        if (snap.kind !== 'lobby')
            return;
        expect(snap.lobby.seats).toHaveLength(9);
        expect(snap.lobby.playingCount).toBe(9);
        expect(clients.every((c) => c.playerId !== null)).toBe(true);
        host.dispose();
    });
    it('pushes a lobby view to every client', async () => {
        const { host, clients } = await tableOf(6);
        for (const c of clients) {
            expect(c.snapshot?.kind).toBe('lobby');
            if (c.snapshot?.kind === 'lobby')
                expect(c.snapshot.lobby.seats).toHaveLength(6);
        }
        host.dispose();
    });
    it('suggests a wolf count that tracks the table size', async () => {
        const { host } = await tableOf(12);
        const snap = host.snapshot();
        if (snap.kind !== 'lobby')
            throw new Error('expected lobby');
        expect(snap.lobby.settings.wolfCount).toBe(3);
        expect(snap.lobby.settings.neutralCount).toBe(2);
        host.dispose();
    });
    it('refuses lobby changes from anyone but the host', async () => {
        const { host, clients } = await tableOf(6);
        clients[0].lobbyAction({ a: 'start' });
        await settle();
        expect(clients[0].error).toMatch(/Only the host/);
        expect(host.snapshot().kind).toBe('lobby');
        host.dispose();
    });
    it('deals the game and never leaks another player’s role', async () => {
        const { host, clients } = await tableOf(8);
        expect(host.lobbyAction({ a: 'start' }).ok).toBe(true);
        await settle();
        const snap = host.snapshot();
        expect(snap.kind).toBe('game');
        for (const c of clients) {
            expect(c.snapshot?.kind).toBe('game');
            if (c.snapshot?.kind !== 'game')
                continue;
            const view = c.snapshot.view;
            expect(view.you).toBeTruthy();
            // The only role on the table you can name is your own, unless a role
            // granted you that knowledge.
            for (const p of view.players) {
                if (p.id === view.you.id)
                    continue;
                if (p.role !== null)
                    expect(p.tag).toBeTruthy();
            }
            // Nothing in the payload carries the full state.
            expect(JSON.stringify(view)).not.toContain('"secret"');
        }
        host.dispose();
    });
    it('lets a client act and advances when all are ready', async () => {
        const { host, clients } = await tableOf(6);
        host.lobbyAction({ a: 'start' });
        await settle();
        host.command({ t: 'lockIn', locked: true });
        for (const c of clients)
            c.send({ t: 'lockIn', locked: true });
        await settle();
        const snap = host.snapshot();
        if (snap.kind !== 'game')
            throw new Error('expected game');
        expect(snap.view.phase).toBe('day');
        host.dispose();
    });
    it('reclaims a seat when a player rejoins with the same secret', async () => {
        const pair = createLocalPair('HOTST');
        const host = new GameHost({
            transport: pair.host,
            hostName: 'Mara',
            hostSecret: 'secret-host',
            tickMs: 100000,
        });
        const first = new GameClient({ transport: pair.connect(), name: 'Ilya', secret: 'abc' });
        for (let i = 2; i < 6; i++)
            new GameClient({ transport: pair.connect(), name: `P${i}`, secret: `s${i}` });
        await settle();
        const seatId = first.playerId;
        host.lobbyAction({ a: 'start' });
        await settle();
        first.dispose();
        await settle();
        const again = new GameClient({ transport: pair.connect(), name: 'Ilya', secret: 'abc' });
        await settle();
        expect(again.playerId).toBe(seatId);
        expect(again.snapshot?.kind).toBe('game');
        host.dispose();
    });
    it('turns away a stranger once the game has begun', async () => {
        const { host, pair } = await tableOf(6);
        host.lobbyAction({ a: 'start' });
        await settle();
        const latecomer = new GameClient({ transport: pair.connect(), name: 'Late', secret: 'zzz' });
        await settle();
        expect(latecomer.status).toBe('rejected');
        expect(latecomer.rejection).toMatch(/already under way/);
        host.dispose();
    });
    it('turns away a seat with no name rather than inventing one', async () => {
        const { host, pair } = await tableOf(4);
        const nameless = new GameClient({ transport: pair.connect(), name: '   ', secret: 'blank' });
        await settle();
        expect(nameless.status).toBe('rejected');
        expect(nameless.rejection).toMatch(/name/i);
        const snap = host.snapshot();
        if (snap.kind !== 'lobby')
            throw new Error('expected lobby');
        expect(snap.lobby.seats).toHaveLength(4);
        expect(snap.lobby.seats.map((s) => s.name)).not.toContain('Stranger');
        host.dispose();
    });
    it('refuses to open a table without a host name', () => {
        const pair = createLocalPair('HOTST');
        expect(() => new GameHost({ transport: pair.host, hostName: '  ', hostSecret: 's', tickMs: 100000 })).toThrow(/name/i);
    });
    it('suffixes a duplicate name instead of renaming the player', async () => {
        const { host, pair } = await tableOf(3);
        new GameClient({ transport: pair.connect(), name: 'Mara', secret: 'dup' });
        await settle();
        const snap = host.snapshot();
        if (snap.kind !== 'lobby')
            throw new Error('expected lobby');
        expect(snap.lobby.seats.map((s) => s.name)).toEqual(['Mara', 'P1', 'P2', 'Mara 2']);
        host.dispose();
    });
    it('runs the phase clock', async () => {
        vi.useFakeTimers();
        const pair = createLocalPair('HOTST');
        const host = new GameHost({
            transport: pair.host,
            hostName: 'Mara',
            hostSecret: 'secret-host',
            tickMs: 200,
        });
        for (let i = 1; i < 6; i++)
            new GameClient({ transport: pair.connect(), name: `P${i}`, secret: `s${i}` });
        await vi.advanceTimersByTimeAsync(10);
        host.lobbyAction({ a: 'setSettings', patch: { daySeconds: 30 } });
        host.lobbyAction({ a: 'start' });
        await vi.advanceTimersByTimeAsync(10);
        const phase = () => {
            const s = host.snapshot();
            return s.kind === 'game' ? s.view.phase : 'lobby';
        };
        expect(phase()).toBe('reveal');
        await vi.advanceTimersByTimeAsync(46_000);
        expect(phase()).toBe('day');
        host.dispose();
        vi.useRealTimers();
    });
});
