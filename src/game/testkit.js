/**
 * Helpers for the engine tests: build a table with exactly the roles a
 * scenario needs, then push it through a night.
 */
import { advance } from './engine';
import { mustFind } from './helpers';
import { mechanicalAbility } from './resolve/order';
import { applyRole, createGame } from './setup';
import { DEFAULT_SETTINGS } from './types';
/** A table whose seats hold exactly `roles`, in order, named A, B, C… */
export function table(roles, opts = {}) {
    const seats = roles.map((_, i) => ({
        id: `p${i}`,
        name: String.fromCharCode(65 + i),
        isHost: i === 0,
        connected: true,
    }));
    const settings = {
        ...DEFAULT_SETTINGS,
        wolfCount: 1,
        neutralCount: 0,
        ...opts.settings,
    };
    const s = createGame({
        code: 'TEST',
        seats,
        banned: [],
        settings,
        seed: opts.seed ?? 1,
    });
    // Overwrite the dealt roles with the scenario's exact line-up.
    roles.forEach((role, i) => {
        const p = s.players[i];
        p.loverId = null;
        applyRole(p, role, roles.length);
    });
    // Pair any Lovers in seat order.
    const lovers = s.players.filter((p) => p.role === 'lovers');
    for (let i = 0; i + 1 < lovers.length; i += 2) {
        lovers[i].loverId = lovers[i + 1].id;
        lovers[i + 1].loverId = lovers[i].id;
    }
    return s;
}
/** Queue the given afternoon actions and resolve the night. */
export function runNight(s, actions) {
    s.phase = 'afternoon';
    s.actions = {};
    for (const [id, spec] of Object.entries(actions)) {
        const p = mustFind(s, id);
        s.actions[id] = {
            playerId: id,
            targets: spec.targets ?? [],
            guess: spec.guess,
            chain: spec.chain,
            ability: mechanicalAbility(p),
        };
    }
    advance(s); // afternoon -> night, resolving everything
    return s;
}
/** Night -> next day, which lands any delayed deaths. */
export function nextDay(s) {
    advance(s);
    return s;
}
export const alive = (s, id) => mustFind(s, id).alive;
export const roleOf = (s, id) => mustFind(s, id).role;
export const whispers = (s, id) => (s.privateLog[id] ?? []).map((e) => e.text).join('\n');
export const publicText = (s) => s.publicLog.map((e) => e.text).join('\n');
/**
 * Some abilities roll dice. Scan seeds until the scenario produces the
 * outcome a test wants, so the assertion stays exact instead of flaky.
 */
export function findSeed(build, wanted, limit = 400) {
    for (let seed = 1; seed <= limit; seed++) {
        const s = build(seed);
        if (wanted(s))
            return s;
    }
    throw new Error('No seed produced the wanted outcome');
}
