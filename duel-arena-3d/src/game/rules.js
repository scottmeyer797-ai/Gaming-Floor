// Every number that decides a fight lives here, so tuning never means hunting through code.
// Source: docs/design_notes.md. "Decided" = Scott's decision, "suggested" = from the suggestions list.

// Seven weak spots (decided: six or seven, one on the back). Left/right are the DEFENDER's own sides.
export const FRONT_SPOTS = ['head', 'heart', 'left', 'right', 'lthigh', 'rthigh'];
export const SPOTS = [...FRONT_SPOTS, 'back'];

// Where each spot sits on the aim star. x: defender's left is +1, y: up is +1.
export const STAR = {
  head: [0, 1], heart: [0, 0], left: [1, 0.12], right: [-1, 0.12], lthigh: [0.72, -1], rthigh: [-0.72, -1],
};

// blood: share of the weapon's cut lost at once. wind: how much slower the strike is.
export const SPOT_RULES = {
  head:   { blood: 1.35, wind: 1.08, name: 'HEAD' },
  heart:  { blood: 9,    wind: 1.34, name: 'HEART' },   // decided: instant death. suggested: slowest to strike
  left:   { blood: 1.0,  wind: 1.0,  name: 'LEFT RIBS' },
  right:  { blood: 1.0,  wind: 1.0,  name: 'RIGHT RIBS' },
  lthigh: { blood: 0.8,  wind: 0.94, name: 'LEFT THIGH' },
  rthigh: { blood: 0.8,  wind: 0.94, name: 'RIGHT THIGH' },
  back:   { blood: 1.9,  wind: 0.9,  name: 'BACK' },    // decided: weak spot on the back. Cannot be blocked.
};

// Decided trade-off: big swords hit hard but swing slowly, thin swords are fast but need more hits.
export const WEAPONS = {
  thin: {
    name: 'Thin sword', blurb: 'Fastest. Needs more hits.',
    windup: 0.30, recover: 0.32, cost: 9, cut: 8.5, bleed: 0.55, armor: 1, reach: 2.05, blade: 0.96,
    guardMove: 0.05, push: 8, wear: 5, hurt: 0.32, twoHands: false,
  },
  long: {
    name: 'Longsword', blurb: 'Balanced. No weakness.',
    windup: 0.34, recover: 0.38, cost: 12, cut: 16, bleed: 1.0, armor: 1, reach: 2.2, blade: 1.02,
    guardMove: 0.08, push: 12, wear: 7, hurt: 0.40, twoHands: true,
  },
  great: {
    name: 'Greatsword', blurb: 'Slow. Breaks armor and still wounds.',
    windup: 0.46, recover: 0.48, cost: 16, cut: 29, bleed: 1.5, armor: 2, reach: 2.6, blade: 1.42,
    guardMove: 0.14, push: 22, wear: 11, hurt: 0.52, twoHands: true,
  },
  // The four below came with the weapon moves (Scott, 2026-12-25). All their numbers are first guesses of mine.
  // far: what a strike does from more than `from` metres away. big: the slow, strong shot on the disarm button.
  // wide: heart and ribs are guarded together. soak: how much of a blocked blow the arms feel.
  shield: {
    name: 'Sword and shield', blurb: 'Safest. The shield covers heart and ribs.',
    windup: 0.36, recover: 0.36, cost: 12, cut: 12.5, bleed: 0.9, armor: 1, reach: 2.05, blade: 0.8,
    guardMove: 0.09, push: 12, wear: 6, hurt: 0.40, twoHands: false, wide: true, soak: 0.55,
  },
  knife: {
    name: 'Two knives', blurb: 'Very fast up close. Throws one from afar.',
    windup: 0.24, recover: 0.26, cost: 7, cut: 7, bleed: 0.75, armor: 1, reach: 1.7, blade: 0.35,
    guardMove: 0.05, push: 6, wear: 4, hurt: 0.28, twoHands: false, soak: 1.25,
    far: { from: 4.4, range: 9, windup: 0.40, recover: 0.42, cost: 13, cut: 6, bleed: 0.5, hurt: 0.22, speed: 21, push: 5, kind: 'knife', move: true },
  },
  bow: {
    name: 'Bow', blurb: 'Fights from afar. Weak when cornered.',
    windup: 0.34, recover: 0.42, cost: 10, cut: 5, bleed: 0.2, armor: 1, reach: 1.9, blade: 0.6,
    guardMove: 0.10, push: 9, wear: 9, hurt: 0.42, twoHands: true, soak: 1.45,
    far: { from: 2.5, range: 19, keep: 5.6, windup: 0.56, recover: 0.34, cost: 11, cut: 10.5, bleed: 0.7, hurt: 0.30, speed: 27, push: 9, kind: 'arrow', move: true,
           big: { windup: 1.05, cost: 22, cut: 22, bleed: 1.2, hurt: 0.62, push: 22, armor: 2 } },
  },
  staff: {
    name: 'Staff', blurb: 'Magic from afar. Slow spells hit hard.',
    windup: 0.40, recover: 0.44, cost: 11, cut: 6, bleed: 0.1, armor: 1, reach: 2.25, blade: 1.0,
    guardMove: 0.10, push: 13, wear: 3, hurt: 0.46, twoHands: true, wide: true, soak: 1.2,
    far: { from: 2.9, range: 19, keep: 5.2, windup: 0.62, recover: 0.40, cost: 15, cut: 14, bleed: 0.55, hurt: 0.42, speed: 14, push: 13, kind: 'bolt',
           big: { windup: 1.25, cost: 30, cut: 29, bleed: 1.0, hurt: 0.70, push: 26, armor: 2 } },
  },
};
export const BODY = ['heart', 'left', 'right'];   // what one shield covers

