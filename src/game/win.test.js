import { describe, expect, it } from 'vitest';
import { applyCommand, advance } from './engine';
import { mustFind } from './helpers';
import { evaluateWin } from './win';
import { nextDay, runNight, table } from './testkit';
describe('win conditions', () => {
    it('gives it to the Villagers once no wolf breathes', () => {
        const s = table(['werewolf', 'hunter', 'seer', 'duke', 'doctor']);
        runNight(s, { p1: { targets: ['p0'] } });
        expect(s.winner?.label).toBe('The Villagers');
        expect(s.phase).toBe('over');
    });
    it('gives it to the wolves at parity', () => {
        const s = table(['werewolf', 'werewolf', 'seer', 'duke', 'doctor']);
        runNight(s, { p0: { targets: ['p2'] } });
        expect(s.winner?.label).toBe('The Werewolves');
    });
    it('lets a living Fiend steal a Villager win outright', () => {
        const s = table(['werewolf', 'fiend', 'hunter', 'seer', 'duke']);
        runNight(s, { p2: { targets: ['p0'] } });
        expect(s.winner?.label).toBe('The Fiend');
        expect(s.winner?.winnerIds).toEqual(['p1']);
        expect(s.winner?.reason).toMatch(/would have won/);
    });
    it('lets a living Fiend steal a wolf win too', () => {
        const s = table(['werewolf', 'werewolf', 'fiend', 'seer', 'duke']);
        runNight(s, { p0: { targets: ['p3'] } });
        expect(s.winner?.label).toBe('The Fiend');
    });
    it('counts both Fiends as winners when only one survives', () => {
        const s = table(['werewolf', 'fiend', 'fiend', 'hunter', 'seer', 'duke']);
        mustFind(s, 'p2').alive = false;
        runNight(s, { p3: { targets: ['p0'] } });
        expect(s.winner?.label).toBe('The Fiend');
        expect(s.winner?.winnerIds.sort()).toEqual(['p1', 'p2']);
    });
    it('does not end the game while a wolf and a villager both stand', () => {
        const s = table(['werewolf', 'seer', 'duke', 'doctor', 'spy']);
        expect(evaluateWin(s)).toBe(null);
    });
    it('gives it to the plague when every living soul carries it', () => {
        const s = table(['werewolf', 'plagueVictim', 'seer', 'duke', 'doctor']);
        // The wolf kills the Plague Victim and is infected for it.
        runNight(s, { p0: { targets: ['p1'] } });
        expect(mustFind(s, 'p0').plagued).toBe(true);
        // Only the two plagued players are left standing.
        for (const id of ['p2', 'p3', 'p4'])
            mustFind(s, id).alive = false;
        expect(evaluateWin(s)?.label).toBe('The Plague');
    });
    it('declares nobody when the last soul dies', () => {
        const s = table(['werewolf', 'lovers', 'lovers', 'seer', 'duke']);
        for (const id of ['p0', 'p3', 'p4'])
            mustFind(s, id).alive = false;
        mustFind(s, 'p1').alive = false;
        mustFind(s, 'p2').alive = false;
        expect(evaluateWin(s)?.team).toBe('none');
    });
});
describe('the phase cycle', () => {
    it('runs day, afternoon, night and back to day', () => {
        const s = table(['werewolf', 'seer', 'duke', 'doctor', 'spy', 'hunter', 'magician']);
        expect(s.phase).toBe('reveal');
        advance(s);
        expect(s.phase).toBe('day');
        expect(s.round).toBe(1);
        advance(s);
        expect(s.phase).toBe('afternoon');
        advance(s);
        expect(s.phase).toBe('night');
        advance(s);
        expect(s.phase).toBe('day');
        expect(s.round).toBe(2);
    });
    it('grants a letter every round', () => {
        const s = table(['werewolf', 'seer', 'duke', 'doctor', 'spy', 'hunter', 'magician']);
        s.phase = 'day';
        applyCommand(s, 'p1', { t: 'letter', req: { to: 'p2', text: 'hi' } });
        applyCommand(s, 'p1', { t: 'letter', req: { to: 'p2', text: 'hi again' } });
        expect(mustFind(s, 'p1').letters).toBe(1);
        runNight(s, {});
        nextDay(s);
        expect(mustFind(s, 'p1').letters).toBe(2);
    });
    it('locks in and advances once everyone is ready', () => {
        const s = table(['werewolf', 'seer', 'duke', 'doctor', 'spy']);
        advance(s);
        expect(s.phase).toBe('day');
        for (const p of s.players)
            applyCommand(s, p.id, { t: 'lockIn', locked: true });
        expect(s.lockedIn).toHaveLength(5);
    });
});
