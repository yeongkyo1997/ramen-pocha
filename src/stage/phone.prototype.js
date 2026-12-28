// 시제품: 버릴 코드다. 물음은 "장사 중에 전화가 울리면 무엇을 하게 되는가?" (이슈 #12)
// 전화 받는 조작 세 가지를 ?variant=A|B|C 로 바꿔 본다. A 누르면 적힌다, B 듣고 기억한다, C 들고 있어야 들린다.
// 조리는 #8에서 고른 방식(누르고 있다가 떼기)이다. prototype/cooking 브랜치에서 가져왔다.
import * as THREE from 'three';
import { loadPocha } from './pocha';

const $ = (s) => document.querySelector(s);
const frame = $('#frame'), canvas = $('canvas'), marks = $('#marks'), bar = $('#bar');
const q = new URLSearchParams(location.search);
const real = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('real', real);
const variant = 'C'; let mode = q.get('variant') ?? 'A', size = real ? 'full' : (q.get('size') ?? 'full');
let crowd = +(q.get('crowd') ?? 2), timed = q.get('timed') === '1', gauge = q.get('gauge') !== '0', pace = +(q.get('pace') ?? 8), muted = false;
const names = { A: '누르면 적힌다', B: '듣고 기억한다', C: '들고 있어야 들린다' };
const COOK = ' → 포장 그릇을 골라 조리 → 포장 그릇을 꾹 눌러 뚜껑 닫기';
const hints = { A: '전화 누르기 → 쪽지에 적힘' + COOK, B: '전화 누르기 → 말풍선이 사라지기 전에 외우기 (다시 누르면 되묻기, 배달원이 6초 빨라짐)' + COOK, C: '전화를 누르고 있는 동안만 들리고 적힘 (떼면 멈춤)' + COOK };
const MENUS = [
  ['간장 라멘', 'soy', 1, 1, 0], ['파 라멘', 'soy', 2, 1, 0], ['돈코츠 라멘', 'pork', 1, 0, 1], ['차슈 라멘', 'pork', 1, 0, 2], ['모둠 라멘', 'pork', 1, 1, 1],
];
const BROTH = { soy: ['간장', 0x7a3b16], pork: ['돼지뼈', 0xe6cfa0] };
const TOPS = { scallion: '파', egg: '달걀', chashu: '차슈' };
const PATIENCE = 45, RING = 10, RIDE = 45, STAY = 15, TALK = 3, ASK_AGAIN = 6;

