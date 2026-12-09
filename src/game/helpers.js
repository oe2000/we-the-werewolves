import { ROLES, ROYAL_ROLES } from './roles';
export const findPlayer = (s, id) => s.players.find((p) => p.id === id);
export const mustFind = (s, id) => {
    const p = findPlayer(s, id);
    if (!p)
        throw new Error(`No such player: ${id}`);
    return p;
};
export const playing = (s) => s.players.filter((p) => !p.spectator);
export const living = (s) => playing(s).filter((p) => p.alive);
/**
 * How other players' abilities read this player's role.
 *
 * - A Fraudster forgery overrides everything.
 * - An unawakened Witch Doctor reads as the Doctor, in line with the role's
 *   promise that it "behaves as such" until the first delayed death lands.
 */
export function apparentRole(p) {
    if (p.disguisedAs)
        return p.disguisedAs;
    if (p.role === 'witchDoctor' && !p.witchDoctorAwakened)
        return 'doctor';
    return p.role;
}
/**
 * How other players' abilities read this player's team. The Accomplice is
 * explicitly treated as a Villager by anything that targets or affects them.
 */
export function apparentTeam(p) {
    const role = apparentRole(p);
    if (role === 'accomplice')
        return 'village';
    return ROLES[role].team;
}
export const isApparentRoyal = (p) => ROYAL_ROLES.includes(apparentRole(p));
export const isTrueRoyal = (p) => ROYAL_ROLES.includes(p.role);
/** Abilities suppressed by the Witch for the current round. */
export const isDisabled = (s, p) => p.disabledInRound === s.round;
/** The ability a player actually wields — the King may be using a stolen one. */
export const effectiveAbility = (p) => p.stolenAbility ?? apparentOwnRole(p);
/** The role the player themselves believes they hold. */
export function apparentOwnRole(p) {
    if (p.role === 'witchDoctor' && !p.witchDoctorAwakened)
        return 'doctor';
    return p.role;
}
export const livingWerewolfCount = (s) => living(s).filter((p) => p.role === 'werewolf').length;
export function nightTargetCount(s, ability) {
    const def = ROLES[ability].night;
    if (!def)
        return 0;
    if (typeof def.targets === 'number')
        return def.targets;
    return def.targets({
        livingWerewolfCount: livingWerewolfCount(s),
        livingCount: living(s).length,
    });
}
export const nextId = (s) => `e${s.nextId++}`;
export function log(s, text, tone = 'neutral') {
    s.publicLog.push({ id: nextId(s), round: s.round, phase: s.phase, text, tone });
}
export function whisper(s, playerId, text, tone = 'omen') {
    const list = s.privateLog[playerId] ?? (s.privateLog[playerId] = []);
    list.push({ id: nextId(s), round: s.round, phase: s.phase, text, tone });
}
export function whisperTeam(s, team, text) {
    for (const p of playing(s))
        if (p.team === team)
            whisper(s, p.id, text);
}
/** Players the Werewolf, Witch, Conjurer and Blackmailer see as allies. */
export const wolfTeammates = (s, self) => playing(s).filter((p) => p.team === 'wolf' && p.id !== self.id);
export const fiends = (s, self) => playing(s).filter((p) => p.role === 'fiend' && p.id !== self.id);
export const royals = (s) => playing(s).filter(isTrueRoyal);
export const roleName = (id) => ROLES[id].name;
export const nameOf = (s, id) => findPlayer(s, id)?.name ?? 'someone';
export const names = (s, ids) => ids.map((id) => nameOf(s, id)).join(', ');
/** Vote weight — the Duke speaks with three voices. */
export const voteWeight = (p) => (p.role === 'duke' ? 3 : 1);