// Decided: human balanced, elf very fast, dwarf smaller target, orc strongest.
// Suggested: elf bleeds out faster, dwarf short reach and slower, orc biggest target and low stamina.
export const RACES = {
  human: { name: 'Human', speed: 1.0,  feet: 1.0,  power: 1.0,  blood: 100, stamina: 100, bleed: 1.0,  reach: 0,     target: 0,     radius: 0.36,
           blurb: 'Balanced. No bonus, no weakness.' },
  elf:   { name: 'Elf',   speed: 1.06, feet: 1.16, power: 0.88, blood: 90,   stamina: 100, bleed: 1.4,  reach: 0.02,  target: 0,     radius: 0.33,
           blurb: 'Very fast. Bleeds out sooner.' },
  dwarf: { name: 'Dwarf', speed: 0.97, feet: 0.94, power: 1.06, blood: 114, stamina: 118, bleed: 0.92, reach: -0.2,  target: -0.16, radius: 0.40,
           blurb: 'Small target, deep lungs. Short reach.' },
  orc:   { name: 'Orc',   speed: 0.95, feet: 0.95, power: 1.24, blood: 132, stamina: 88,  bleed: 1.0,  reach: 0.16,  target: 0.14,  radius: 0.46,
           blurb: 'Strongest. Big target, tires fast.' },
};

export const RING = 9.6;               // metres a fighter can get from the centre

export const MOVE = {
  forward: 3.3, side: 2.9, back: 2.6, sprint: 6.3, guard: 0.6,   // guard: speed kept while guarding
  accel: 17, turn: 10, turnWindup: 4.6, turnCommitted: 0.9, turnHurt: 1.5,
};

// Decided: back away, sidestep, slide, roll. safe: [from, to] seconds in which strikes miss.
export const DODGES = {
  side:  { dur: 0.36, dist: 1.75, cost: 10, safe: [0.0, 0.27] },
  back:  { dur: 0.36, dist: 1.85, cost: 9,  safe: [0.0, 0.22] },
  slide: { dur: 0.58, dist: 3.3,  cost: 17, safe: [0.04, 0.46], low: true },   // low: thigh strikes still connect
  roll:  { dur: 0.62, dist: 3.2,  cost: 20, safe: [0.03, 0.44] },
};

export const STAMINA = {
  floor: 6,                            // decided: never hits zero
  regen: 21, regenGuard: 9, delay: 0.5,
  slowBelow: 0.62, slowest: 0.62,      // decided: a tired fighter is slower
  sprint: 13, feint: 6, kick: 9, disarm: 15,
};

export const GUARD = {
  raise: 0.07,                         // seconds before a raised guard counts
  perfect: 0.21,                       // suggested: a perfect block staggers any level
  stagger: 1.0, perfectGain: 14,
  attackerRecoil: 0.46, defenderRecoil: 0.16,
  slipFresh: 0.01, slipTired: 0.15,    // decided: ~1 in 100 to lose the sword on a block, rising with fatigue
  wornLeak: 0.45,                      // share of a cut that leaks through a guard with a worn-out blade
};

export const DISARM = {                // decided: ~50% when it hits the sword. suggested: 30% fresh, 70% exhausted
  windup: 0.40, recover: 0.52, fresh: 0.30, tired: 0.70, reachBonus: 0.05, fly: 3.4,
};

export const KICK = { windup: 0.24, recover: 0.36, reach: 1.62, stagger: 0.62, push: 5.2, tire: 13, blood: 3 };
export const PUNCH = { windup: 0.17, recover: 0.24, cost: 6, reach: 1.5, blood: 6, hurt: 0.3, bleed: 0 };

export const BLEED = { base: 1.15, power: 1.3 };        // decided: more wounds, faster bleed-out
export const PATCH = { time: 2.6, gain: 14, bandages: 2 };
export const THIGH_SLOW = 0.17;        // walking speed lost per wounded thigh

// Decided: last stand is in. Suggested: about 10 s, once per fight, dies unless patched up, none from a heart strike.
export const LAST_STAND = { time: 10, speed: 1.2, power: 1.35, hitCost: 2.4, blood: 34 };

export const LEVEL_EDGE = { per: 0.01, cap: 0.2 };       // suggested: cap the level advantage near 15-25%
export const CLASH_WINDOW = 0.075;
export const BUFFER = 0.22;            // seconds an early key press is remembered

// The anime style (src/char/anime.js): a longer wind-up that everyone can see coming, then the whole distance crossed in a blink and a long frozen finish.
// dash: metres covered in the last `burst` seconds before the blow. past: how far a flat cut carries on behind the opponent.
export const FLAIR = {
  wind: 1.38, chain: 0.62, last: 1.35, recover: 1.6, burst: 0.10, past: 1.7, sprint: 1.25,
  dash: { near: 1.6, slash: 2.2, cross: 1.9, lunge: 3.4, plunge: 4.0, back: 2.2, bash: 2.8, diag: 2.3, flat: 3.0, rise: 2.6, over: 1.4, sweep: 2.4, thrust: 3.4, spin: 2.6, leap: 4.2 },
  dodge: { side: [1.25, 1.25], back: [1.55, 1.75], slide: [1.30, 1.25], roll: [1.25, 1.15] },   // distance, time
};