/* ---------- 장면 ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12141f);
const pocha = await loadPocha();
pocha.setGlow(1);
const ground = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
scene.add(new THREE.HemisphereLight(0xffe9d2, 0x5a5468, 1.5), ground, pocha.root);
const front = new THREE.PointLight(0xffc27a, 1.4, 4); front.position.set(0, 1.45, 0.1); scene.add(front);
const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.12);
pocha.root.getObjectByName('cart').traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = [cut]; o.material.side = THREE.DoubleSide; } });
for (const n of ['lantern_fl', 'lantern_fr', 'lantern_rl', 'lantern_rr', 'basket_left', 'basket_right']) pocha.root.getObjectByName(n).visible = false;

const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra });
const mesh = (geo, color, x = 0, y = 0, z = 0, extra) => { const m = new THREE.Mesh(geo, mat(color, extra)); m.position.set(x, y, z); return m; };
const tel = new THREE.Group(); tel.position.set(0.71, 0.765, -0.52);
const handset = new THREE.Group(); handset.position.y = 0.085;
handset.add(mesh(new THREE.BoxGeometry(0.17, 0.022, 0.035), 0xa82420), mesh(new THREE.BoxGeometry(0.04, 0.035, 0.05), 0xa82420, -0.07, -0.01), mesh(new THREE.BoxGeometry(0.04, 0.035, 0.05), 0xa82420, 0.07, -0.01));
tel.add(mesh(new THREE.BoxGeometry(0.15, 0.06, 0.14), 0xc9302c, 0, 0.03, 0), mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16), 0xf4ecd4, 0, 0.062, -0.03), handset); scene.add(tel);
const rider = new THREE.Group(); rider.position.set(2.4, 0, 0.8);
rider.add(mesh(new THREE.CapsuleGeometry(0.13, 0.32, 4, 10), 0x2f8f83, 0, 0.75, 0), mesh(new THREE.IcosahedronGeometry(0.11, 1), 0xe8b98f, 0, 1.13, -0.02), mesh(new THREE.SphereGeometry(0.135, 12, 8, 0, 6.3, 0, 1.5), 0xf2f2f2, 0, 1.17, 0), mesh(new THREE.BoxGeometry(0.2, 0.2, 0.16), 0xe8591c, 0.02, 0.86, 0.2)); scene.add(rider);

scene.add(mesh(new THREE.BoxGeometry(0.9, 0.034, 0.26), 0xd9b987, -0.09, 0.768, -0.5));
for (const [x, c] of [[-0.213, 0x7a3b16], [-0.56, 0xe6cfa0]]) scene.add(mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.004, 24), c, x, 1.06, 0.23, { roughness: 0.3 }));
for (const x of [0.33, 0.635]) scene.add(mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.004, 20), 0xcfe0e6, x, 0.775, -0.2, { roughness: 0.2 }));
const noodleGeo = () => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.018 + (i % 3) * 0.011, 0.007, 5, 12), mat(0xf2d98a)); t.rotation.set(Math.PI / 2 + Math.sin(i * 5) * 0.4, Math.cos(i * 7) * 0.4, 0); t.position.set(Math.sin(i * 2.4) * 0.012, i * 0.005, Math.cos(i * 2.4) * 0.012); g.add(t); } return g; };
const RAW = new THREE.Color(0xfff2c4), DONE = new THREE.Color(0xf5c84a), MUSH = new THREE.Color(0xb59a78);
const tint = (g, t) => { const c = t < pace ? RAW.clone().lerp(DONE, Math.max(0, t / pace)) : DONE.clone().lerp(MUSH, Math.min(1, Math.max(0, (t - pace * 1.3) / (pace * 0.6)))); g.children.forEach((m) => m.material.color.copy(c)); };

const BASKET = [[0.33, 0.8, -0.2], [0.635, 0.8, -0.2]];
const baskets = BASKET.map((p) => {
  const g = new THREE.Group(); g.position.set(...p);
  const net = mesh(new THREE.CylinderGeometry(0.066, 0.05, 0.075, 14, 3, true), 0xd6d9dc, 0, 0, 0, { wireframe: true, side: THREE.DoubleSide });
  const rim = mesh(new THREE.TorusGeometry(0.067, 0.006, 6, 18), 0xe8eaec, 0, 0.038, 0); rim.rotation.x = Math.PI / 2;
  const handle = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.13), 0x7a4a2a, 0, 0.065, -0.115); handle.rotation.x = 1.15;
  const n = noodleGeo(); n.scale.setScalar(1.3); n.visible = false; g.add(net, rim, handle, n); scene.add(g);
  return { g, n, home: g.position.clone(), t: null, wet: 1, lift: 0, over: 0, rang: false };
});
const BOWL = [[0.2, 0.787, -0.5], [-0.09, 0.787, -0.5], [-0.38, 0.787, -0.5], [0.48, 0.772, -0.5]];
const lathe = new THREE.LatheGeometry([[0.045, 0], [0.05, 0.012], [0.09, 0.045], [0.108, 0.082], [0.102, 0.082], [0.084, 0.05], [0.04, 0.018], [0, 0.016]].map((p) => new THREE.Vector2(...p)), 22);
const bowls = BOWL.map((p, i) => {
  const g = new THREE.Group(); g.position.set(...p);
  const body = mesh(lathe, i === 3 ? 0xf1ede2 : 0xc23a2a, 0, 0, 0, { side: THREE.DoubleSide });
  const soup = mesh(new THREE.CylinderGeometry(1, 1, 0.002, 22), 0x7a3b16, 0, 0.02, 0, { roughness: 0.3 });
  const line = mesh(new THREE.TorusGeometry(0.0955, 0.0022, 5, 28), 0xfff3df, 0, 0.066, 0); line.rotation.x = Math.PI / 2;
  const n = noodleGeo(); n.position.y = 0.052; n.scale.set(1.6, 0.7, 1.6);
  const tops = new THREE.Group();
  const glow = mesh(new THREE.TorusGeometry(0.122, 0.006, 6, 30), 0xffb02e, 0, 0.004, 0, { emissive: 0xffb02e }); glow.rotation.x = Math.PI / 2;
  g.add(body, soup, line, n, tops, glow); scene.add(g);
  return { g, soup, n, tops, glow, home: g.position.clone(), s: null };
});
const piece = (k) => {
  if (k === 'scallion') { const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const r = mesh(new THREE.TorusGeometry(0.008, 0.0032, 4, 8), i % 2 ? 0x5fae3a : 0xa9d66a, Math.sin(i * 2.4) * 0.022, i * 0.0008, Math.cos(i * 2.4) * 0.022); r.rotation.x = 1.4; g.add(r); } return g; }
  if (k === 'egg') { const g = new THREE.Group(); const w = mesh(new THREE.SphereGeometry(0.027, 12, 8, 0, 6.3, 0, 1.57), 0xfff4e0); w.rotation.x = Math.PI; w.position.y = 0.012; w.scale.y = 0.6; const y = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.004, 12), 0xf28a1c, 0, 0.013, 0); const face = mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.002, 14), 0xfff4e0, 0, 0.012, 0); g.add(w, face, y); return g; }
  const g = new THREE.Group(); const m = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 14), 0xb8684a); const f = mesh(new THREE.TorusGeometry(0.019, 0.005, 4, 14), 0xf0c0a0, 0, 0.004, 0); f.rotation.x = Math.PI / 2; g.add(m, f); return g;
};
const SPOT = { scallion: [[0.03, 0.03], [-0.005, 0.05], [0.05, 0], [0, 0]], egg: [[-0.045, 0.025], [-0.045, -0.01], [-0.02, 0.05]], chashu: [[0.02, -0.04], [-0.028, -0.042], [0.05, -0.02]] };
const ladle = new THREE.Group();
{ const cup = mesh(new THREE.SphereGeometry(0.045, 14, 8, 0, 6.3, 1.57, 1.57), 0xd0d4d8, 0, 0, 0, { side: THREE.DoubleSide }); const soup = mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.002, 14), 0x7a3b16, 0, -0.006, 0); const h = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2), 0x7a4a2a, 0, 0.08, 0.06); h.rotation.x = 0.7; ladle.add(cup, soup, h); ladle.soup = soup; ladle.visible = false; scene.add(ladle); }
const stream = mesh(new THREE.CylinderGeometry(0.008, 0.012, 1, 8), 0x7a3b16); stream.visible = false; scene.add(stream);

const lid = mesh(new THREE.CylinderGeometry(0.1, 0.112, 0.016, 24), 0xfaf7ee, 0, 0.09, 0); lid.visible = false; bowls[3].g.add(lid);
const SEAT = [0.54, 0, -0.54], CLOTH = [0x3d6b8f, 0x8a5a9c, 0x4f8a5b];
const guests = SEAT.map((x, i) => {
  const g = new THREE.Group(); g.position.x = x;
  g.add(mesh(new THREE.CapsuleGeometry(0.13, 0.32, 4, 10), CLOTH[i], 0, 0.75, 0.8), mesh(new THREE.IcosahedronGeometry(0.115, 1), 0xe8b98f, 0, 1.14, 0.78), mesh(new THREE.IcosahedronGeometry(0.12, 1), 0x2a1c16, 0, 1.18, 0.81));
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.014, 6, 6), 0x1a1210, s * 0.042, 1.14, 0.67));
  scene.add(g); return { g, order: null, wait: 0, hop: 0 };
});

/* ---------- 물방울과 소리 ---------- */
const drops = Array.from({ length: 90 }, () => { const m = mesh(new THREE.SphereGeometry(0.006, 5, 4), 0xbfe3ff, 0, 0, 0, { transparent: true, opacity: 0.8 }); m.visible = false; m.life = 0; m.v = new THREE.Vector3(); scene.add(m); return m; });
function splash(at, n, color = 0xbfe3ff, power = 1) {
  for (const d of drops) { if (n <= 0) break; if (d.life > 0) continue; n--; d.life = 0.5; d.visible = true; d.position.copy(at); d.material.color.set(color); d.v.set((Math.random() - 0.5) * 0.7 * power, Math.random() * 0.8 * power, (Math.random() - 0.5) * 0.7 * power); }
}
const puffs = Array.from({ length: 24 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.phase = i / 24; m.side = i % 2; scene.add(m); return m; });

let ac, noise, boil, pour;
function audio() {
  if (ac) return ac.resume();
  ac = new AudioContext(); const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b;
  const loop = (freq, qv) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = qv; g.gain.value = 0; s.connect(f).connect(g).connect(ac.destination); s.start(); return { f, g }; };
  boil = loop(320, 1.5); pour = loop(700, 3);
}
const tone = (f, at = 0, len = 0.12, type = 'sine', vol = 0.14, to = f) => { if (!ac || muted) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
const hiss = (freq, len = 0.12, vol = 0.25) => { if (!ac || muted) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random()); s.stop(t + len); };
const buzz = (p) => navigator.vibrate?.(p);

