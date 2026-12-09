import { living, playing } from './helpers';
const ids = (list) => list.map((p) => p.id);
/**
 * Evaluated after every death and at every phase boundary.
 *
 * The Fiend is a trump card: once any other team has met its condition, a
 * living Fiend discards that result and takes the game alone.
 */
export function evaluateWin(s) {
    const alive = living(s);
    const all = playing(s);
    if (all.length === 0)
        return null;
    if (alive.length === 0) {
        return { team: 'none', label: 'Nobody', winnerIds: [], reason: 'The village died to the last soul.' };
    }
    const plagueWin = alive.every((p) => p.plagued);
    const wolves = alive.filter((p) => p.team === 'wolf');
    const rest = alive.filter((p) => p.team !== 'wolf');
    let base = null;
    if (plagueWin) {
        base = {
            team: 'plague',
            label: 'The Plague',
            winnerIds: ids(all.filter((p) => p.role === 'plagueVictim')),
            reason: 'Every living soul carries the plague.',
        };
    }
    else if (wolves.length === 0) {
        base = {
            team: 'village',
            label: 'The Villagers',
            winnerIds: ids(all.filter((p) => p.team === 'village')),
            reason: 'No servant of the wolves still breathes.',
        };
    }
    else if (wolves.length >= rest.length) {
        base = {
            team: 'wolf',
            label: 'The Werewolves',
            winnerIds: ids(all.filter((p) => p.team === 'wolf')),
            reason: 'The wolves match the village in number. The rest is a formality.',
        };
    }
    if (!base)
        return null;
    const livingFiends = alive.filter((p) => p.role === 'fiend');
    if (livingFiends.length > 0) {
        return {
            team: 'neutral',
            label: 'The Fiend',
            winnerIds: ids(all.filter((p) => p.role === 'fiend')),
            reason: `${base.label} would have won — but a Fiend still drew breath, and takes everything.`,
        };
    }
    return base;
}
