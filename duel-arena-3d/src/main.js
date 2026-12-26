// Dawnline: a 3D duel arena. This file is the director: it switches between title, choosing, fighting, lesson and results.
import * as THREE from 'three';
import css from './ui/style.css'; import { loadFonts } from './ui/fonts.js'; import { Screens } from './ui/screens.js'; import { h } from './ui/dom.js';
import { Stage } from './engine/stage.js'; import { Sound } from './engine/sound.js'; import { ARENAS, arenaById, openArena } from './world/arenas/index.js'; import { Effects } from './world/fx.js';
import { Eye } from './play/camera.js'; import { Input } from './play/input.js'; import { Hud } from './play/hud.js'; import { Match } from './play/match.js'; import { Lesson } from './play/lesson.js'; import { portraits } from './play/portraits.js'; import { ROSTER, LADDER, DIFFICULTY } from './play/roster.js'; import { clamp, lerp, wrap } from './game/duel.js';
const PI = Math.PI, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, tick = () => new Promise(r => setTimeout(r));
const FOE = { ren: { temper: 'elf', tell: 1.8, axis: PI }, alden: { axis: PI * 0.86 }, borin: { axis: PI * 1.0 }, sylwen: { axis: -2.75 }, garrok: { axis: -2.2 }, herald: { axis: -PI / 2 } }; for (const l of LADDER) Object.assign(FOE[l.who], { temper: l.temper, tell: l.tell, level: l.level });
const HINTS = ['[MOUSE] pick a spot', '[LEFT] strike', '[RIGHT] guard', '[SPACE] dodge', '[F] kick', '[E] disarm', '[R] bind wounds', '[H] hide this'];
const store = { get(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem('dawnline-' + k) || '{}') }; } catch { return { ...d }; } }, set(k, v) { try { localStorage.setItem('dawnline-' + k, JSON.stringify(v)); } catch { /* private window: nothing is kept */ } } };