/* ---------- 규칙 ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const fresh = () => ({ broth: null, fill: 0, noodle: null, tops: { scallion: 0, egg: 0, chashu: 0 } });
const ZONE = [1, 1.35]; // pace의 배수. 이 사이에 건지면 만점
const cookScore = (t) => { const k = t / pace; return k < ZONE[0] ? clamp(1 - (ZONE[0] - k) / 0.5) : clamp(1 - (k - ZONE[1]) / 0.7); };
const drainScore = (wet, over) => clamp(1 - Math.max(0, wet - 0.12) / 0.88 - over);
const fillScore = (f) => clamp(1 - Math.max(0, Math.abs(f - 1) - 0.06) / 0.4);
let selected, stats, clock, started, ended, phone;
const results = {};
function reset() {
  for (const b of bowls) { b.s = fresh(); b.dirty = true; b.g.position.copy(b.home); }
  for (const b of baskets) { b.t = null; b.wet = 1; b.over = 0; b.lift = 0; }
  for (const [i, g] of guests.entries()) { g.order = null; g.wait = i < crowd ? 0.3 + i * 5 : Infinity; }
  selected = 0; clock = 0; started = false; ended = false; held = null;
  stats = { sold: 0, best: 0, good: 0, poor: 0, left: 0, wrong: 0, inputs: 0, miss: 0, time: 0, sent: 0, calls: 0, unanswered: 0, late: 0, badCall: 0, again: 0 };
  phone = { state: 'idle', wait: 5, heard: 0, show: 0, order: null, packed: null, bye: 0 };
  $('#end').className = ''; $('#hint').textContent = hints[mode];
}
function newOrder() {
  const m = MENUS[Math.floor(Math.random() * MENUS.length)], need = { scallion: m[2], egg: m[3], chashu: m[4] }; let ask = '';
  if (Math.random() < 0.25) { if (Math.random() < 0.5 && m[0] !== '파 라멘') { need.scallion = 0; ask = '파 빼기'; } else { const k = ['scallion', 'egg', 'chashu'][Math.floor(Math.random() * 3)]; need[k]++; ask = TOPS[k] + ' 추가'; } }
  return { name: m[0], broth: m[1], need, ask, left: PATIENCE, age: 0 };
}
function pop(at, text, cls = '', sub = '') { const p = at.isVector3 ? toScreen(at) : at, d = document.createElement('div'); d.className = 'pop ' + cls; d.textContent = text; if (sub) { const s = document.createElement('small'); s.textContent = sub; d.append(s); } d.style.left = clamp(p.x, 60, frame.clientWidth - 60) + 'px'; d.style.top = p.y + 'px'; frame.append(d); setTimeout(() => d.remove(), 1700); }
const nope = (at, text) => { stats.miss++; pop(at, text, 'bad2'); tone(150, 0, 0.16, 'square', 0.06); buzz(40); };
const above = (o, h = 0.12) => o.g.position.clone().add(new THREE.Vector3(0, h, 0));

function drop(j) { const b = baskets[j]; b.t = 0; b.wet = 1; b.over = 0; b.rang = false; splash(above(b, 0), 10); hiss(900, 0.3); tone(220, 0, 0.15, 'sine', 0.12, 110); }
function putNoodle(j, i) {
  const b = baskets[j], w = bowls[i];
  if (w.s.noodle) { nope(above(w), '이미 면이 있어요'); return false; }
  const cook = cookScore(b.t), drain = drainScore(b.wet, b.over), raw = b.t < pace * ZONE[0];
  w.s.noodle = { cook, drain, raw, t: b.t, dry: b.over > 0 }; w.dirty = true; w.bump = 1; b.t = null; b.lift = 0;
  const ok = cook > 0.95 && drain > 0.9;
  pop(above(w), ok ? '탱글탱글!' : cook <= 0.95 ? (raw ? '덜 익었어요' : '불었어요') : b.over > 0 ? '면이 식었어요' : '물이 많아요', ok ? 'good' : 'mid');
  if (ok) { tone(660, 0, 0.1); tone(990, 0.07, 0.16); buzz(15); } else tone(260, 0, 0.2, 'triangle', 0.14, 190);
  splash(above(w, 0.08), 5, 0xf5c84a, 0.6); return true;
}
function addTop(k, i) { const w = bowls[i]; if (!w.s.noodle) return nope(above(w), '면이 먼저예요'); w.s.tops[k]++; w.dirty = true; w.bump = 0.6; tone(k === 'chashu' ? 200 : k === 'egg' ? 300 : 520, 0, 0.09, 'triangle', 0.2, k === 'scallion' ? 700 : 120); hiss(k === 'scallion' ? 3500 : 600, 0.06, 0.15); buzz(8); }
function canPour(k, i) { const w = bowls[i]; if (w.s.broth && w.s.broth !== k) { nope(above(w), '다른 육수가 있어요'); return false; } return true; }
function judgePour(i) { const w = bowls[i], f = fillScore(w.s.fill); if (f > 0.95) { pop(above(w), '딱 맞아요!', 'good'); tone(780, 0, 0.12); tone(1170, 0.07, 0.15); buzz(15); } else if (w.s.fill > 1) pop(above(w), '넘쳐요', 'bad2'); }
function judge(s, o) {
  const off = Object.keys(TOPS).reduce((n, k) => n + Math.abs(s.tops[k] - o.need[k]), 0);
  const lost = [[30 * (1 - s.noodle.cook), s.noodle.raw ? '면이 덜 익었어요' : '면이 불었어요'], [10 * (1 - s.noodle.drain), s.noodle.dry ? '면이 식었어요' : '국물이 싱거워요'], [30 * (1 - fillScore(s.fill)), s.fill > 1 ? '국물이 넘쳐요' : '국물이 적어요'], [Math.min(30, 15 * off), '토핑이 달라요']].sort((a, b) => b[0] - a[0]);
  const score = 100 - lost.reduce((n, l) => n + l[0], 0);
  return { lost, grade: score >= 92 ? 'best' : score >= 72 ? 'good' : 'poor' };
}
/* ---------- 전화 ---------- */
const telAt = () => new THREE.Vector3(0.71, 0.95, -0.52), riderAt = () => new THREE.Vector3(0.8, 1.2, 0.7);
const lines = (o) => ['여보세요, 포차죠?', o.name + ' 하나요', o.ask ? o.ask + '요!' : '그대로 주세요'];
function answer() {
  const p = phone;
  if (p.state === 'ring') {
    p.order = p.order ?? { ...newOrder(), left: RIDE };
    if (mode === 'C') return true;
    p.state = 'order'; p.heard = TALK; p.show = mode === 'B' ? 3.5 : 1.5; stats.calls++; tone(600, 0, 0.08); selected = 3; return false;
  }
  if (p.state === 'order' && mode === 'B' && !p.packed) { p.show = 2.5; p.order.left = Math.max(1, p.order.left - ASK_AGAIN); stats.again++; tone(600, 0, 0.08); pop(telAt(), '다시 물었어요', 'mid', '배달원 -' + ASK_AGAIN + '초'); return false; }
  nope(telAt(), '조용하네요'); return false;
}
const ready = () => { const b = bowls[3].s; return phone.state === 'order' && !phone.packed && b.noodle && b.fill >= 0.3; };
function pack() { const s = bowls[3].s, o = phone.order; phone.packed = { wrong: s.broth !== o.broth, ...judge(s, o) }; pop(above(bowls[3]), '딸깍!', 'good', '포장 끝'); tone(900, 0, 0.05, 'square', 0.08); hiss(2500, 0.05); buzz(15); const next = guests.findIndex((g) => g.order); if (next >= 0) selected = next; }
function endCall() { Object.assign(phone, { state: 'idle', wait: 9 + Math.random() * 6, heard: 0, show: 0, order: null, packed: null, bye: 1.2 }); bowls[3].s = fresh(); bowls[3].dirty = true; }
function tickPhone(dt, now) {
  const p = phone; p.show = Math.max(0, p.show - dt); p.bye = Math.max(0, p.bye - dt);
  if (p.state === 'idle' && started) { p.wait -= dt; if (p.wait <= 0) { p.state = 'ring'; p.ring = RING; p.bell = 0; } }
  if (p.state === 'ring') {
    const on = held?.type === 'phone';
    if (on) { const was = Math.floor(p.heard); p.heard += dt; if (Math.floor(p.heard) !== was) tone(420, 0, 0.07, 'triangle', 0.12, 520); if (p.heard >= TALK) { held = null; p.state = 'order'; stats.calls++; selected = 3; tone(700, 0, 0.08); } }
    else { p.ring -= dt; if (now > p.bell) { p.bell = now + 1500; for (let i = 0; i < 6; i++) tone(i % 2 ? 1180 : 940, i * 0.07, 0.07, 'square', 0.05); buzz([60, 60, 60]); } if (p.ring <= 0) { stats.unanswered++; pop(telAt(), '끊겼어요', 'bad2'); tone(300, 0, 0.3, 'triangle', 0.1, 200); endCall(); } }
  }
  if (p.state === 'order') {
    const o = p.order; o.left -= dt; const here = o.left <= STAY;
    if (here && !p.came) { p.came = true; pop(riderAt(), '배달 왔어요!', 'big mid'); tone(500, 0, 0.1, 'square', 0.06); tone(500, 0.15, 0.1, 'square', 0.06); }
    if (here && p.packed && o.left <= STAY - 0.8) {
      const { grade, wrong, lost } = p.packed;
      if (wrong) { stats.badCall++; pop(riderAt(), '주문이 달라요!', 'big bad2', '항의 전화가 왔어요'); tone(180, 0, 0.35, 'sawtooth', 0.1, 90); }
      else { stats.sent++; stats[grade]++; pop(riderAt(), { best: '최고!', good: '좋음', poor: '아쉬움' }[grade], 'big ' + { best: 'good', good: 'mid', poor: 'bad2' }[grade], grade === 'best' ? '팁을 받았어요' : lost[0][1]); tone(523, 0, 0.14); tone(784, 0.1, 0.2); }
      p.came = false; endCall();
    } else if (o.left <= 0) { stats.late++; pop(riderAt(), '그냥 갈게요', 'big bad2', '배달을 놓쳤어요'); tone(240, 0, 0.4, 'triangle', 0.15, 120); p.came = false; if (held?.type === 'lid') held = null; endCall(); }
  }
  if (held?.type === 'lid') { held.t += dt; if (held.t >= 0.6) { held = null; pack(); } }
  const near = p.state === 'order' && p.order.left <= STAY + 1; rider.position.x += ((near || p.bye > 0.6 ? 0.84 : 2.4) - rider.position.x) * Math.min(1, dt * 4); rider.visible = rider.position.x < 2.2;
  handset.position.y = 0.085 + (held?.type === 'phone' || (p.show > 0 && p.state === 'order') ? 0.07 : 0); handset.rotation.z = p.state === 'ring' && held?.type !== 'phone' ? Math.sin(now / 22) * 0.16 : 0;
  lid.visible = !!p.packed || held?.type === 'lid'; lid.position.y = held?.type === 'lid' ? 0.17 - (held.t / 0.6) * 0.08 : 0.09;
}
function drawPhone() {
  const p = phone, esc = (t) => '<div>' + t + '</div>'; let html = '', note = '';
  if (p.state === 'ring' && held?.type !== 'phone') html += '<div class="say ring2" >' + (p.heard ? '여보세요?' : '따르릉!') + '<i style="width:' + (p.ring / RING) * 100 + '%"></i></div>';
  const talk = held?.type === 'phone' ? lines(p.order).slice(0, Math.floor(p.heard) + 1) : p.show > 0 && p.order ? lines(p.order).slice(1) : null;
  if (talk) html += '<div class="say" >' + talk.map(esc).join('') + (held?.type === 'phone' ? '<i style="width:' + (p.heard / TALK) * 100 + '%"></i>' : '') + '</div>';
  if (p.state === 'order' && !talk) {
    const o = p.order, s = bowls[3].s, pc = clamp(o.left / RIDE) * 100, chip = (l, have, need) => (need || have ? '<b class="' + (have > need ? 'bad' : have === need ? 'ok' : '') + '">' + l + (need > 1 || have > need ? ' ' + have + '/' + need : '') + '</b>' : '');
    note = '<div class="t">배달</div>' + (mode === 'B' ? '<div class="n">무슨 주문이었지?</div>' : '<div class="n">' + o.name + (o.ask ? ' <span>' + o.ask + '</span>' : '') + '</div><div class="chips"><b class="' + (!s.broth ? '' : s.broth === o.broth ? 'ok' : 'bad') + '">' + BROTH[o.broth][0] + '</b><b class="' + (s.noodle ? 'ok' : '') + '">면</b>' + Object.keys(TOPS).map((k) => chip(TOPS[k], s.tops[k], o.need[k])).join('') + '</div>')
      + '<div class="r">' + (p.packed ? (o.left > STAY ? '포장 끝 · 배달원 기다리는 중' : '넘기는 중') : o.left > STAY ? '배달원 도착까지 ' + Math.ceil(o.left - STAY) + '초' : '배달원이 기다려요 ' + Math.ceil(o.left) + '초') + '</div><i style="background:linear-gradient(90deg,' + (o.left > STAY ? '#3c9a4a' : '#d0342c') + ' ' + pc + '%,#0003 ' + pc + '%)"><u style="left:' + (STAY / RIDE) * 100 + '%"></u></i>';
    if (ready() && held?.type !== 'lid') { const b = rect('bowl3'); html += '<div class="name lidhint" style="left:' + b.cx + 'px;top:' + (b.y0 - 14) + 'px">꾹 눌러 뚜껑</div>'; }
  }
  $('#hint').style.display = note || html ? 'none' : '';
  const el = $('#note'); el.className = note ? (selected === 3 && !p.packed ? 'show on' : 'show') : ''; if (el.last !== note) { el.innerHTML = note; el.last = note; }
  return html;
}
function serve(i) {
  const w = bowls[i], s = w.s, g = guests[i], o = g.order;
  if (!o) return nope(above(w), '손님이 없어요');
  if (!s.noodle || s.fill < 0.3) return nope(above(w), !s.noodle ? '면이 없어요' : '육수가 모자라요');
  const face = new THREE.Vector3(SEAT[i], 1.2, 0.7);
  if (s.broth !== o.broth) { stats.wrong++; pop(face, '이거 아닌데요', 'big bad2', o.name + '이에요'); tone(180, 0, 0.35, 'sawtooth', 0.1, 90); buzz([40, 40, 40]); w.s = fresh(); w.dirty = true; return; }
  const { lost, grade } = judge(s, o);
  stats.sold++; stats[grade]++; stats.time += o.age;
  pop(face, { best: '최고!', good: '좋음', poor: '아쉬움' }[grade], 'big ' + { best: 'good', good: 'mid', poor: 'bad2' }[grade], grade === 'best' ? '팁을 받았어요' : lost[0][1]);
  if (grade === 'best') { [523, 659, 784, 1047].forEach((f, k) => tone(f, k * 0.08, 0.2)); splash(face, 26, 0xffd23c, 1.6); buzz([15, 30, 30]); } else if (grade === 'good') { tone(523, 0, 0.14); tone(659, 0.1, 0.2); } else tone(300, 0, 0.35, 'triangle', 0.15, 180);
  g.hop = grade === 'best' ? 1 : 0.3; g.order = null; g.wait = 5 + Math.random() * 6; w.s = fresh(); w.dirty = true;
  const next = guests.findIndex((x) => x.order); if (next >= 0) selected = next;
}

