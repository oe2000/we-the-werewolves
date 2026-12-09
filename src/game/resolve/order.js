import { ROLES } from '../roles';
import { Rng } from '../rng';
import { apparentRole, apparentTeam, isDisabled, living, log, mustFind, nameOf, names, nightTargetCount, roleName, whisper, } from '../helpers';
import { applyDeathFallout, emptySaveContext, processKills, revealRolePublicly, setRole, } from './effects';
/** The ability a player actually wields; a stolen power replaces their own. */
export const mechanicalAbility = (p) => p.stolenAbility ?? p.role;
const snapRole = (snap, id) => snap.role.get(id) ?? 'duke';
const snapTeam = (snap, id) => snap.team.get(id) ?? 'village';
const snapRoyal = (snap, id) => ROLES[snapRole(snap, id)].isRoyal;
/**
 * Can this player act tonight?
 *
 * Deliberately blind to the Witch's curse: a cursed player is never told, so
 * they submit as normal and the action is dropped during resolution.
 */
export function actionBlockedReason(s, p) {
    if (!p.alive || p.spectator)
        return 'You have no part in tonight.';
    const ability = mechanicalAbility(p);
    const def = ROLES[ability].night;
    if (!def)
        return 'Your role has no power in the night.';
    if (def.uses != null && (p.charges[ability] ?? 0) <= 0)
        return 'You have already used this.';
    if (def.everyOtherRound && s.round % 2 === 0)
        return 'You must let a night pass.';
    if (ability === 'assassin' && p.assassin.blocked)
        return 'You must rest tonight.';
    if (ability === 'hunter' && p.hunterState === 'spent')
        return 'Your bow is spent for good.';
    if (ability === 'hunter' && p.hunterState === 'awaitingWolfDeath')
        return 'You must wait until a Werewolf dies.';
    if (ability === 'accomplice' && nightTargetCount(s, 'accomplice') > living(s).length - 1)
        return 'There are not enough others left to name.';
    return null;
}
export const canAct = (s, p) => actionBlockedReason(s, p) === null;
/** Everyone who submitted a usable action for the given ability. */
function actorsOf(s, ability, respectCurse) {
    const out = [];
    for (const p of living(s)) {
        if (mechanicalAbility(p) !== ability)
            continue;
        const a = s.actions[p.id];
        if (!a)
            continue;
        if (respectCurse && isDisabled(s, p))
            continue;
        const targets = a.targets
            .map((id) => s.players.find((q) => q.id === id))
            .filter((q) => !!q);
        out.push({ p, a, targets });
    }
    return out;
}
const spend = (p, ability) => {
    p.charges[ability] = Math.max(0, (p.charges[ability] ?? 0) - 1);
};
/** village <-> wolf; a Neutral is flipped toward whichever side the dice favour. */
function oppositeTeam(team, rng) {
    if (team === 'village')
        return 'wolf';
    if (team === 'wolf')
        return 'village';
    return rng.next() < 0.5 ? 'village' : 'wolf';
}
/** Roles a transformation may hand out — never the Lovers, who need a partner. */
const transformPool = (s, exclude = []) => s.rolePool.filter((id) => id !== 'lovers' && !exclude.includes(id));
// ───────────────────────────────────────────────────────────────────
// The night
// ───────────────────────────────────────────────────────────────────
export function resolveNight(s) {
    const rng = new Rng(s.seed, s.rngCursor);
    const kills = [];
    const ctx = emptySaveContext(true);
    // ── 0. Blackmail that was never answered comes due tonight.
    for (const p of living(s)) {
        const bm = p.blackmail;
        if (bm && !bm.satisfied && bm.diesInRound === s.round) {
            kills.push({ victim: p.id, killerId: bm.by, source: 'blackmail' });
        }
    }
    // ── 1. The Witch's curse, resolved against the pre-night board so two
    //       Witches can curse each other.
    for (const { p, targets } of actorsOf(s, 'witch', false)) {
        const t = targets[0];
        if (!t?.alive)
            continue;
        t.disabledInRound = s.round;
        whisper(s, p.id, `You cursed ${t.name}. Their powers fail tonight.`);
    }
    // ── 2. Identity. Everything below reads roles, so transformations go first.
    // 2a. The Fraudster forges an apparent identity.
    for (const { p, targets } of actorsOf(s, 'fraudster', true)) {
        if ((p.charges.fraudster ?? 0) <= 0)
            continue;
        const t = targets[0];
        if (!t?.alive)
            continue;
        const wanted = oppositeTeam(apparentTeam(t), rng);
        const options = transformPool(s, [apparentRole(t)]).filter((id) => ROLES[id].team === wanted);
        if (options.length === 0)
            continue;
        t.disguisedAs = rng.pick(options);
        spend(p, 'fraudster');
        whisper(s, p.id, `You forged ${t.name}'s papers. To every prying eye they are now ${roleName(t.disguisedAs)}.`, 'reveal');
    }
    // 2b. The Alchemist transmutes.
    for (const { p, targets } of actorsOf(s, 'alchemist', true)) {
        if ((p.charges.alchemist ?? 0) <= 0)
            continue;
        const t = targets[0];
        if (!t?.alive)
            continue;
        const options = transformPool(s, [t.role]);
        if (options.length === 0)
            continue;
        const next = rng.pick(options);
        setRole(s, t, next, `The world rearranged itself around you. You are now ${roleName(next)}.`);
        spend(p, 'alchemist');
        whisper(s, p.id, `Your draught took hold. ${t.name} is now ${roleName(next)}.`, 'reveal');
    }
    // 2c. The Jester puts on someone else's face.
    for (const { p, targets } of actorsOf(s, 'jester', true)) {
        if ((p.charges.jester ?? 0) <= 0)
            continue;
        const t = targets[0];
        if (!t?.alive)
            continue;
        const next = t.role;
        setRole(s, p, next, `The jest is over. You are ${roleName(next)}, and you win as they win.`);
        spend(p, 'jester');
    }
    // 2d. The King reaches for a subject's power.
    for (const { p, targets } of actorsOf(s, 'king', true)) {
        if ((p.charges.king ?? 0) <= 0)
            continue;
        const t = targets[0];
        if (!t?.alive)
            continue;
        spend(p, 'king');
        revealRolePublicly(s, p, 'The crown has shown its hand —');
        if (apparentTeam(t) !== 'village') {
            kills.push({ victim: p.id, killerId: t.id, source: 'king' });
            whisper(s, p.id, `You reached for ${t.name}'s power. They turned on you.`, 'death');
        }
        else {
            const gained = apparentRole(t);
            p.stolenAbility = ROLES[gained].night ? gained : null;
            whisper(s, p.id, p.stolenAbility
                ? `You have taken the power of ${roleName(gained)} for your own.`
                : `${t.name} held ${roleName(gained)} — a role with no nightly power to take.`, 'reveal');
        }
    }
    // 2e. The Conjurer's three fates. The roll happens here because one of them
    //     is a transformation; the kill waits for the kill step.
    const conjurerKills = [];
    for (const { p, targets } of actorsOf(s, 'conjurer', true)) {
        const t = targets[0];
        if (!t?.alive)
            continue;
        const fate = rng.int(3);
        if (fate === 0) {
            conjurerKills.push({ victim: t.id, killerId: p.id, source: 'conjurer' });
            whisper(s, p.id, `Your conjuring found ${t.name}. It took them.`);
        }
        else if (fate === 1) {
            whisper(s, p.id, `Your conjuring broke harmlessly over ${t.name}.`);
        }
        else {
            setRole(s, t, 'fiend', 'Something crawled into you tonight. You are The Fiend now.');
            whisper(s, p.id, `Your conjuring twisted ${t.name} into a Fiend.`, 'reveal');
        }
    }
    // ── 2.5. Freeze identity for every information ability below, so a player
    //         killed tonight still reads correctly and a plague conversion during
    //         the kill step cannot rewrite what the Seer saw.
    const snap = { role: new Map(), team: new Map() };
    for (const p of s.players) {
        snap.role.set(p.id, apparentRole(p));
        snap.team.set(p.id, apparentTeam(p));
    }
    // ── 3. Protection, and the Witch Doctor's counterfeit of it.
    for (const { p, targets } of actorsOf(s, 'doctor', true)) {
        const t = targets[0];
        if (!t?.alive)
            continue;
        const list = ctx.protectedBy.get(t.id) ?? [];
        list.push(p.id);
        ctx.protectedBy.set(t.id, list);
        whisper(s, p.id, `You watched over ${t.name} tonight.`);
    }
    for (const { p, targets } of actorsOf(s, 'witchDoctor', true)) {
        const t = targets[0];
        if (!t?.alive)
            continue;
        s.scheduledDeaths.push({
            victim: t.id,
            killerId: p.id,
            source: 'witchDoctor',
            round: s.round + 1,
        });
        whisper(s, p.id, p.witchDoctorAwakened
            ? `You laid your sickness on ${t.name}. They will not last the day.`
            : `You watched over ${t.name} tonight.`);
    }
    for (const { p, targets } of actorsOf(s, 'princess', true)) {
        if ((p.charges.princess ?? 0) <= 0)
            continue;
        const t = targets[0];
        if (!t?.alive)
            continue;
        spend(p, 'princess');
        ctx.princessShield.set(p.id, t.id);
        whisper(s, p.id, `${t.name} stands between you and death tonight.`);
    }
    for (const { p, targets } of actorsOf(s, 'prince', true)) {
        const t = targets[0];
        if (!t?.alive)
            continue;
        ctx.princeWatch.set(p.id, t.id);
        whisper(s, p.id, `You keep your eye on ${t.name} tonight.`);
    }
    // ── 4. Kills.
    for (const { p, targets } of actorsOf(s, 'werewolf', true)) {
        const t = targets[0];
        if (!t?.alive)
            continue;
        kills.push({ victim: t.id, killerId: p.id, source: 'werewolf' });
    }
    // An Assassin who sat tonight out has served their rest; note it before the
    // acting pass so the flag is cleared exactly once.
    const restedAssassins = living(s).filter((p) => mechanicalAbility(p) === 'assassin' && p.assassin.blocked);
    for (const { p, targets } of actorsOf(s, 'assassin', true)) {
        if (p.assassin.blocked)
            continue;
        const chosen = targets.slice(0, p.assassin.targets).filter((t) => t.alive);
        for (const t of chosen)
            kills.push({ victim: t.id, killerId: p.id, source: 'assassin' });
        const royalHit = chosen.some((t) => snapRoyal(snap, t.id));
        if (p.assassin.targets === 1) {
            if (royalHit) {
                p.assassin = { targets: 2, blocked: false };
                whisper(s, p.id, 'Royal blood. Tomorrow night you may take two.', 'reveal');
            }
            else {
                p.assassin = { targets: 1, blocked: true };
                whisper(s, p.id, 'A commoner. You must rest tomorrow night.');
            }
        }
        else {
            if (royalHit) {
                p.assassin = { targets: 2, blocked: false };
                whisper(s, p.id, 'Royal blood again. The double night continues.');
            }
            else {
                p.assassin = { targets: 1, blocked: true };
                revealRolePublicly(s, p, 'A clumsy night of butchery exposed the killer —');
                whisper(s, p.id, 'No royalty among them. You were seen.', 'death');
            }
        }
    }
    for (const p of restedAssassins)
        p.assassin = { ...p.assassin, blocked: false };
    for (const { p, targets } of actorsOf(s, 'hunter', true)) {
        if (p.hunterState !== 'ready')
            continue;
        const t = targets[0];
        if (!t?.alive)
            continue;
        kills.push({ victim: t.id, killerId: p.id, source: 'hunter' });
        if (snapTeam(snap, t.id) !== 'wolf') {
            p.hunterState = 'spent';
            whisper(s, p.id, `${t.name} was no servant of the wolves. Your bow is spent.`, 'death');
        }
        else if (snapRole(snap, t.id) !== 'werewolf') {
            p.hunterState = 'awaitingWolfDeath';
            whisper(s, p.id, `${t.name} served the wolves, but was no Werewolf. You must wait until a Werewolf dies.`);
        }
        else {
            whisper(s, p.id, `A true Werewolf. Your bow is still yours.`, 'reveal');
        }
    }
    const executionerReveals = [];
    for (const { p, targets } of actorsOf(s, 'executioner', true)) {
        const t = targets[0];
        if (!t?.alive)
            continue;
        kills.push({ victim: t.id, killerId: p.id, source: 'executioner' });
        executionerReveals.push({ exec: p, target: t });
    }
    for (const { p, a } of actorsOf(s, 'maniac', true)) {
        if ((p.charges.maniac ?? 0) <= 0)
            continue;
        const hits = (a.chain ?? []).filter((g) => g.correct);
        spend(p, 'maniac');
        for (const g of hits)
            kills.push({ victim: g.target, killerId: p.id, source: 'maniac' });
        whisper(s, p.id, hits.length
            ? `Your night's work: ${names(s, hits.map((g) => g.target))}.`
            : 'Your first guess was wrong. The night is wasted.', hits.length ? 'death' : 'neutral');
    }
    kills.push(...conjurerKills);
    // The Blackmailer's mark, which comes due next round.
    for (const { p, targets } of actorsOf(s, 'blackmailer', true)) {
        if (s.round % 2 === 0)
            continue;
        const t = targets[0];
        if (!t?.alive)
            continue;
        t.blackmail = {
            by: p.id,
            placedRound: s.round,
            diesInRound: s.round + 1,
            satisfied: false,
        };
        whisper(s, p.id, `You have ${t.name} by the throat. Let us see what they write.`);
    }
    // ── 5 & 6. Resolve the kills, with mitigation and heartbreak.
    const died = processKills(s, kills, ctx, rng);
    applyDeathFallout(s, died);
    // ── 7. Information.
    for (const { exec, target } of executionerReveals) {
        if (snapTeam(snap, target.id) !== 'wolf') {
            revealRolePublicly(s, exec, 'The execution was an innocent one —');
            whisper(s, exec.id, `${target.name} was no Werewolf. The crowd knows your office now.`, 'death');
        }
        else {
            whisper(s, exec.id, `${target.name} ran with the wolves. Your office stays secret.`, 'reveal');
        }
    }
    for (const { p, targets } of actorsOf(s, 'seer', true)) {
        const unique = [...new Set(targets.map((t) => t.id))];
        if (unique.length === 0)
            continue;
        const woe = unique.some((id) => snapTeam(snap, id) === 'wolf');
        whisper(s, p.id, `You read ${names(s, unique)} and drew: ${woe ? 'WOE' : 'WEAL'}.`, woe ? 'death' : 'omen');
    }
    for (const { p, a, targets } of actorsOf(s, 'magician', true)) {
        const t = targets[0];
        if (!t || !a.guess)
            continue;
        const right = snapRole(snap, t.id) === a.guess;
        whisper(s, p.id, right
            ? `Confirmed: ${t.name} is ${roleName(a.guess)}.`
            : `Your divination of ${t.name} came back empty.`, right ? 'reveal' : 'neutral');
    }
    for (const { p, targets } of actorsOf(s, 'accomplice', true)) {
        const needed = nightTargetCount(s, 'accomplice');
        const unique = [...new Set(targets.map((t) => t.id))];
        if (unique.length < needed) {
            whisper(s, p.id, 'You did not name enough names.');
            continue;
        }
        const allWolves = unique.every((id) => snapRole(snap, id) === 'werewolf');
        if (allWolves) {
            setRole(s, p, 'werewolf', 'Every name was right. The pack has taken you in. You are a Werewolf.');
            log(s, 'Something in the village changed its nature tonight.', 'omen');
        }
        else {
            whisper(s, p.id, 'At least one of those names was wrong. The pack stays closed to you.');
        }
    }
    for (const { p, targets } of actorsOf(s, 'spy', true)) {
        const t = targets[0];
        if (!t)
            continue;
        p.spyTarget = t.id;
        p.spyTapFrom = s.round;
        whisper(s, p.id, `You are reading ${t.name}'s post from now on.`);
    }
    s.rngCursor = rng.position;
}
// ───────────────────────────────────────────────────────────────────
// The morning: delayed deaths land before anyone speaks.
// ───────────────────────────────────────────────────────────────────
export function resolveScheduledDeaths(s) {
    const due = s.scheduledDeaths.filter((d) => d.round === s.round);
    if (due.length === 0)
        return [];
    s.scheduledDeaths = s.scheduledDeaths.filter((d) => d.round !== s.round);
    const rng = new Rng(s.seed, s.rngCursor);
    // Night-only saves are over; only the plague and the Knight's return apply.
    const died = processKills(s, due.map((d) => ({ victim: d.victim, killerId: d.killerId, source: d.source })), emptySaveContext(false), rng);
    s.rngCursor = rng.position;
    applyDeathFallout(s, died);
    // The Witch Doctor learns what they are once their first victim falls.
    for (const d of due) {
        const wd = s.players.find((p) => p.id === d.killerId);
        if (wd && wd.role === 'witchDoctor' && !wd.witchDoctorAwakened) {
            wd.witchDoctorAwakened = true;
            whisper(s, wd.id, `${nameOf(s, d.victim)} is dead by your hand. You were never a healer — you are The Witch Doctor.`, 'reveal');
        }
    }
    return died;
}
/** Day-phase lynch, routed through the same mitigation chain. */
export function resolveLynch(s, victimId) {
    const rng = new Rng(s.seed, s.rngCursor);
    const died = processKills(s, [{ victim: victimId, killerId: 'village', source: 'lynch' }], emptySaveContext(false), rng);
    s.rngCursor = rng.position;
    if (died.length === 0) {
        const v = mustFind(s, victimId);
        log(s, `${v.name} was hanged — and walked back out of the grave.`, 'reveal');
    }
    applyDeathFallout(s, died);
    return died;
}
