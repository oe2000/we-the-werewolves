import { describe, expect, it } from 'vitest';
import { applyCommand } from './engine';
import { mustFind } from './helpers';
import { checkLetter, grantLetters, sendLetter, visibleLetters } from './letters';
import { canAct } from './resolve/order';
import { alive, nextDay, runNight, table, whispers } from './testkit';
const FILL = ['seer', 'duke', 'spy', 'hunter', 'doctor', 'magician'];
describe('the letter economy', () => {
    it('starts at three, draws one a round and never passes the cap', () => {
        const s = table(['werewolf', ...FILL]);
        const me = mustFind(s, 'p1');
        expect(me.letters).toBe(3);
        s.phase = 'day';
        sendLetter(s, 'p1', { to: 'p2', text: 'hello' });
        expect(me.letters).toBe(2);
        grantLetters(s);
        expect(me.letters).toBe(3);
        grantLetters(s);
        expect(me.letters).toBe(3); // capped at the starting allowance
    });
    it('refuses a letter once the purse is empty', () => {
        const s = table(['werewolf', ...FILL]);
        s.phase = 'day';
        const me = mustFind(s, 'p1');
        me.letters = 0;
        const res = checkLetter(s, 'p1', { to: 'p2', text: 'hi' });
        expect(res.ok).toBe(false);
    });
    it('lets the Lovers write freely', () => {
        const s = table(['werewolf', 'lovers', 'lovers', 'duke', 'spy', 'hunter', 'doctor']);
        s.phase = 'day';
        const a = mustFind(s, 'p1');
        sendLetter(s, 'p1', { to: 'p2', text: 'mine' });
        sendLetter(s, 'p1', { to: 'p2', text: 'still mine' });
        sendLetter(s, 'p1', { to: 'p2', text: 'always' });
        sendLetter(s, 'p1', { to: 'p2', text: 'forever' });
        expect(a.letters).toBe(3);
    });
    it('carries letters only by day or afternoon', () => {
        const s = table(['werewolf', ...FILL]);
        s.phase = 'night';
        expect(checkLetter(s, 'p1', { to: 'p2', text: 'hi' }).ok).toBe(false);
        s.phase = 'afternoon';
        expect(checkLetter(s, 'p1', { to: 'p2', text: 'hi' }).ok).toBe(true);
    });
});
describe('the Queen', () => {
    it('compels a reply before the receiver may write to anyone else', () => {
        const s = table(['queen', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        s.phase = 'day';
        sendLetter(s, 'p0', { to: 'p2', text: 'Attend me.' });
        expect(mustFind(s, 'p2').queenDebtTo).toBe('p0');
        const blocked = checkLetter(s, 'p2', { to: 'p3', text: 'psst' });
        expect(blocked.ok).toBe(false);
        if (!blocked.ok)
            expect(blocked.reason).toMatch(/owe the Queen/);
        sendLetter(s, 'p2', { to: 'p0', text: 'Your Majesty.' });
        expect(mustFind(s, 'p2').queenDebtTo).toBe(null);
        expect(mustFind(s, 'p2').letters).toBe(2);
        expect(checkLetter(s, 'p2', { to: 'p3', text: 'psst' }).ok).toBe(true);
    });
});
describe('the Fraudster', () => {
    it('signs another name, and only the Fraudster may', () => {
        const s = table(['fraudster', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        s.phase = 'day';
        expect(sendLetter(s, 'p0', { to: 'p2', text: 'trust me', forgeAs: 'p3' }).ok).toBe(true);
        expect(sendLetter(s, 'p4', { to: 'p2', text: 'me too', forgeAs: 'p3' }).ok).toBe(false);
        const inbox = visibleLetters(s, 'p2');
        expect(inbox).toHaveLength(1);
        expect(inbox[0].fromName).toBe('D'); // seat p3
        const outbox = visibleLetters(s, 'p0');
        expect(outbox[0].fromName).toBe('A'); // the writer sees the truth
    });
});
describe('the Spy', () => {
    it('reads the post of whoever is shadowed, from that round on', () => {
        const s = table(['spy', 'werewolf', 'seer', 'duke', 'hunter', 'doctor', 'magician']);
        s.phase = 'day';
        sendLetter(s, 'p2', { to: 'p3', text: 'before the tap' });
        runNight(s, { p0: { targets: ['p2'] } });
        expect(mustFind(s, 'p0').spyTarget).toBe('p2');
        nextDay(s);
        sendLetter(s, 'p2', { to: 'p3', text: 'after the tap' });
        sendLetter(s, 'p4', { to: 'p5', text: 'none of your business' });
        const seen = visibleLetters(s, 'p0').map((l) => l.text);
        expect(seen).toContain('after the tap');
        expect(seen).not.toContain('before the tap');
        expect(seen).not.toContain('none of your business');
    });
    it('may address the square once, anonymously', () => {
        const s = table(['spy', 'werewolf', 'seer', 'duke', 'hunter', 'doctor', 'magician']);
        s.phase = 'day';
        expect(applyCommand(s, 'p0', { t: 'announce', text: 'B is the wolf' }).ok).toBe(true);
        expect(applyCommand(s, 'p0', { t: 'announce', text: 'again' }).ok).toBe(false);
        const msg = s.chat.at(-1);
        expect(msg.anonymous).toBe(true);
        expect(msg.authorId).toBe(null);
    });
});
describe('the Blackmailer', () => {
    const marked = () => {
        const s = table(['blackmailer', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p2'] } });
        expect(mustFind(s, 'p2').blackmail?.diesInRound).toBe(2);
        nextDay(s);
        expect(whispers(s, 'p2')).toMatch(/Reveal your role in a letter/);
        return s;
    };
    it('is paid off by a revealing letter to a wolf', () => {
        const s = marked();
        const res = sendLetter(s, 'p2', { to: 'p1', text: 'I am the Seer', revealRole: true });
        expect(res.ok).toBe(true);
        expect(mustFind(s, 'p2').blackmail?.satisfied).toBe(true);
        expect(whispers(s, 'p1')).toMatch(/C is The Seer/);
        runNight(s, {});
        expect(alive(s, 'p2')).toBe(true);
    });
    it('is not paid off by revealing to a villager', () => {
        const s = marked();
        sendLetter(s, 'p2', { to: 'p3', text: 'I am the Seer', revealRole: true });
        expect(mustFind(s, 'p2').blackmail?.satisfied).toBe(false);
        runNight(s, {});
        expect(alive(s, 'p2')).toBe(false);
        expect(mustFind(s, 'p2').deathSource).toBe('blackmail');
    });
    it('kills the silent mark, but a Doctor can still save them', () => {
        const s = marked();
        runNight(s, { p6: { targets: ['p2'] } });
        expect(alive(s, 'p2')).toBe(true);
    });
    it('cannot mark on an even round', () => {
        const s = marked();
        expect(canAct(s, mustFind(s, 'p0'))).toBe(false);
        runNight(s, {});
        nextDay(s);
        expect(s.round).toBe(3);
        expect(canAct(s, mustFind(s, 'p0'))).toBe(true);
    });
    it('only offers the reveal option to a marked player', () => {
        const s = table(['blackmailer', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        s.phase = 'day';
        const res = checkLetter(s, 'p2', { to: 'p1', text: 'hi', revealRole: true });
        expect(res.ok).toBe(false);
    });
});