/* ---------- 입력 ---------- */
const things = {
  basket0: ['면 1', [0.24, 0.76, -0.29], [0.42, 0.88, -0.12]], basket1: ['면 2', [0.55, 0.76, -0.29], [0.73, 0.88, -0.12]],
  soy: ['간장', [-0.38, 0.93, 0.08], [-0.04, 1.07, 0.38]], pork: ['돼지뼈', [-0.73, 0.93, 0.08], [-0.39, 1.07, 0.38]],
  scallion: ['파', [-0.02, 0.77, -0.33], [0.17, 0.87, -0.12]], chashu: ['차슈', [-0.19, 0.77, -0.33], [-0.05, 0.88, -0.12]], egg: ['달걀', [-0.355, 0.77, -0.33], [-0.21, 0.88, -0.12]],
  phone: ['전화', [0.625, 0.765, -0.61], [0.795, 0.87, -0.44]], bowl3: ['포장', [0.37, 0.765, -0.61], [0.59, 0.86, -0.39]],
  bowl0: ['', [0.08, 0.765, -0.61], [0.32, 0.86, -0.39]], bowl1: ['', [-0.21, 0.765, -0.61], [0.03, 0.86, -0.39]], bowl2: ['', [-0.5, 0.765, -0.61], [-0.26, 0.86, -0.39]],
  guest0: ['', [0.4, 0.8, 0.68], [0.68, 1.3, 0.92]], guest1: ['', [-0.14, 0.8, 0.68], [0.14, 1.3, 0.92]], guest2: ['', [-0.68, 0.8, 0.68], [-0.4, 1.3, 0.92]],
};
const corners = (lo, hi) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]));

