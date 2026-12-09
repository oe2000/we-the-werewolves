import { describe, expect, it } from 'vitest';
import { applyCommand, advance } from './engine';
import { mustFind } from './helpers';
import { canAct } from './resolve/order';
import { alive, findSeed, nextDay, publicText, roleOf, runNight, table, whispers } from './testkit';
const FILLER = ['seer', 'duke', 'spy', 'hunter', 'doctor', 'magician', 'knight'];
describe('protection and redirection', () => {
    it('the Doctor pulls the wolf’s victim back', () => {
        const s = table(['werewolf', 'doctor', 'seer', 'duke', 'knight', 'spy', 'hunter']);
        runNight(s, { p0: { targets: ['p2'] }, p1: { targets: ['p2'] } });
        expect(alive(s, 'p2')).toBe(true);
        expect(whispers(s, 'p1')).toMatch(/You saved them/);
    });
    it('the Princess puts her chosen body in her place', () => {
        const s = table(['werewolf', 'princess', 'duke', 'seer', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p1'] }, p1: { targets: ['p3'] } });
        expect(alive(s, 'p1')).toBe(true);
        expect(alive(s, 'p3')).toBe(false);
        expect(mustFind(s, 'p1').charges.princess).toBe(2);
    });
    it('the Prince returns only if he watched the right person', () => {
        const right = table(['werewolf', 'prince', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(right, { p0: { targets: ['p1'] }, p1: { targets: ['p0'] } });
        expect(alive(right, 'p1')).toBe(true);
        const wrong = table(['werewolf', 'prince', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(wrong, { p0: { targets: ['p1'] }, p1: { targets: ['p2'] } });
        expect(alive(wrong, 'p1')).toBe(false);
    });
    it('a cursed Doctor saves no one, and two Witches curse each other anyway', () => {
        const s = table(['witch', 'witch', 'werewolf', 'doctor', 'seer', 'spy', 'hunter', 'duke']);
        runNight(s, {
            p0: { targets: ['p1'] },
            p1: { targets: ['p0'] },
            p2: { targets: ['p4'] },
            p3: { targets: ['p4'] },
        });
        expect(mustFind(s, 'p0').disabledInRound).toBe(1);
        expect(mustFind(s, 'p1').disabledInRound).toBe(1);
        const cursed = table(['witch', 'werewolf', 'doctor', 'seer', 'spy', 'hunter', 'duke', 'magician']);
        runNight(cursed, {
            p0: { targets: ['p2'] },
            p1: { targets: ['p3'] },
            p2: { targets: ['p3'] },
        });
        expect(alive(cursed, 'p3')).toBe(false);
    });
});
describe('the plague', () => {
    it('turns the killer instead of dying', () => {
        const s = table(['werewolf', 'plagueVictim', 'duke', 'seer', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(alive(s, 'p1')).toBe(true);
        expect(roleOf(s, 'p0')).toBe('plagueVictim');
        expect(mustFind(s, 'p0').plagued).toBe(true);
    });
    it('infects nobody when the village hangs them', () => {
        const s = table(['werewolf', 'plagueVictim', 'duke', 'seer', 'spy', 'hunter', 'doctor']);
        s.round = 2;
        s.phase = 'day';
        for (const id of ['p0', 'p2', 'p3', 'p4'])
            applyCommand(s, id, { t: 'vote', target: 'p1' });
        advance(s);
        expect(alive(s, 'p1')).toBe(false);
        expect(roleOf(s, 'p0')).toBe('werewolf');
    });
});
describe('the Knight', () => {
    it('returns once, and loses that return the moment royalty falls', () => {
        const s = table(['werewolf', 'knight', 'duke', 'seer', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(alive(s, 'p1')).toBe(true);
        expect(mustFind(s, 'p1').knightCharge).toBe(false);
        expect(whispers(s, 'p1')).toMatch(/face of your killer: A/);
        nextDay(s);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(alive(s, 'p1')).toBe(false);
    });
    it('is disarmed by a Royal death before his own', () => {
        const s = table(['werewolf', 'knight', 'duke', 'seer', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p2'] } });
        expect(alive(s, 'p2')).toBe(false);
        expect(mustFind(s, 'p1').knightCharge).toBe(false);
        nextDay(s);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(alive(s, 'p1')).toBe(false);
    });
});
describe('the Lovers', () => {
    it('die together, and no healer can stop the second', () => {
        const s = table(['werewolf', 'lovers', 'lovers', 'doctor', 'seer', 'spy', 'hunter']);
        expect(mustFind(s, 'p1').loverId).toBe('p2');
        runNight(s, { p0: { targets: ['p1'] }, p3: { targets: ['p2'] } });
        expect(alive(s, 'p1')).toBe(false);
        expect(alive(s, 'p2')).toBe(false);
        expect(publicText(s)).toMatch(/broken heart/);
    });
});
describe('the Assassin', () => {
    it('earns a double night on royal blood and is exposed by two commoners', () => {
        const s = table(['assassin', 'duke', 'seer', 'spy', 'hunter', 'doctor', 'magician', 'knight']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(alive(s, 'p1')).toBe(false);
        expect(mustFind(s, 'p0').assassin).toEqual({ targets: 2, blocked: false });
        nextDay(s);
        runNight(s, { p0: { targets: ['p2', 'p3'] } });
        expect(alive(s, 'p2')).toBe(false);
        expect(alive(s, 'p3')).toBe(false);
        expect(mustFind(s, 'p0').roleRevealed).toBe(true);
        expect(mustFind(s, 'p0').assassin).toEqual({ targets: 1, blocked: true });
    });
    it('must rest the night after killing a commoner', () => {
        const s = table(['assassin', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'magician']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(mustFind(s, 'p0').assassin.blocked).toBe(true);
        nextDay(s);
        expect(canAct(s, mustFind(s, 'p0'))).toBe(false);
        runNight(s, { p0: { targets: ['p2'] } });
        expect(alive(s, 'p2')).toBe(true);
        nextDay(s);
        expect(canAct(s, mustFind(s, 'p0'))).toBe(true);
    });
});
describe('the Conjurer', () => {
    const build = (seed) => {
        const s = table(['conjurer', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'magician'], { seed });
        return runNight(s, { p0: { targets: ['p1'] } });
    };
    it('can twist a target into a Fiend', () => {
        const s = findSeed(build, (g) => roleOf(g, 'p1') === 'fiend');
        expect(alive(s, 'p1')).toBe(true);
        expect(mustFind(s, 'p1').team).toBe('neutral');
    });
    it('can kill outright', () => {
        const s = findSeed(build, (g) => !alive(g, 'p1'));
        expect(mustFind(s, 'p1').deathSource).toBe('conjurer');
    });
    it('can do nothing at all', () => {
        const s = findSeed(build, (g) => alive(g, 'p1') && roleOf(g, 'p1') === 'seer');
        expect(whispers(s, 'p0')).toMatch(/broke harmlessly/);
    });
});
describe('the Fraudster', () => {
    it('flips the Seer’s draw from Woe to Weal', () => {
        const honest = table(['fraudster', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(honest, { p2: { targets: ['p1', 'p3', 'p4'] } });
        expect(whispers(honest, 'p2')).toMatch(/WOE/);
        const forged = table(['fraudster', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(forged, { p0: { targets: ['p1'] }, p2: { targets: ['p1', 'p3', 'p4'] } });
        expect(whispers(forged, 'p2')).toMatch(/WEAL/);
        expect(mustFind(forged, 'p1').disguisedAs).toBeTruthy();
        expect(mustFind(forged, 'p0').charges.fraudster).toBe(0);
    });
    it('makes the Hunter waste his bow on a disguised villager', () => {
        const s = table(['fraudster', 'hunter', 'seer', 'duke', 'spy', 'doctor', 'werewolf']);
        // Round 1: forge the Seer into a wolf-side role.
        runNight(s, { p0: { targets: ['p2'] } });
        nextDay(s);
        // Round 2: the Hunter shoots the "wolf" and is left waiting for a Werewolf to die.
        runNight(s, { p1: { targets: ['p2'] } });
        expect(alive(s, 'p2')).toBe(false);
        expect(mustFind(s, 'p1').hunterState).not.toBe('spent');
    });
});
describe('the Hunter', () => {
    it('spends his bow on an innocent', () => {
        const s = table(['hunter', 'seer', 'duke', 'spy', 'doctor', 'magician', 'werewolf']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(alive(s, 'p1')).toBe(false);
        expect(mustFind(s, 'p0').hunterState).toBe('spent');
    });
    it('waits for a Werewolf after shooting a lesser servant', () => {
        const s = table(['hunter', 'witch', 'werewolf', 'seer', 'duke', 'spy', 'doctor', 'magician']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(mustFind(s, 'p0').hunterState).toBe('awaitingWolfDeath');
        nextDay(s);
        runNight(s, { p0: { targets: ['p2'] } });
        expect(alive(s, 'p2')).toBe(true); // the bow is locked
        nextDay(s);
        // A Werewolf dies to the village instead.
        s.phase = 'day';
        for (const id of ['p0', 'p3', 'p4', 'p5'])
            applyCommand(s, id, { t: 'vote', target: 'p2' });
        advance(s);
        expect(alive(s, 'p2')).toBe(false);
        expect(mustFind(s, 'p0').hunterState).toBe('ready');
    });
    it('keeps his bow after a true Werewolf', () => {
        const s = table(['hunter', 'werewolf', 'seer', 'duke', 'spy', 'doctor', 'magician', 'knight']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(mustFind(s, 'p0').hunterState).toBe('ready');
    });
});
describe('the Maniac', () => {
    it('kills exactly the players he named correctly', () => {
        const roles = ['maniac', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'magician', 'knight', 'alchemist'];
        const s = table(roles);
        s.phase = 'afternoon';
        expect(applyCommand(s, 'p0', { t: 'maniacGuess', target: 'p1', guess: 'seer' }).ok).toBe(true);
        expect(applyCommand(s, 'p0', { t: 'maniacGuess', target: 'p2', guess: 'duke' }).ok).toBe(true);
        expect(applyCommand(s, 'p0', { t: 'maniacGuess', target: 'p3', guess: 'spy' }).ok).toBe(true);
        expect(applyCommand(s, 'p0', { t: 'maniacGuess', target: 'p4', guess: 'doctor' }).ok).toBe(true);
        // The chain is broken, so no fifth name.
        expect(applyCommand(s, 'p0', { t: 'maniacGuess', target: 'p5', guess: 'doctor' }).ok).toBe(false);
        advance(s);
        expect(alive(s, 'p1')).toBe(false);
        expect(alive(s, 'p2')).toBe(false);
        expect(alive(s, 'p3')).toBe(false);
        expect(alive(s, 'p4')).toBe(true);
        expect(mustFind(s, 'p0').charges.maniac).toBe(0);
    });
    it('does not know his own pack and can butcher a Werewolf', () => {
        const s = table(['maniac', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'knight']);
        s.phase = 'afternoon';
        applyCommand(s, 'p0', { t: 'maniacGuess', target: 'p1', guess: 'werewolf' });
        advance(s);
        expect(alive(s, 'p1')).toBe(false);
        expect(mustFind(s, 'p1').deathSource).toBe('maniac');
    });
    it('wastes the night on a first wrong guess', () => {
        const s = table(['maniac', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'magician']);
        s.phase = 'afternoon';
        applyCommand(s, 'p0', { t: 'maniacGuess', target: 'p1', guess: 'doctor' });
        advance(s);
        expect(alive(s, 'p1')).toBe(true);
        expect(whispers(s, 'p0')).toMatch(/wasted/);
    });
});
describe('the Accomplice', () => {
    it('joins the pack by naming every Werewolf', () => {
        const s = table(['accomplice', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(roleOf(s, 'p0')).toBe('werewolf');
    });
    it('stays out when a name is wrong', () => {
        const s = table(['accomplice', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p2'] } });
        expect(roleOf(s, 'p0')).toBe('accomplice');
        expect(whispers(s, 'p0')).toMatch(/stays closed/);
    });
    it('must name as many as there are Werewolves', () => {
        const s = table(['accomplice', 'werewolf', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'magician']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(roleOf(s, 'p0')).toBe('accomplice');
        expect(whispers(s, 'p0')).toMatch(/not name enough/);
    });
});
describe('the Executioner', () => {
    it('is exposed by executing an innocent', () => {
        const s = table(['executioner', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p2'] } });
        expect(alive(s, 'p2')).toBe(false);
        expect(mustFind(s, 'p0').roleRevealed).toBe(true);
        expect(publicText(s)).toMatch(/execution was an innocent one/);
    });
    it('stays secret after executing a wolf', () => {
        const s = table(['executioner', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'knight']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(mustFind(s, 'p0').roleRevealed).toBe(false);
    });
});
describe('the King', () => {
    it('takes a villager’s power and shows his face', () => {
        const s = table(['king', 'doctor', 'werewolf', 'seer', 'duke', 'spy', 'hunter']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(mustFind(s, 'p0').stolenAbility).toBe('doctor');
        expect(mustFind(s, 'p0').roleRevealed).toBe(true);
        expect(alive(s, 'p0')).toBe(true);
        // The stolen power works the next night.
        nextDay(s);
        runNight(s, { p0: { targets: ['p3'] }, p2: { targets: ['p3'] } });
        expect(alive(s, 'p3')).toBe(true);
    });
    it('is struck down for reaching at a wolf', () => {
        const s = table(['king', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'knight']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(alive(s, 'p0')).toBe(false);
        expect(mustFind(s, 'p0').deathSource).toBe('king');
    });
});
describe('the Witch Doctor', () => {
    it('kills the following day and only then learns what it is', () => {
        const s = table(['witchDoctor', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p2'] } });
        expect(alive(s, 'p2')).toBe(true);
        expect(whispers(s, 'p0')).toMatch(/watched over/);
        expect(mustFind(s, 'p0').witchDoctorAwakened).toBe(false);
        nextDay(s);
        expect(alive(s, 'p2')).toBe(false);
        expect(mustFind(s, 'p2').deathSource).toBe('witchDoctor');
        expect(mustFind(s, 'p0').witchDoctorAwakened).toBe(true);
        expect(whispers(s, 'p0')).toMatch(/never a healer/);
    });
    it('reads as the Doctor to a Magician until it wakes', () => {
        const s = table(['witchDoctor', 'magician', 'werewolf', 'seer', 'duke', 'spy', 'hunter']);
        runNight(s, { p1: { targets: ['p0'], guess: 'doctor' } });
        expect(whispers(s, 'p1')).toMatch(/Confirmed/);
    });
});
describe('transformations', () => {
    it('the Jester takes a role and its team', () => {
        const s = table(['jester', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor', 'knight']);
        runNight(s, { p0: { targets: ['p1'] } });
        expect(roleOf(s, 'p0')).toBe('werewolf');
        expect(mustFind(s, 'p0').team).toBe('wolf');
    });
    it('the Alchemist can transmute himself', () => {
        const s = table(['alchemist', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p0'] } });
        expect(roleOf(s, 'p0')).not.toBe('alchemist');
        expect(mustFind(s, 'p0').charges.alchemist).toBe(0);
    });
});
describe('the Seer and the Magician', () => {
    it('draws Woe when any of the three runs with the wolves', () => {
        const s = table(['seer', 'werewolf', 'duke', 'spy', 'hunter', 'doctor', 'magician']);
        runNight(s, { p0: { targets: ['p1', 'p2', 'p3'] } });
        expect(whispers(s, 'p0')).toMatch(/WOE/);
    });
    it('reads the Accomplice as a Villager', () => {
        const s = table(['seer', 'accomplice', 'werewolf', 'duke', 'spy', 'hunter', 'doctor', 'magician']);
        runNight(s, { p0: { targets: ['p1', 'p3', 'p4'] } });
        expect(whispers(s, 'p0')).toMatch(/WEAL/);
    });
    it('tells the Magician nothing on a wrong guess', () => {
        const s = table(['magician', 'werewolf', 'seer', 'duke', 'spy', 'hunter', 'doctor']);
        runNight(s, { p0: { targets: ['p1'], guess: 'doctor' } });
        expect(whispers(s, 'p0')).toMatch(/came back empty/);
    });
});
describe('the day vote', () => {
    it('counts the Duke three times', () => {
        const s = table(['duke', 'werewolf', 'seer', 'spy', 'hunter', 'doctor', 'magician']);
        s.round = 2;
        s.phase = 'day';
        applyCommand(s, 'p0', { t: 'vote', target: 'p2' });
        applyCommand(s, 'p1', { t: 'vote', target: 'p3' });
        applyCommand(s, 'p4', { t: 'vote', target: 'p3' });
        advance(s);
        expect(alive(s, 'p2')).toBe(false);
        expect(alive(s, 'p3')).toBe(true);
    });
    it('hangs nobody on a tie', () => {
        const s = table(['duke', 'werewolf', 'seer', 'spy', 'hunter', 'doctor', 'magician']);
        s.round = 2;
        s.phase = 'day';
        applyCommand(s, 'p1', { t: 'vote', target: 'p2' });
        applyCommand(s, 'p3', { t: 'vote', target: 'p4' });
        advance(s);
        expect(alive(s, 'p2')).toBe(true);
        expect(alive(s, 'p4')).toBe(true);
        expect(publicText(s)).toMatch(/tied/);
    });
    it('spares everyone when Skip wins', () => {
        const s = table(['duke', 'werewolf', 'seer', 'spy', 'hunter', 'doctor', 'magician']);
        s.round = 2;
        s.phase = 'day';
        applyCommand(s, 'p1', { t: 'vote', target: 'skip' });
        applyCommand(s, 'p2', { t: 'vote', target: 'skip' });
        applyCommand(s, 'p3', { t: 'vote', target: 'p4' });
        advance(s);
        expect(alive(s, 'p4')).toBe(true);
        expect(publicText(s)).toMatch(/spare everyone/);
    });
    it('takes no vote at all on the first day', () => {
        const s = table(['duke', 'werewolf', ...FILLER.slice(0, 5)]);
        s.phase = 'day';
        expect(applyCommand(s, 'p0', { t: 'vote', target: 'p1' }).ok).toBe(false);
        advance(s);
        expect(alive(s, 'p1')).toBe(true);
        expect(s.phase).toBe('afternoon');
    });
});
