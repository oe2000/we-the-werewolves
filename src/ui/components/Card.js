import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ROLES } from '../../game/roles';
/** One sigil per role, so a revealed card is recognisable at a glance. */
export const GLYPH = {
    executioner: '⚔',
    lovers: '❦',
    seer: '✶',
    doctor: '✚',
    magician: '✸',
    duke: '♦',
    knight: '♞',
    princess: '❧',
    king: '♚',
    queen: '♛',
    prince: '♟',
    spy: '◉',
    hunter: '⌖',
    alchemist: '⚗',
    fiend: '☍',
    jester: '♧',
    plagueVictim: '✤',
    witchDoctor: '✜',
    fraudster: '✎',
    werewolf: '☾',
    accomplice: '◌',
    assassin: '†',
    witch: '✹',
    conjurer: '✺',
    blackmailer: '✇',
    maniac: '✖',
};
export function Card({ role, name, tag }) {
    const def = role ? ROLES[role] : null;
    return (_jsxs("div", { className: `card${def ? '' : ' back'}`, children: [name ? _jsx("div", { className: "card-seat", children: name }) : null, _jsx("div", { className: "card-glyph", "aria-hidden": true, children: def ? GLYPH[def.id] : '✧' }), tag ? _jsx("div", { className: "card-tag", children: tag }) : null, _jsx("div", { className: "card-title", children: def ? def.name : 'Unknown' })] }));
}
