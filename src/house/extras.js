// ---------- things only the game needs: seats, the message board on the wall ----------
const SEATS = [];
const seat = (x, y, z, r) => SEATS.push({ x, y, z, yaw: r + PI });
for (const dz of [.72, 0, -.72]) seat(.78, F, -10.85 + dz, PI / 2);
for (const dx of [-.78, 0, .78]) seat(2.4 + dx, B, -13.82, PI);
seat(.84, B, -15.2, PI / 2);
for (const a of [.6, 1.9, 3.4, 4.8]) seat(4 + Math.sin(a) * 1.72, .2, -24 + Math.cos(a) * 1.72, a + PI);
const BOARD = { x: .163, y: B + 1.55, z: -14.9, w: 2.3, h: 1.22, stand: [3.95, B, -14.6, PI / 2, .02] };
const boardCanvas = cv(1280, 680, () => { });
zone = 'base'; xm = 0;
const boardMesh = flat(boardCanvas, BOARD.x, BOARD.y, BOARD.z, BOARD.w, BOARD.h, PI / 2, { lit: 1 });
{ const { x, y, z, w, h } = BOARD, t = .05, X = [x - .02, x + .03]; for (const s of [-1, 1]) { bx('walnut', ...X, y + s * (h / 2 + t / 2) - t / 2, y + s * (h / 2 + t / 2) + t / 2, z - w / 2 - t, z + w / 2 + t); bx('walnut', ...X, y - h / 2, y + h / 2, z + s * (w / 2 + t / 2) - t / 2, z + s * (w / 2 + t / 2) + t / 2); } }
lamp(1.3, B + 2.2, -14.9, 0xffe2b8, 6, 5);
