/**
 * Deterministic PRNG. The cursor lives on GameState, so a night resolution is
 * reproducible from (seed, cursor) and the host cannot reroll an outcome by
 * replaying it.
 */
export class Rng {
    seed;
    cursor;
    constructor(seed, cursor) {
        this.seed = seed;
        this.cursor = cursor;
    }
    /** Current cursor, to be written back onto the state. */
    get position() {
        return this.cursor;
    }
    next() {
        // mulberry32 over (seed + cursor)
        let t = (this.seed + 0x6d2b79f5 * ++this.cursor) >>> 0;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    /** Integer in [0, n). */
    int(n) {
        return Math.floor(this.next() * n);
    }
    pick(items) {
        if (items.length === 0)
            throw new Error('Rng.pick on empty list');
        return items[this.int(items.length)];
    }
    shuffle(items) {
        const out = items.slice();
        for (let i = out.length - 1; i > 0; i--) {
            const j = this.int(i + 1);
            [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
    }
    /** Chance of 1 in `n`. */
    oneIn(n) {
        return this.int(n) === 0;
    }
}
export const newSeed = () => Math.floor(Math.random() * 0xffffffff);
