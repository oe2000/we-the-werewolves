import { jsx as _jsx } from "react/jsx-runtime";
import { createRoot } from 'react-dom/client';
import App from './App';
import { Hotseat } from './dev/Hotseat';
import { NetCheck } from './dev/NetCheck';
const params = new URLSearchParams(location.search);
const root = createRoot(document.getElementById('root'));
// ?hotseat=9 runs a whole table in this one tab, for solo testing.
// ?netcheck=1 dials a real WebRTC connection to itself, to prove the network works.
const hotseat = Number(params.get('hotseat'));
root.render(params.has('netcheck') ? _jsx(NetCheck, {}) : hotseat >= 2 ? _jsx(Hotseat, { players: Math.min(16, hotseat) }) : _jsx(App, {}));