function fit(w, h, pad) {
  const s = h > w ? { see: Object.keys(things), pitch: 50, fov: 40 } : { see: Object.keys(things), pitch: 36, fov: 50 };
  const points = s.see.flatMap((k) => corners(things[k][1], things[k][2]));
  const cam = new THREE.PerspectiveCamera(s.fov, w / h, 0.05, 60);
  const target = new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
  const a = THREE.MathUtils.degToRad(s.pitch);
  const dir = new THREE.Vector3(0, Math.sin(a), -Math.cos(a));
  const top = 1 - (2 * pad.top) / h, bottom = -1 + (2 * pad.bottom) / h, side = 1 - 20 / w;
  let d = 3;
  // 화면 요소에 가리지 않는 영역에 꽉 차도록 거리와 겨눌 곳을 되풀이해 맞춘다.
  for (let i = 0; i < 60; i++) {
    cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const ndc = points.map((p) => p.clone().project(cam));
    const xs = ndc.map((p) => p.x), ys = ndc.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const scale = Math.max((x1 - x0) / (2 * side), (y1 - y0) / (top - bottom));
    const half = Math.tan(THREE.MathUtils.degToRad(s.fov / 2)) * d;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    target.addScaledVector(up, ((y0 + y1) / 2 - (top + bottom) / 2) * half * 0.7).addScaledVector(right, ((x0 + x1) / 2) * half * cam.aspect * 0.7);
    d *= 1 + (scale - 1) * 0.7;
  }
  return { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: s.fov };
}


let camera, held = null;
const toScreen = (v) => { const p = v.clone().project(camera); return { x: ((p.x + 1) / 2) * frame.clientWidth, y: ((1 - p.y) / 2) * frame.clientHeight }; };
function rect(k) { const v = corners(things[k][1], things[k][2]).map(toScreen), xs = v.map((p) => p.x), ys = v.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return { k, x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }; }
function pick(x, y, only = /./, grow = 0) { return Object.keys(things).filter((k) => only.test(k)).map(rect).filter((o) => Math.abs(x - o.cx) <= Math.max(o.w, 44) / 2 + grow && Math.abs(y - o.cy) <= Math.max(o.h, 44) / 2 + grow).sort((a, b) => Math.hypot(x - a.cx, y - a.cy) - Math.hypot(x - b.cx, y - b.cy))[0]?.k; }
const ray = new THREE.Raycaster(), plane = new THREE.Plane();
function at3(x, y) { ray.setFromCamera(new THREE.Vector2((x / frame.clientWidth) * 2 - 1, 1 - (y / frame.clientHeight) * 2), camera); plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), new THREE.Vector3(0, 0.95, -0.36)); return ray.ray.intersectPlane(plane, new THREE.Vector3()) ?? new THREE.Vector3(); }
const xy = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