export class App {
  constructor() { this.mode = 'boot'; this.time = 0; this.last = 0; this.paused = false; this.opts = store.get('options', { difficulty: 'normal', first: false, guides: true, sens: 1, volume: 0.8, music: true, blood: 'red', arena: ARENAS[0].id, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, quality: 'auto', hints: true }); this.save = store.get('save', { rung: 0, who: 'ren', weapon: 'long', ranks: [] }); }
  async boot(o = {}) {
    document.head.append(h('style', {}, css)); const load = document.querySelector('.load'); await loadFonts(); await tick();
    const cv = document.body.appendChild(h('canvas', { id: 'view' })), hc = document.body.appendChild(h('canvas', { id: 'hud' })), ui = document.body.appendChild(h('div', { id: 'ui' })); document.body.append(load);
    try { this.stage = new Stage(cv, { keep: o.keep, auto: o.auto ?? true, tier: o.tier ?? 0 }); } catch (e) { load.querySelector('p').textContent = 'This game needs WebGL 2. Please open it in a current version of Chrome, Edge or Firefox with graphics acceleration turned on.'; e.told = true; throw e; }
    cv.addEventListener('webglcontextlost', () => window.trouble?.('the graphics driver restarted. Press F5 to load the game again.'));
    this.opts.arena = arenaById(this.opts.arena).id; this.arena = await openArena(this.opts.arena, this.stage.scene, this.stage); await tick(); this.sound = new Sound(); await this.sound.prepare(tick); this.fx = new Effects(this.stage.scene, this.arena); this.eye = new Eye(this.stage.camera); this.faces = portraits(this.stage); this.hud = new Hud(hc, this.faces); this.input = new Input(cv); this.screens = new Screens(ui, this.faces, this.sound); this.mid = new THREE.Vector3(0, 1, 0);
    this.g = { stage: this.stage, arena: this.arena, fx: this.fx, sound: this.sound, eye: this.eye, hud: this.hud, match: null, calm: false }; this.moveIn();
    const size = () => { this.stage.resize(innerWidth, innerHeight); this.hud.resize(innerWidth, innerHeight); }; addEventListener('resize', size); size(); const wake = () => this.sound.start(); addEventListener('pointerdown', wake); addEventListener('keydown', wake); this.wire(); for (const k of Object.keys(this.opts)) this.apply(k, this.opts[k], true);
    this.title(); this.fx.warm(); this.frame(performance.now(), true); this.fx.clear(); load.style.opacity = 0; setTimeout(() => load.remove(), 600); if (!o.manual) { const loop = now => { requestAnimationFrame(loop); this.frame(now); }; requestAnimationFrame(loop); }
  }
  wire() {
    const I = this.input, me = () => this.match?.f[0], live = () => (this.mode === 'fight' || this.mode === 'lesson') && !this.paused && !this.match.duel.over; for (const k of ['strike', 'dodge', 'kick', 'disarm']) I.on(k, () => { if (live()) me().press(k); else if (this.mode === 'intro') this.skipIntro(); });
    for (const [k, x, y] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) I.on(k, () => { if (!I.enabled) this.screens.move(x, y); }); const act = I.handlers.dodge; I.on('dodge', () => { if (I.enabled) act(); else if (I.device === 'pad') document.activeElement?.click?.(); });   // menus by arrow keys or gamepad
    I.on('click', () => { if ((this.mode === 'fight' || this.mode === 'lesson' || this.mode === 'intro') && !this.paused) I.lock(); }); I.on('next', () => { if (this.mode === 'intro') this.skipIntro(); }); I.on('skip', () => { if (this.mode === 'lesson' && !this.paused) this.lesson?.skip(); });
    I.on('view', () => { if (live()) { this.opts.first = !this.opts.first; this.apply('first', this.opts.first); } }); I.on('mute', () => { const m = this.sound.mute(); this.toast(m ? 'Sound off' : 'Sound on'); }); I.on('hints', () => { this.opts.hints = !this.opts.hints; this.apply('hints', this.opts.hints); });
    I.on('pause', () => { if (this.paused) this.resume(); else this.pause(); }); I.on('unlock', () => { if (live() || this.mode === 'intro') this.pause(); }); I.on('blur', () => { if (live()) this.pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && live()) this.pause(); });
  }
  apply(k, v, quiet) {
    if (k === 'first') { this.eye.first = v; this.eye.cut = true; } if (k === 'guides') this.hud.guides = v; if (k === 'sens') this.input.sens = v; if (k === 'volume') { this.sound.vol.master = v; if (!this.sound.muted) this.sound.mute(false); } if (k === 'music') this.sound.setMusic(v); if (k === 'calm') this.g.calm = this.eye.calm = v;
    if (k === 'blood') { this.fx.gore = v !== 'off'; this.fx.blood = v === 'ink' ? '#1c1430' : '#b3121f'; this.arena.floor.material.uniforms.uBlood.value.set(v === 'ink' ? '#1c1430' : '#a80f20'); } if (k === 'quality') { this.stage.auto = v === 'auto'; if (v !== 'auto') this.stage.setTier({ high: 0, mid: 3, low: 5 }[v]); } if (k === 'hints') this.hintLine(); if (k === 'arena' && v !== this.arena.id) this.travel(v);
    if (!quiet) store.set('options', this.opts);
  }
  hintLine() { this.hintEl?.remove(); this.hintEl = null; if (this.opts.hints && this.mode === 'fight' && !this.paused) this.hintEl = this.screens.hints(HINTS); }
  // ---- the place: everything that has to know which arena it is in
  moveIn() { const a = this.fx.arena = this.g.arena = this.arena; a.onThunder = () => this.sound.play('thunder', { v: 0.32, wait: 0.5 + Math.random() * 0.8, wet: 0 }); this.sound.place(a.settings); this.apply('blood', this.opts.blood, true); if (this.mode === 'pick') this.stage.sun(0.50, 0.62, -0.60); else this.stage.sun(); }
  async travel(id) {                                          // the picture stands still for the half second it takes to build; the last choice wins
    this.goal = id; if (this.moving) return; this.moving = true; const veil = this.screens.veil(true); await new Promise(r => setTimeout(r, 170));
    try { while (this.arena.id !== this.goal) { const want = this.arena.want; this.arena = await openArena(this.goal, this.stage.scene, this.stage, this.arena); this.arena.want = want; this.fx.clear(); this.moveIn(); await tick(); } } finally { this.moving = false; veil.classList.add('off'); setTimeout(() => veil.remove(), 400); }
  }
  toast(t) { this.toastEl?.remove(); this.toastEl = this.screens.add(h('div', { class: 'toast' }, t), 1300); }
  swap(m) { this.match?.dispose(); this.match = this.g.match = m; this.fx.clear(); this.hud.clear(); this.stage.fx.uSat.value = 1; this.eye.trauma = 0; this.sound.muffle(false, 0.05); }
  play(on) { this.input.enabled = on; this.input.release(); this.stage.r.domElement.style.cursor = on ? 'none' : ''; if (!on) this.input.unlock(); }

  // ---- title: two computer fighters duel behind the menu
  title() {
    this.mode = 'title'; this.paused = false; this.play(false); this.hud.label = ''; this.stage.sun(); this.demo(); this.arena.want = 0.12; this.sound.mood(0); this.sound.bedLevel('crowd', 0.05);
    this.screens.title({ ladder: () => { Object.assign(this.save, { rung: 0, ranks: [] }); this.choose(true); }, resume: () => this.choose(true), single: () => this.choose(false), lesson: () => this.teach(), help: () => this.screens.help(() => this.title2()), options: () => this.screens.options(this.opts, (k, v) => this.apply(k, v), () => this.title2()), places: () => this.screens.places(this.opts.arena, id => this.place(id), () => this.title2()) }, this.save, arenaById(this.opts.arena).name);
  }
  place(id) { this.opts.arena = id; this.apply('arena', id); }
  title2() { const m = this.match; this.match = null; this.keep = m; const d = this.demo; this.demo = () => { this.match = this.g.match = this.keep; }; this.title(); this.demo = d; }
  demo() {
    const sets = [['ren', 'herald'], ['sylwen', 'garrok'], ['borin', 'sylwen'], ['alden', 'ren'], ['garrok', 'herald']], [a, b] = sets[(this.demoN = (this.demoN ?? -1) + 1) % sets.length], A = q => ({ who: q, temper: { ren: 'elf', herald: 'herald', garrok: 'orc', borin: 'dwarf', sylwen: 'elf', alden: 'dwarf' }[q], tell: 1.25 });
    this.swap(new Match(this.g, A(a), A(b), { quiet: true, axis: PI * 0.5 + this.demoN * 0.7, gap: 2.0 })); const m = this.match; let ang = m.o.axis + PI / 2; this.eye.stage((t, pos, look) => { const c = this.centre(m), [p, q] = m.f; if (!m.duel.over) { let e = wrap(Math.atan2(q.x - p.x, q.z - p.z) + PI / 2 - ang); if (Math.abs(e) > PI / 2) e -= Math.sign(e) * PI; ang += e * (1 - Math.exp(-0.9 * this.dt)); } const a = ang + 0.22 * Math.sin(t * 0.13), d = this.wide = lerp(this.wide || 4.9, 4.8 + clamp(m.duel.dist() - 2.2, 0, 4) * 1.15, 1 - Math.exp(-1.6 * this.dt)), rx = Math.cos(a), rz = -Math.sin(a); pos.set(c.x + Math.sin(a) * d, 1.45 + 0.12 * Math.sin(t * 0.3), c.z + Math.cos(a) * d); const r = Math.hypot(pos.x, pos.z); if (r > 12) { pos.x *= 12 / r; pos.z *= 12 / r; } look.set(c.x - rx * 1.25, 1.12, c.z - rz * 1.25); return 38; });
  }
  centre(m) { const [a, b] = m.f, k = 1 - Math.exp(-4 * (this.dt || 0.016)); const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; if (this.midOf !== m) { this.midOf = m; this.mid.set(x, 1, z); } this.mid.x += (x - this.mid.x) * k; this.mid.z += (z - this.mid.z) * k; return this.mid; }

  // ---- choosing: both fighters stand in the arena and turn to the camera
  choose(ladder) {
    this.mode = 'pick'; this.play(false); const s = this.save, foe = ladder ? LADDER[s.rung].who : this.single?.foe || 'garrok'; const cfg = this.cfg = { ladder, me: s.who, meWeapon: s.weapon, foe, foeWeapon: ladder ? ROSTER[foe].weapon : this.single?.foeWeapon || ROSTER[foe].weapon, difficulty: this.opts.difficulty }; this.sound.mood(0); this.pose(cfg);
    this.screens.pick(cfg, { ladder, rung: s.rung, arena: () => this.opts.arena, place: id => this.place(id), change: (c, same) => { if (c.difficulty !== this.opts.difficulty) { this.opts.difficulty = c.difficulty; this.apply('difficulty', c.difficulty); } if (!same) this.pose(c); }, back: () => this.title(), start: () => { if (this.moving) return; s.who = cfg.me; s.weapon = cfg.meWeapon; store.set('save', s); if (!ladder) this.single = { foe: cfg.foe, foeWeapon: cfg.foeWeapon }; this.input.lock(); this.start(cfg); } });
  }
  pose(c) {
    this.stage.sun(0.50, 0.62, -0.60); this.swap(new Match(this.g, { who: c.me, weapon: c.meWeapon }, { who: c.foe, weapon: c.foeWeapon }, { quiet: true, active: false })); const m = this.match, cam = new THREE.Vector3(0, 1.75, -5.2); m.f.forEach((f, i) => { f.x = i ? -1.04 : 1.04; f.z = 0; f.yaw = PI + (i ? -0.42 : 0.42) * -1; }); m.actors.forEach((a, i) => { a.eyesOn = cam; for (let k = 0; k < 40; k++) a.update(1 / 40, m.actors[1 - i]); });
    this.eye.stage((t, pos, look) => { pos.set(Math.sin(t * 0.35) * 0.10, 1.32, -5.25); look.set(0, 0.60, 0); return 34; });
  }

  // ---- the duel
  start(cfg) {
    const D = DIFFICULTY[cfg.difficulty] || DIFFICULTY.normal, F = FOE[cfg.foe]; this.stage.sun(); this.screens.clear(); this.swap(new Match(this.g, { who: cfg.me, weapon: cfg.meWeapon, level: 10 }, { who: cfg.foe, weapon: cfg.foeWeapon, temper: F.temper, tell: Math.max(1, F.tell * D.tell), level: (F.level || 10) + D.level }, { axis: F.axis, react: D.react, active: false }));
    const m = this.match; m.actors.forEach(a => { a.ready = 0; }); this.mode = 'intro'; this.t = 0; this.cards = 0; this.play(true); this.input.stick = [0, 0]; this.hud.show = 0; this.hud.label = cfg.ladder ? `RUNG ${this.save.rung + 1} OF 5` : ''; this.fought = 0; this.sound.mood(-1); this.sound.bedLevel('crowd', 0.16); this.arena.want = 0.35; this.sound.play('don', { v: 0.7 });
    const ax = F.axis, fx = Math.sin(ax), fz = Math.cos(ax), rx = -fz, rz = fx, [me, foe] = m.actors; // a: whose face, s: which way that fighter looks (-1 towards the foe's end), cam and aside: camera and picture centre, sideways
    const face = (a, s, cam, aside, k, pos, look) => { const d = 1.75 - k * 0.12; pos.set(a.f.x - s * fx * d + rx * cam, a.head.y - 0.42 - k * 0.05, a.f.z - s * fz * d + rz * cam); look.set(a.f.x + rx * aside, a.head.y - 0.10, a.f.z + rz * aside); return 40; };
    this.eye.stage((t, pos, look) => { t = this.t; if (t < 1.75) return face(foe, 1, 1.05, 0.40, t, pos, look); if (t < 3.4) return face(me, -1, -0.75, 0.40, t - 1.75, pos, look); const k = smooth((t - 3.4) / 0.75), a = ax + PI + (1 - k) * 1.5, d = lerp(4.4, 2.4, k), c = lerp(1, 0, k); pos.set(me.f.x + Math.sin(a) * d + rx * 1.16 * k, lerp(2.3, 1.74, k), me.f.z + Math.cos(a) * d + rz * 1.16 * k); look.set(lerp(0, foe.f.x, 0.86 - c * 0.5) + rx * 0.1, 1.15, lerp(0, foe.f.z, 0.86 - c * 0.5) + rz * 0.1); return 50; });
  }
  intro(real) {
    const m = this.match, c = this.cfg; this.t += real; const t = this.t; if (this.cards === 0 && t > 0.15) { this.cards = 1; this.card = this.screens.nameCard(c.foe, true, c.foeWeapon); } if (this.cards === 1 && t > 1.75) { this.cards = 2; this.card.remove(); this.card = this.screens.nameCard(c.me, false, c.meWeapon); this.sound.play('don', { v: 0.7 }); } if (this.cards === 2 && t > 3.4) { this.cards = 3; this.card.remove(); this.sound.play('dodge', { v: 0.4 }); }
    m.actors.forEach(a => { a.ready = clamp((t - 2.7) / 0.9, 0, 1); }); if (this.cards === 3 && t > 3.75) { this.cards = 4; this.screens.begin('始', 'BEGIN'); this.sound.play('gong', { v: 0.8, vary: 0 }); this.arena.roar(0.9); } this.hud.show = clamp((t - 3.8) / 0.3, 0, 1);
    if (t > 4.15) { m.active = true; m.actors.forEach(a => { a.ready = 1; }); this.eye.stage(null); this.eye.cut = true; this.hud.show = 1; this.mode = 'fight'; this.sound.mood(1); this.arena.want = 0.18; this.hintLine(); m.brains[1].nextAttack = m.duel.time + 1.5; }
  }
  skipIntro() { if (this.t < 3.4) { this.t = 3.4; this.card?.remove(); this.cards = 3; } }
  // the last blow, then the winner
  ending(m) {
    const w = m.winner, a = m.actors[w], b = m.actors[1 - w], dx = b.f.x - a.f.x, dz = b.f.z - a.f.z, y = Math.atan2(dx, dz), c = new THREE.Vector3((a.f.x + b.f.x) / 2, 1, (a.f.z + b.f.z) / 2); let s = 1; { const p = q => Math.hypot(c.x + Math.sin(y + q * PI / 2) * 3.4, c.z + Math.cos(y + q * PI / 2) * 3.4); if (Math.abs(p(1) - p(-1)) > 1.5) s = p(1) < p(-1) ? 1 : -1; else s = Math.sin(y + PI / 2) > 0 ? 1 : -1; }
    this.eye.stage((t, pos, look) => { if (t < 2.7) { const k = smooth(t / 2.7), q = y + s * (PI / 2 - 0.25 + k * 0.35), d = 3.3 - k * 0.35; pos.set(c.x + Math.sin(q) * d, 1.12 - k * 0.25, c.z + Math.cos(q) * d); look.set(c.x + dx * 0.10, 0.98 - k * 0.18, c.z + dz * 0.10); return 44; } const k = smooth((t - 2.7) / 5), f = a.f, q = f.yaw + s * (0.55 - k * 0.28), d = 2.7 - k * 0.3; pos.set(f.x + Math.sin(q) * d, 0.72, f.z + Math.cos(q) * d); const r = Math.hypot(pos.x, pos.z); if (r > 11.8) { pos.x *= 11.8 / r; pos.z *= 11.8 / r; } const o = -0.72, rx = Math.cos(q), rz = -Math.sin(q); look.set(f.x + rx * o, 1.18, f.z + rz * o); return 42; });
    this.mode = 'over'; this.t = 0; this.shown = false; this.hintEl?.remove(); this.hintEl = null;
  }
  over(real) {
    this.t += real; this.hud.show = clamp(1 - this.t / 0.5, 0, 1); if (this.t > 2.4 && this.t < 9) this.sound.mood(-1); if (this.shown || this.t < 4.3) return; this.shown = true; this.play(false); const m = this.match, won = m.winner === 0, f = m.f[0], S = f.stats, sec = this.fought, c = this.cfg, s = this.save;
    const pts = 34 + 26 * clamp(f.blood / f.maxBlood, 0, 1) + 9 * S.perfect + 6 * S.disarms + 4 * S.dodged + clamp(24 - (sec - 18) * 0.45, 0, 24) + (m.duel.cause === 'heart' ? 8 : 0) - 4 * S.taken, rank = pts >= 88 ? 'S' : pts >= 70 ? 'A' : pts >= 52 ? 'B' : 'C';
    const how = { heart: won ? 'A single cut to the heart.' : 'It went through the heart. The slowest strike there is, next time guard the middle.', bleed: won ? 'They ran out of blood before you ran out of patience.' : 'You bled out. Bind your wounds with R while they are off balance.', wounds: won ? 'One wound too many.' : 'One wound too many. Watch the ring and guard its side.', laststand: won ? 'Their last stand ran out.' : 'Your last stand ran out. R still binds wounds in those ten seconds.' }[m.duel.cause] || '';
    const stats = [[`${sec.toFixed(0)} s`, 'length'], [`${S.landed}/${S.strikes}`, 'strikes landed'], [String(S.blocked + S.perfect), 'blocked'], [String(S.perfect), 'perfect blocks'], [String(S.dodged), 'dodged']]; const leave = ['Title', () => this.title(), true]; let buttons, head = won ? 'Victory' : 'Defeat', line = how, sign = won ? '勝' : '敗';
    if (c.ladder) { if (won) { s.ranks[s.rung] = rank; s.rung++; if (s.rung >= LADDER.length) { sign = '暁'; head = 'Dawn holds'; line = `The Herald is down and the west is quiet, for one night. Ranks: ${s.ranks.join(' ')}`; buttons = [['Climb again', () => { Object.assign(s, { rung: 0, ranks: [] }); store.set('save', s); this.choose(true); }], leave]; } else buttons = [[`Next: ${ROSTER[LADDER[s.rung].who].name}`, () => this.choose(true)], leave]; store.set('save', s); } else buttons = [['Try again', () => { this.input.lock(); this.start(c); }], ['Change fighter', () => this.choose(true), true], leave]; }
    else buttons = [['Again', () => { this.input.lock(); this.start(c); }], ['Change fighters', () => this.choose(false), true], leave]; this.screens.end({ won, sign, head, line, stats, rank: won ? rank : null, buttons, color: won ? '#f0a030' : '#d8232f' });
  }

  // ---- lesson
  teach() {
    this.input.lock(); this.stage.sun(); this.screens.clear(); this.cfg = { me: this.save.who, meWeapon: this.save.weapon, foe: 'alden' }; this.swap(new Match(this.g, { who: this.save.who, weapon: this.save.weapon, level: 10 }, { who: 'alden', weapon: 'long', level: 10 }, { axis: PI * 0.86, immortal: 'both' })); this.mode = 'lesson'; this.play(true); this.input.stick = [0, 0]; this.eye.stage(null); this.hud.show = 1; this.hud.label = 'LESSON'; this.sound.mood(0); this.arena.want = 0.08; this.sound.bedLevel('crowd', 0.04); this.screens.begin('学', 'LESSON');
    this.lesson = new Lesson(this.match, (L, fresh) => { if (this.mode === 'lesson') this.screens.talk(L, fresh); }, () => { this.mode = 'taught'; this.play(false); const m = this.match; this.eye.stage((t, pos, look) => { const f = m.f[1]; pos.set(f.x + Math.sin(f.yaw + 0.5) * 2.5, 1.1, f.z + Math.cos(f.yaw + 0.5) * 2.5); look.set(f.x + Math.cos(f.yaw + 0.5) * -0.8, 1.2, f.z - Math.sin(f.yaw + 0.5) * -0.8); return 42; }); this.screens.end({ won: true, sign: '師', head: 'Lesson over', line: '“That is all I have. The rest you learn by not dying. The ladder is open, and I am standing on its first rung.”', stats: [], rank: null, color: '#7fb08c', buttons: [['Start the ladder', () => { Object.assign(this.save, { rung: 0, ranks: [] }); this.choose(true); }], ['Lesson again', () => this.teach(), true], ['Title', () => this.title(), true]] }); });
  }

  pause() {
    if (this.paused || !(this.mode === 'fight' || this.mode === 'lesson' || this.mode === 'intro')) return; this.paused = true; const was = this.mode; this.play(false); this.sound.muffle(true); this.hintEl?.remove(); this.hintEl = null; this.card?.remove(); const talk = this.screens.talkEl;
    const menu = () => this.screens.pause({ resume: () => this.resume(), again: () => { this.paused = false; this.input.lock(); this.sound.muffle(false); was === 'lesson' ? this.teach() : this.start(this.cfg); }, options: () => this.screens.options(this.opts, (k, v) => this.apply(k, v), menu), quit: () => { this.sound.muffle(false); this.title(); } }, was === 'lesson' ? 'From the first step' : null); menu(); this.talkWas = talk;
  }
  resume() { if (!this.paused) return; this.paused = false; this.screens.clear(); this.play(true); this.input.lock(); this.sound.muffle(false); this.hintLine(); if (this.mode === 'lesson') this.screens.talk(this.lesson, true); }

  frame(now, first) {
    const ms = first ? 16.7 : now - this.last; this.last = now; const real = clamp(ms / 1000, 0, 0.1); if (!document.hidden) this.stage.watch(ms); this.step(real);
  }
  step(real) {
    if (this.moving) return; this.dt = real; const m = this.match; this.input.anchor = this.hud.anchor; this.input.poll();
    if (!this.paused) {
      this.time += real; if (this.mode === 'fight' || this.mode === 'lesson') { this.input.drive(m.f[0]); } if (this.mode === 'intro') this.intro(real); if (this.mode === 'fight' && !m.duel.over) this.fought += m.dt || 0; if (this.mode === 'lesson') this.lesson.update(m.dt || 0);
      m.update(real); if (this.mode === 'fight' && m.winner !== undefined) this.ending(m); if (this.mode === 'over') this.over(real); if (this.mode === 'title' && m.winner !== undefined && m.t - m.endAt > 5.2) this.demo();
      const M = this.match; this.arena.update(real, this.time); this.eye.update(real, M.me(), M.foe(), this.input.enabled ? this.input.stick : null); const fp = this.eye.first && !this.eye.shot; M.me().model.hideHead(fp); for (const a of M.actors) a.model.u.uFade.value = fp && a === M.me() ? 1 : clamp((a.head.distanceTo(this.stage.camera.position) - 0.5) / 0.55, 0.12, 1);   // thin out a body that stands in front of the lens
      M.grade(real, this.stage); this.fx.update(M.dt); if (!this.blind) this.stage.render(); const show = this.mode === 'fight' || this.mode === 'lesson' || this.mode === 'intro' || this.mode === 'over'; if (this.blind) { this.hud.age(real); this.hud.place(M, this.eye); return; } if (show) this.hud.draw(real, M, this.eye, this.input); else this.hud.wipe();
    }
  }
}
