// The six restaurants. x runs left to right, z from the back wall (minus) to you (plus), in metres. Nothing here is random:
// the same guests get up at the same second every time, so a room can be learned.
// table: { x, z, r, seats: [angle in degrees, who], food: 'second:things ...' } with p plate, j jelly, o soup pot, c cake.
// crew: things that move. path: corners in metres, once around (loop), or there and back.
const T = (x, z, seats, food, more = {}) => ({ x, z, r: 0.72, seats, food, ...more });

export const ROOMS = [
  {
    id: 'bistro', name: 'Chez Maurice', where: 'A small bistro. How hard can it be?', w: 17, d: 10, hatch: { x: -5.6 },
    tables: [
      T(-3.6, -1.2, [[180, 'pig'], [0, 'rabbit']], '0:pp 20:ppp 41:pp'),
      T(0.6, -2.3, [[180, 'bear']], '0:ppp 26:ppp'),
      T(4.6, -1.6, [[180, 'cat'], [0, 'pig']], '0:pppp 30:pppp'),
      T(7, 1.2, [[-90, 'croc']], '0:ppppp 34:ppp'),
      T(-6.4, 2.6, [[0, 'rabbit'], [180, 'cat']], '0:pp 18:ppp 38:pp'),
      T(-1.8, 2.2, [[0, 'pig'], [180, 'bear']], '0:ppp 22:pp 40:ppp'),
      T(2.6, 1.6, [[0, 'cat']], '4:ppp 28:pppp'),
      T(4.6, 3.7, [[180, 'bear'], [0, 'croc']], '0:pppp 36:ppp'),
    ],
    crew: [
      { kind: 'guest', seat: [2, 0], path: [[2.6, -0.2], [0.4, 0.2], [-1.6, 0.4], [-7.6, 0.6], [-8.9, 0.6]], at: 12, gone: 9, speed: 1.5 },
      { kind: 'dog', path: [[-4.6, 0.9], [0.6, 0.6], [4.4, 0.4], [4.4, 1.9], [0.6, 3.8], [-3.8, 4.0], [-4.4, 2.4]], loop: true, speed: 1.7 },
      { kind: 'guest', seat: [5, 0], path: [[0.2, 0.2], [-3.2, 0.7], [-7.6, 0.6], [-8.9, 0.6]], at: 33, gone: 8, speed: 1.6 },
    ],
    stars: [100, 240, 480],
  },
  {
    id: 'diner', name: 'The Wide Awake', where: 'A diner. Mind the milkshake, and mind the girl on skates.', w: 18, d: 10.2, hatch: { x: 0 },
    tables: [
      T(-6.8, -2.0, [[0, 'pig'], [90, 'croc']], '0:ppj 22:pppp 44:pp'),
      T(-3.4, -1.2, [[180, 'rabbit']], '0:ppp 25:pppj'),
      T(3.4, -1.2, [[0, 'bear']], '0:pppp 27:pjp'),
      T(6.8, -2.0, [[180, 'cat'], [90, 'pig']], '0:pppj 24:pppp 45:pp'),
      T(-5.4, 2.4, [[180, 'bear'], [0, 'cat']], '0:pppp 21:ppj 40:ppp'),
      T(-1.5, 2.9, [[180, 'pig'], [0, 'rabbit']], '0:jpp 26:pppp'),
      T(2.4, 2.5, [[0, 'croc']], '0:ppp 23:pppp 42:jp'),
      T(6.2, 2.6, [[180, 'rabbit'], [0, 'bear']], '0:ppppp 29:pppj'),
    ],
    crew: [
      { kind: 'skater', path: [[-8, 0.5], [-3, 0.7], [3, 0.7], [8, 0.5], [8.1, 4.3], [3, 4.5], [-3, 4.5], [-8.1, 4.3]], loop: true, speed: 3.6 },
      { kind: 'kid', path: [[-5.1, 0], [-1.2, 0.4], [0.5, 1.6], [0.4, 3.9], [-3.4, 4.0], [-3.4, 1.2]], loop: true, speed: 2.2 },
      { kind: 'guest', seat: [3, 1], path: [[5.2, -0.3], [5, 0.1], [7.8, 0.6], [9.4, 0.8]], at: 16, gone: 14, speed: 1.6 },
    ],
    puddles: [{ x: 1.0, z: -2.1, r: 0.95, c: 'milk' }, { x: -3.6, z: 1.1, r: 0.85, c: 'berry' }, { x: 4.4, z: 0.9, r: 0.95, c: 'milk' }],
    stars: [120, 290, 600],
  },
  {
    id: 'wedding', name: 'The Wedding', where: 'Two hundred guests, one cake, and a dance that comes past every table.', w: 18.4, d: 10.4, hatch: { x: 6.4 },
    tables: [
      T(-7.2, -2.0, [[0, 'pig'], [90, 'cat']], '0:pppp 24:ppp'),
      T(-3.9, -2.4, [[180, 'bear'], [0, 'rabbit']], '0:ppj 20:pppp 42:pp'),
      T(0.2, -2.5, [], '0:pp 12:c 34:c', { cake: true }),
      T(7.4, 0.5, [[90, 'croc']], '0:ppp 25:pppj'),
      T(-7.3, 1.7, [[90, 'rabbit'], [-90, 'pig']], '0:ppppp 30:pppp'),
      T(-4.4, 3.8, [[180, 'cat'], [0, 'bear']], '0:pppj 26:ppp 45:pp'),
      T(0.2, 4.0, [[180, 'croc'], [0, 'pig']], '0:pppp 22:pppp'),
      T(4.8, 3.6, [[180, 'rabbit'], [0, 'cat']], '0:ppp 19:jpp 38:ppp'),
    ],
    crew: [
      { kind: 'conga', n: 6, path: [[-5.4, 0.2], [-2.6, -0.8], [1.6, -0.9], [4.4, -1.8], [5.4, 0.6], [3.0, 2.2], [-2.0, 2.3], [-5.0, 1.9]], loop: true, speed: 1.35 },
      { kind: 'dancers', path: [[-1.6, 0.6], [0.6, 0.3], [2.6, 0.7], [0.6, 1.2]], loop: true, speed: 0.9 },
      { kind: 'kid', path: [[-8.5, 4.0], [-7.4, 3.75], [-6.3, 3.0], [-5.2, 2.5], [-3.2, 2.7], [-2.0, 3.6], [-2.2, 4.9], [-4.4, 4.95], [-6.6, 4.8]], loop: true, speed: 2.4 },
    ],
    stars: [120, 270, 540],
  },
  {
    id: 'liner', name: 'S.S. Umbrella', where: 'First class dining, eleven degrees to port. Watch the lamps: they know first.', w: 18, d: 10, hatch: { x: -8, side: true, z: -1.4 },
    tables: [
      T(-4.6, -2.4, [[0, 'croc']], '0:ppp 26:pppp'),
      T(-0.8, -2.4, [[180, 'pig'], [0, 'cat']], '0:pppo 25:ppp 44:pp'),
      T(3.2, -2.4, [[0, 'rabbit']], '0:pppp 28:ppo'),
      T(7.0, -2.0, [[180, 'bear'], [90, 'pig']], '0:ppppp 31:pppp'),
      T(-6.3, 3.2, [[0, 'cat'], [180, 'rabbit']], '0:ppj 22:ppp 41:pp'),
      T(-2.4, 3.0, [[180, 'bear'], [0, 'croc']], '0:pppp 24:ppo'),
      T(2.0, 3.0, [[0, 'pig']], '0:ppjp 27:pppp'),
      T(6.4, 2.8, [[180, 'cat'], [0, 'rabbit']], '0:opp 23:pppp 43:pp'),
    ],
    crew: [
      { kind: 'trolley', x: 0.4, z: 0.3, reach: 5.6 },
      { kind: 'kid', path: [[8.2, 0.9], [4.4, 1.2], [4.2, 4.3], [8.3, 4.4]], loop: true, speed: 2.1 },
      { kind: 'guest', seat: [1, 1], path: [[1.2, -1.2], [-2.6, -1.1], [-2.8, -4.2], [-2.8, -5.4]], at: 18, gone: 10, speed: 1.4 },
    ],
    tilt: { size: 1.5, every: 15 },
    stars: [120, 260, 430],
  },
  {
    id: 'sky', name: 'The Revolving Swan', where: 'Forty floors up, and the floor goes around. So does the kitchen, if you look at it long enough.', w: 18.4, d: 10.6, hatch: { x: 0, z: 0, middle: true },
    ring: { x: 0, z: 0, r0: 2.35, r1: 5.05, speed: 0.13 },
    tables: [
      T(3.7, 0, [[0, 'pig']], '0:pppp 24:ppp 44:pp', { ring: true }),
      T(0, 3.7, [[90, 'cat']], '0:ppj 26:pppp', { ring: true }),
      T(-3.7, 0, [[180, 'rabbit']], '0:pppo 25:ppp 45:pp', { ring: true }),
      T(0, -3.7, [[-90, 'croc']], '0:ppp 23:pppj', { ring: true }),
      T(-7.6, -3.0, [[90, 'bear'], [0, 'rabbit']], '0:pppp 20:ppj 40:ppp'),
      T(7.6, -3.0, [[90, 'pig'], [180, 'cat']], '0:ppppp 27:ppo'),
      T(-7.6, 3.2, [[-90, 'croc'], [0, 'pig']], '0:pppp 22:pppp 43:pp'),
      T(7.6, 3.2, [[-90, 'bear'], [180, 'rabbit']], '0:pjpp 24:pppp'),
    ],
    crew: [
      { kind: 'skater', path: [[-5.9, -4.3], [-5.9, 0.4], [-5.9, 4.5], [-8.6, 4.8], [-8.7, 0.3], [-8.6, -4.5]], loop: true, speed: 2.5 },
      { kind: 'dog', path: [[5.9, -4.3], [5.9, 0.4], [5.9, 4.5], [8.6, 4.8], [8.7, 0.3], [8.6, -4.5]], loop: true, speed: 2.0 },
    ],
    stars: [130, 290, 440],
  },
  {
    id: 'grand', name: "The Grand, New Year's Eve", where: 'The last minute of the year. Everybody who can stand up has done so.', w: 18.6, d: 10.6, hatch: { x: -7 }, eve: true,
    tables: [
      T(-3.4, -2.6, [[180, 'pig'], [0, 'bear']], '0:pppp 21:pppj 42:pp'),
      T(0.8, -2.6, [[180, 'cat']], '0:ppp 26:cpp'),
      T(4.8, -2.4, [[180, 'rabbit'], [0, 'croc']], '0:pppo 24:pppp'),
      T(8.0, -0.6, [[90, 'pig']], '0:ppppp 20:jppp 43:pp'),
      T(-7.4, 1.9, [[90, 'cat'], [0, 'rabbit']], '0:ppj 23:pppp'),
      T(-4.2, 4.0, [[180, 'bear'], [0, 'pig']], '0:pppp 25:ppo'),
      T(0.4, 3.9, [[180, 'croc'], [0, 'cat']], '0:pppj 19:ppp 39:ppp'),
      T(4.8, 3.6, [[180, 'pig'], [0, 'rabbit']], '0:ppppp 28:pppp'),
    ],
    crew: [
      { kind: 'conga', n: 5, path: [[-5.4, 0.2], [-1.4, -1.0], [2.8, -1.0], [6.2, 0.4], [6.4, 2.1], [2.4, 2.2], [-2.0, 2.2], [-5.2, 2.0]], loop: true, speed: 1.45 },
      { kind: 'dancers', path: [[-2.6, 0.6], [0.4, 0.2], [3.4, 0.6], [0.4, 1.1]], loop: true, speed: 1.0 },
      { kind: 'dancers', path: [[7.4, 4.4], [7.7, 1.6], [7.0, 2.4]], loop: true, speed: 0.8 },
    ],
    corks: [[8, 1, 80], [15, 6, -70], [22, 4, 15], [29, 3, 170], [35, 0, 60], [41, 7, -140], [46, 5, -50], [50, 2, 115], [53, 1, 100], [56, 6, -110]],
    stars: [140, 300, 500],
  },
];
export const LETTER = { p: 'plate', j: 'jelly', o: 'pot', c: 'cake' };
export const roomOf = (id) => ROOMS.find((r) => r.id === id);