canvas.addEventListener('pointerdown', (e) => {
  audio(); if (ended || held) return; const [x, y] = xy(e), k = pick(x, y); if (!k) return;
  canvas.setPointerCapture(e.pointerId); started = true; stats.inputs++;
  const n = +k.at(-1), base = { id: e.pointerId, x, y, k, n, dir: 0, turn: y };
  if (k === 'phone') { if (answer()) held = { ...base, type: 'phone' }; }
  else if (selected === 3 && phone.packed && (BROTH[k] || TOPS[k])) nope(above(bowls[3]), '이미 포장했어요');
  else if (k.startsWith('basket')) {
    if (baskets[n].t === null) return drop(n);
    if (variant === 'A') { if (bowls[selected].s.noodle) return nope(above(bowls[selected]), '이미 면이 있어요'); baskets[n].wet = 0; splash(above(baskets[n]), 12); hiss(1800, 0.18); return void putNoodle(n, selected); }
    held = { ...base, type: 'basket' }; hiss(1400, 0.15, 0.15);
  } else if (BROTH[k]) {
    if (variant === 'B') held = { ...base, type: 'ladle', left: 1.4 };
    else if (canPour(k, selected)) {
      if (variant === 'A') { const w = bowls[selected]; if (w.s.broth) return nope(above(w), '이미 부었어요'); w.s.broth = k; w.auto = true; } else held = { ...base, type: 'pour' };
    }
  } else if (TOPS[k]) { if (variant === 'B') { held = { ...base, type: 'top', obj: piece(k) }; held.obj.scale.setScalar(1.5); held.obj.position.copy(at3(x, y)); scene.add(held.obj); } else addTop(k, selected); }
  else if (k.startsWith('bowl')) { if (n < 3 && n >= crowd) return; if (n === 3 && ready()) held = { ...base, type: 'lid', t: 0 }; selected = n; tone(440, 0, 0.05, 'triangle', 0.1); if (variant === 'B') held = { ...base, type: 'bowl' }; }
  else if (variant !== 'B') { selected = n; serve(n); }
  if (held) held.p = at3(x, y);
});
canvas.addEventListener('pointermove', (e) => {
  if (!held || held.id !== e.pointerId) return; const [x, y] = xy(e);
  if (held.type === 'basket' && variant === 'B' && baskets[held.n].t !== null) {
    // 위아래로 방향이 바뀔 때마다 물이 털린다.
    const d = Math.sign(y - held.y); if (d && d !== held.dir) { if (held.dir && Math.abs(held.y - held.turn) > 12) { const b = baskets[held.n]; b.wet = Math.max(0, b.wet - 0.25); splash(b.g.position, 9); hiss(1500 + (1 - b.wet) * 1500, 0.1, 0.3); buzz(12); } held.dir = d; held.turn = held.y; }
  }
  held.x = x; held.y = y; held.p = at3(x, y); held.moved = true;
});
function release(e) {
  if (!held || held.id !== e.pointerId) return; const h = held; held = null;
  if (h.type === 'basket') { const b = baskets[h.n]; const i = variant === 'C' ? selected : +(pick(h.x, h.y, /^bowl/, 10)?.at(-1) ?? -1); if (i >= 0) { if (variant === 'C' && b.lift < 0.2) { b.lift = 0; return; } if (i === 3 && phone.packed) { b.lift = 0; return nope(above(bowls[3]), '이미 포장했어요'); } putNoodle(h.n, i); } b.lift = 0; }
  if (h.type === 'ladle' && h.poured !== undefined) judgePour(h.poured);
  if (h.type === 'pour') judgePour(selected);
  if (h.type === 'top') { scene.remove(h.obj); const i = pick(h.x, h.y, /^bowl/, 10); if (i) { selected = +i.at(-1); addTop(h.k, selected); } }
  if (h.type === 'bowl') { const g = pick(h.x, h.y, /^guest/, 24); if (g) { if (+g.at(-1) === h.n) serve(h.n); else nope({ x: h.x, y: h.y }, '다른 손님 거예요'); } }
}
canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
$('#empty').onclick = () => { if (selected === 3 && phone.packed) return; bowls[selected].s = fresh(); bowls[selected].dirty = true; stats.wrong++; hiss(500, 0.3); };

