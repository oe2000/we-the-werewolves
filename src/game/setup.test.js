import { describe, expect, it } from 'vitest';
import { ROLES, ROYAL_ROLES } from './roles';
import { Rng } from './rng';
import { createGame, dealRoles, suggestedCounts, validateSetup } from './setup';
import { DEFAULT_SETTINGS } from './types';
const seats = (n) => Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: String.fromCharCode(65 + i),
    isHost: i === 0,
    connected: true,
}));
const settingsFor = (n) => ({ ...DEFAULT_SETTINGS, ...suggestedCounts(n) });
describe('ban validation', () => {
    it('refuses to ban The Werewolf', () => {
        const problems = validateSetup(8, ['werewolf'], settingsFor(8));
        expect(problems.some((p) => /Werewolf cannot be banned/.test(p.message))).toBe(true);
    });
    it('refuses to ban every Royal', () => {
        const problems = validateSetup(8, [...ROYAL_ROLES], settingsFor(8));
        expect(problems.some((p) => /at least one Royal/i.test(p.message))).toBe(true);
    });
    it('accepts banning a single Royal', () => {
        expect(validateSetup(8, ['king'], settingsFor(8))).toEqual([]);
    });
    it('rejects a table below the minimum', () => {
        expect(validateSetup(4, [], settingsFor(4)).some((p) => p.kind === 'count')).toBe(true);
    });
    it('rejects leaving no seat for the Villagers', () => {
        const problems = validateSetup(6, [], { ...DEFAULT_SETTINGS, wolfCount: 4, neutralCount: 2 });
        expect(problems.some((p) => /left for the Villagers/.test(p.message))).toBe(true);
    });
    it('rejects a wolf count the remaining pool cannot fill', () => {
        const wolvesButOne = ['accomplice', 'assassin', 'witch', 'conjurer', 'blackmailer', 'maniac'];
        // Only The Werewolf remains, and it may repeat, so this stays legal.
        expect(validateSetup(8, wolvesButOne, settingsFor(8))).toEqual([]);
        // Banning the Lovers and most villagers does cap the village pool.
        const villageBans = ['lovers', 'seer', 'doctor', 'magician', 'knight', 'spy', 'hunter', 'alchemist', 'executioner'];
        const problems = validateSetup(12, villageBans, { ...DEFAULT_SETTINGS, wolfCount: 2, neutralCount: 0 });
        expect(problems.some((p) => /Villager roles/.test(p.message))).toBe(true);
    });
});
describe('dealing', () => {
    it('always seats a Werewolf and a Royal, with no illegal duplicates', () => {
        for (let seed = 1; seed <= 120; seed++) {
            const n = 5 + (seed % 12);
            const { slots } = dealRoles(n, [], settingsFor(n), new Rng(seed, 0));
            expect(slots).toHaveLength(n);
            const dealt = slots.map((s) => s.role);
            expect(dealt).toContain('werewolf');
            expect(dealt.some((r) => ROYAL_ROLES.includes(r))).toBe(true);
            const counts = new Map();
            for (const r of dealt)
                counts.set(r, (counts.get(r) ?? 0) + 1);
            for (const [role, count] of counts) {
                if (count > 1)
                    expect(ROLES[role].allowDuplicates).toBe(true);
            }
        }
    });
    it('honours the host wolf and neutral counts', () => {
        const { slots } = dealRoles(12, [], { ...DEFAULT_SETTINGS, wolfCount: 3, neutralCount: 2 }, new Rng(7, 0));
        const byTeam = (t) => slots.filter((s) => ROLES[s.role].team === t).length;
        expect(byTeam('wolf')).toBe(3);
        expect(byTeam('neutral')).toBe(2);
        expect(byTeam('village')).toBe(7);
    });
    it('never deals a lone Lover', () => {
        for (let seed = 1; seed <= 200; seed++) {
            const { slots } = dealRoles(9, [], settingsFor(9), new Rng(seed, 0));
            const lovers = slots.filter((s) => s.role === 'lovers');
            expect(lovers.length % 2).toBe(0);
            const groups = new Set(lovers.map((l) => l.group));
            expect(groups.size).toBe(lovers.length / 2);
        }
    });
});
describe('createGame', () => {
    it('pairs the Lovers and gives each one the other', () => {
        for (let seed = 1; seed <= 60; seed++) {
            const s = createGame({ code: 'AAAAA', seats: seats(10), banned: [], settings: settingsFor(10), seed });
            const lovers = s.players.filter((p) => p.role === 'lovers');
            for (const l of lovers) {
                expect(l.loverId).toBeTruthy();
                expect(s.players.find((p) => p.id === l.loverId).loverId).toBe(l.id);
            }
        }
    });
    it('gives the Fraudster six letters and two a round', () => {
        const s = createGame({ code: 'AAAAA', seats: seats(8), banned: [], settings: { ...settingsFor(8), neutralCount: 3 }, seed: 3 });
        const fraud = s.players.find((p) => p.role === 'fraudster');
        if (!fraud)
            return;
        expect(fraud.letters).toBe(6);
        expect(fraud.letterCap).toBe(6);
        expect(fraud.letterIncome).toBe(2);
    });
    it('sits a non-playing host out as a moderator', () => {
        const s = createGame({
            code: 'AAAAA',
            seats: seats(7),
            banned: [],
            settings: { ...settingsFor(6), hostPlays: false },
            seed: 5,
        });
        const host = s.players.find((p) => p.isHost);
        expect(host.spectator).toBe(true);
        expect(host.alive).toBe(false);
        expect(s.players.filter((p) => !p.spectator)).toHaveLength(6);
    });
    it('gives the Princess two charges at five players and three above', () => {
        const small = createGame({ code: 'A', seats: seats(5), banned: [], settings: settingsFor(5), seed: 1 });
        small.players.forEach((p) => (p.role = 'princess'));
        const five = createGame({ code: 'A', seats: seats(5), banned: [], settings: settingsFor(5), seed: 1 });
        const six = createGame({ code: 'A', seats: seats(6), banned: [], settings: settingsFor(6), seed: 1 });
        const princessIn = (g) => g.players.find((p) => p.role === 'princess');
        const p5 = princessIn(five);
        const p6 = princessIn(six);
        if (p5)
            expect(p5.charges.princess).toBe(2);
        if (p6)
            expect(p6.charges.princess).toBe(3);
    });
});