/* ---------- 매 프레임 ---------- */
function flow(i, k, amount) { const s = bowls[i].s; s.broth = k; s.fill = Math.min(1.45, s.fill + amount); }
let last = performance.now(), dripAt = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; let pouring = null;
  if (!ended) {
    if (started) clock += dt;
    if (timed && clock >= 120) finish();
    tickPhone(dt, now);
    for (const [i, g] of guests.entries()) {
      if (g.order) { if (started) { g.order.left -= dt; g.order.age += dt; } if (g.order.left <= 0) { stats.left++; pop(new THREE.Vector3(SEAT[i], 1.2, 0.7), '갈게요…', 'big bad2'); tone(240, 0, 0.4, 'triangle', 0.15, 120); g.order = null; g.wait = 5 + Math.random() * 6; } }
      else if (started || g.wait < 1) { g.wait -= dt; if (g.wait <= 0) { g.order = newOrder(); tone(880, 0, 0.08, 'sine', 0.08); tone(660, 0.09, 0.1, 'sine', 0.08); } }
      g.hop = Math.max(0, g.hop - dt * 1.4); g.g.visible = !!g.order || g.hop > 0; g.g.position.y = Math.abs(Math.sin(g.hop * 9)) * 0.08 * g.hop;
    }
    for (const [j, b] of baskets.entries()) {
      if (b.t !== null) { b.t += dt * (held?.type === 'basket' && held.n === j ? 0.25 : 1); if (!b.rang && b.t >= pace) { b.rang = true; tone(1320, 0, 0.09, 'sine', 0.1); tone(1320, 0.12, 0.12, 'sine', 0.1); } }
      if (held?.type === 'basket' && held.n === j && variant === 'C') { b.lift += dt; b.wet = Math.max(0, b.wet - dt / 1.1); if (b.lift > 1.7) b.over = Math.min(1, b.over + dt * 0.6); if (b.wet > 0 && now > dripAt) { dripAt = now + 60; splash(above(b, -0.03), 2, 0xbfe3ff, 0.3); hiss(1500 + (1 - b.wet) * 1800, 0.05, 0.12); } }
    }
    if (held?.type === 'pour') { flow(selected, held.k, dt * 0.62); pouring = [selected, held.k]; }
    if (held?.type === 'ladle') { const i = pick(held.x, held.y, /^bowl/, 6); if (i && held.left > 0) { const w = +i.at(-1); if (held.blocked !== w) { if (canPour(held.k, w)) { held.poured = w; selected = w; held.left -= dt * 0.62; flow(w, held.k, dt * 0.62); pouring = [w, held.k]; } else held.blocked = w; } } }
    for (const [i, w] of bowls.entries()) if (w.auto) { flow(i, w.s.broth ?? 'soy', dt * 2.2); pouring = [i, w.s.broth]; if (w.s.fill >= 1 || !w.s.broth) { w.s.fill = 1; w.auto = false; tone(500, 0, 0.08); } }
  }
  // 모습
  for (const [j, b] of baskets.entries()) {
    const h = held?.type === 'basket' && held.n === j ? held : null, to = h ? (variant === 'B' ? h.p : b.home.clone().add(new THREE.Vector3(0, 0.13, 0))) : b.home;
    b.g.position.lerp(to, h && variant === 'B' ? 0.6 : 0.25); if (h && variant === 'C') b.g.position.y += Math.sin(now / 35) * 0.006 * b.wet;
    b.n.visible = b.t !== null; if (b.t !== null) { tint(b.n, b.t); b.n.rotation.y += dt * 0.8; b.n.position.y = -0.005 + Math.sin(now / 90 + j) * 0.004; }
  }
  for (const [i, w] of bowls.entries()) {
    const s = w.s, h = held?.type === 'bowl' && held.n === i && held.moved ? held : null; w.g.visible = i < crowd || i === 3;
    w.g.position.lerp(h ? h.p : w.home, h ? 0.6 : 0.3); w.bump = Math.max(0, (w.bump ?? 0) - dt * 5); w.g.scale.set(1 + w.bump * 0.1, 1 - w.bump * 0.12, 1 + w.bump * 0.1);
    const lvl = 0.02 + Math.min(1.2, s.fill) * 0.046; w.soup.visible = s.fill > 0; w.soup.position.y = lvl; const r = 0.045 + (lvl - 0.018) * 1.02; w.soup.scale.set(r, 1, r); if (s.broth) w.soup.material.color.set(BROTH[s.broth][1]);
    w.n.visible = !!s.noodle; w.glow.visible = i === selected;
    if (w.dirty) { w.dirty = false; if (s.noodle) tint(w.n, s.noodle.t); w.tops.clear(); for (const k in s.tops) for (let n = 0; n < s.tops[k]; n++) { const o = piece(k), p = SPOT[k][n % SPOT[k].length]; o.position.set(p[0], 0, p[1]); o.scale.setScalar(1.25); w.tops.add(o); } }
    w.tops.position.y = Math.max(0.066, lvl + 0.004);
    if (s.fill > 1.12 && Math.random() < 0.1) splash(above(w, 0.08), 1, BROTH[s.broth][1], 0.5);
  }
  ladle.visible = held?.type === 'ladle'; if (ladle.visible) { ladle.position.lerp(held.p, 0.6); ladle.soup.material.color.set(BROTH[held.k][1]); ladle.soup.visible = held.left > 0.05; ladle.rotation.z = pouring ? 0.7 : 0; }
  if (held?.type === 'top') held.obj.position.lerp(held.p, 0.6);
  stream.visible = !!pouring; if (pouring) { const w = bowls[pouring[0]], y0 = w.g.position.y + 0.05, y1 = held?.type === 'ladle' ? ladle.position.y : 1.05; stream.scale.y = Math.max(0.03, y1 - y0); stream.position.set(w.g.position.x, (y0 + y1) / 2, w.g.position.z); stream.material.color.set(BROTH[pouring[1]]?.[1] ?? 0); }
  if (ac) { const t = ac.currentTime; boil.g.gain.setTargetAtTime(muted ? 0 : 0.03 + baskets.filter((b) => b.t !== null).length * 0.05, t, 0.1); pour.g.gain.setTargetAtTime(pouring && !muted ? 0.28 : 0, t, 0.03); if (pouring) pour.f.frequency.setTargetAtTime(450 + bowls[pouring[0]].s.fill * 1300, t, 0.03); }
  for (const d of drops) if (d.life > 0) { d.life -= dt; d.v.y -= dt * 4; d.position.addScaledVector(d.v, dt); d.visible = d.life > 0; }
  for (const p of puffs) { p.phase = (p.phase + dt * 0.45) % 1; const b = baskets[p.side]; const on = b.t !== null ? 1 : 0.25; p.position.set(b.home.x + Math.sin(p.phase * 9 + p.side) * 0.03, b.home.y + 0.05 + p.phase * 0.3, b.home.z); p.scale.setScalar(0.5 + p.phase * 1.4); p.material.opacity = on * 0.13 * (1 - p.phase); }
  draw(); renderer.render(scene, camera); requestAnimationFrame(tick);
}
function draw() {
  let html = '';
  for (const [i, g] of guests.entries()) if (g.order) {
    const o = g.order, s = bowls[i].s, r = rect('guest' + i), p = clamp(o.left / PATIENCE) * 100;
    const chip = (label, have, need) => (need || have ? '<b class="' + (have > need ? 'bad' : have === need ? 'ok' : '') + '">' + label + (need > 1 || have > need ? ' ' + have + '/' + need : '') + '</b>' : '');
    html += '<div class="ticket ' + (i === selected ? 'on' : '') + '" style="left:' + r.cx + 'px;top:' + (r.y0 + 6) + 'px">' + o.name + (o.ask ? '<br><span style="color:#c9302c">' + o.ask + '</span>' : '') + '<div class="chips"><b class="' + (!s.broth ? '' : s.broth === o.broth ? 'ok' : 'bad') + '">' + BROTH[o.broth][0] + '</b><b class="' + (s.noodle ? 'ok' : '') + '">면</b></div><div class="chips">' + Object.keys(TOPS).map((k) => chip(TOPS[k], s.tops[k], o.need[k])).join('') + '</div><i style="background:linear-gradient(90deg,' + (p > 50 ? '#3c9a4a' : p > 25 ? '#e0a020' : '#d0342c') + ' ' + p + '%,#0003 ' + p + '%)"></i></div>';
  }
  for (const [j, b] of baskets.entries()) if (b.t !== null) {
    const p = toScreen(above(b, 0.02)), full = pace * 2, a = (t) => (clamp(t / full) * 360).toFixed(0) + 'deg';
    if (gauge) html += '<div class="ring" style="left:' + p.x + 'px;top:' + p.y + 'px;background:conic-gradient(#fff6 0 ' + a(pace * ZONE[0]) + ',#41e06a 0 ' + a(pace * ZONE[1]) + ',#e0a020 0 ' + a(pace * 1.65) + ',#d0342c 0)"></div><div class="needle" style="left:' + p.x + 'px;top:' + p.y + 'px;transform:rotate(' + a(b.t) + ')"></div>';
    if (held?.type === 'basket' && held.n === j) html += '<div class="tube" style="left:' + (p.x + 42) + 'px;top:' + p.y + 'px"><u style="height:' + b.wet * 100 + '%;background:#5db8ff"></u>' + (b.over ? '<u style="height:' + b.over * 100 + '%;background:#ff7a6b"></u>' : '') + '<s style="bottom:0;height:12%"></s></div>';
  }
  const w = held?.type === 'pour' ? selected : held?.type === 'ladle' ? held.poured : undefined;
  if (w !== undefined && gauge) { const p = toScreen(above(bowls[w], 0.05)), f = bowls[w].s.fill; html += '<div class="tube" style="left:' + (p.x + 48) + 'px;top:' + p.y + 'px"><u style="height:' + (f / 1.45) * 100 + '%;background:' + (f > 1.06 ? '#ff7a6b' : '#e8b060') + '"></u><s style="bottom:' + (0.94 / 1.45) * 100 + '%;height:' + (0.12 / 1.45) * 100 + '%"></s></div>'; }
  for (const k in things) if (things[k][0] && !(k.startsWith('basket') && baskets[+k.at(-1)].t !== null)) { const r = rect(k); html += '<div class="name" style="left:' + r.cx + 'px;top:' + (r.y1 - 10) + 'px">' + things[k][0] + '</div>'; }
  marks.innerHTML = html + drawPhone();
  $('#clock').textContent = timed ? '남은 시간 ' + Math.ceil(120 - clock) + '초' : '연습 ' + Math.floor(clock) + '초';
  $('#score').textContent = '최고 ' + stats.best + ' · 좋음 ' + stats.good + ' · 아쉬움 ' + stats.poor + ' · 떠남 ' + stats.left + ' | 배달 ' + stats.sent + ' · 못 받음 ' + stats.unanswered + ' · 늦음 ' + stats.late + ' · 틀림 ' + stats.badCall;
}
function finish() {
  ended = true; held = null; for (const o of [stream, ladle]) o.visible = false;
  results[mode + ' ' + names[mode] + ' · 손님 ' + crowd] = { ...stats };
  const row = (k, r) => '<tr><td>' + k + '</td><td>' + r.sold + '</td><td>' + r.best + '/' + r.good + '/' + r.poor + '</td><td>' + (r.sold ? (r.time / r.sold).toFixed(1) + '초' : '-') + '</td><td>' + r.left + '</td><td>' + r.sent + '/' + (r.sent + r.unanswered + r.late + r.badCall) + '</td><td>' + r.unanswered + '/' + r.late + '/' + r.badCall + '</td></tr>';
  $('#end').innerHTML = '<b>2분 끝</b><table><tr><th>방식</th><th>판 그릇</th><th>최고/좋음/아쉬움</th><th>한 그릇</th><th>떠남</th><th>배달 성공</th><th>못 받음/늦음/틀림</th></tr>' + Object.entries(results).map(([k, r]) => row(k, r)).join('') + '</table><button>다시</button>';
  $('#end').className = 'show'; $('#end button').onclick = reset;
}
function layout() {
  const phone = { full: null, tall: [390, 664], wide: [750, 342] }[size]; frame.classList.toggle('phone', !!phone);
  frame.classList.toggle('wide', size === 'wide' || (real && innerWidth > innerHeight)); frame.style.width = phone ? phone[0] + 'px' : ''; frame.style.height = phone ? phone[1] + 'px' : '';
  const W = frame.clientWidth, H = frame.clientHeight; renderer.setSize(W, H, false);
  const to = fit(W, H, { top: H > W ? 128 : 96, bottom: H > W ? 128 : 12 }); camera = new THREE.PerspectiveCamera(to.fov, W / H, 0.05, 60); camera.position.copy(to.pos); camera.quaternion.copy(to.quat); camera.updateMatrixWorld(); drawBar();
}
function drawBar() {
  const b = (label, on, f, cls = '') => { const n = document.createElement('button'); n.textContent = label; n.className = cls + (on ? ' on' : ''); n.onclick = f; return n; }, set = (f) => () => { f(); save(); reset(); layout(); }, label = document.createElement('span'); label.textContent = mode + ' ' + names[mode];
  bar.replaceChildren(b('←', false, () => flip(-1)), label, b('→', false, () => flip(1)), ...[1, 2, 3].map((n) => b('손님 ' + n, crowd === n, set(() => { crowd = n; }))),
    b('2분 재기', timed, set(() => { timed = !timed; })), b('눈금', gauge, () => { gauge = !gauge; save(); drawBar(); }), b('면 ' + pace + '초', false, set(() => { pace = { 6: 8, 8: 11, 11: 6 }[pace] ?? 8; })), b('소리', !muted, () => { muted = !muted; drawBar(); }), b('다시', false, reset),
    b('꽉 찬 화면', size === 'full', set(() => { size = 'full'; }), 'pc'), b('폰 세로', size === 'tall', set(() => { size = 'tall'; }), 'pc'), b('폰 가로', size === 'wide', set(() => { size = 'wide'; }), 'pc'));
}
const save = () => { for (const [k, v] of Object.entries({ variant: mode, size, crowd, timed: timed ? 1 : 0, gauge: gauge ? 1 : 0, pace })) q.set(k, v); history.replaceState(null, '', '?' + q); };
function flip(n) { mode = 'ABC'[('ABC'.indexOf(mode) + n + 3) % 3]; save(); reset(); layout(); }
addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') flip(-1); if (e.key === 'ArrowRight') flip(1); });
addEventListener('resize', layout);
window.proto = { rect, get s() { return { mode, phone, stats, selected, clock, held: held?.type, bowls: bowls.map((b) => b.s), baskets: baskets.map((b) => ({ t: b.t, wet: b.wet, over: b.over })), orders: guests.map((g) => g.order) }; } };
reset(); layout(); requestAnimationFrame(tick);
document.title = '[시제품] 전화 배달의 흐름';
