// 시제품: 버릴 코드다. 물음은 "보통 손님, 급한 손님, 미식가를 어떤 3D 모습으로 보여줄 것인가?" (이슈 #19)
// ?variant=A 사람(모자와 옷차림), B 동물(귀 모양), C 큰 머리 인형(표정). 밤 영업 구도는 #2의 결정을 그대로 쓴다.
import * as THREE from 'three';
import { loadPocha } from './pocha';

const $ = (s) => document.querySelector(s);
const frame = $('#frame'), canvas = $('canvas'), marks = $('#marks'), bar = $('#bar');
const q = new URLSearchParams(location.search);
const real = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('real', real);
const NAMES = { A: '사람 (모자와 옷차림)', B: '동물 (귀 모양)', C: '큰 머리 인형 (표정)' };
const KINDS = { normal: '보통 손님', hurry: '급한 손님', gourmet: '미식가' };
const POSES = { auto: '밤 흐름', wait: '기다림', fidget: '들썩임', eat: '먹기', poor: '아쉬움', good: '좋음', best: '최고', angry: '화나서 떠남', giveup: '줄에서 떠남' };
let variant = q.get('variant') ?? 'A', pose = q.get('pose') ?? 'auto', size = real ? 'full' : (q.get('size') ?? 'tall');
let words = q.get('words') !== '0', icons = q.get('icons') === '1', labels = q.get('labels') === '1', gray = q.get('gray') === '1', mix = +(q.get('mix') ?? 0), day = q.get('day') ?? 'plain';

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
const front = new THREE.PointLight(0xffc27a, 1.4, 4);
front.position.set(0, 1.5, 0.15);
scene.add(new THREE.HemisphereLight(0xffe9d2, 0x5a5468, 1.5), ground, front, pocha.root);
const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.12);
pocha.root.getObjectByName('cart').traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = [cut]; o.material.side = THREE.DoubleSide; } });
for (const n of ['fl', 'fr', 'rl', 'rr']) pocha.root.getObjectByName('lantern_' + n).visible = false;

const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });
const mesh = (geo, color, x = 0, y = 0, z = 0, extra) => { const m = new THREE.Mesh(geo, mat(color, extra)); m.position.set(x, y, z); return m; };
const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.IcosahedronGeometry(r, 1), c, x, y, z); m.scale.set(sx, sy, sz); return m; };
const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z);
const cyl = (a, b, h, c, x, y, z, n = 10) => mesh(new THREE.CylinderGeometry(a, b, h, n), c, x, y, z);
const joint = (x, y, z, ...parts) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(...parts); return g; };

// 요리사는 -Z 쪽에 있다. 손님 얼굴은 -Z를 본다.
function rig({ skin, cloth, r = 0.115, neck = 0.6, body = [0.13, 0.3], arm = 0.04, hand = skin }) {
  const make = (s) => joint(s * (body[0] + 0.012), neck - 0.12, 0, mesh(new THREE.CapsuleGeometry(arm, 0.17, 3, 7), cloth, 0, -0.09, 0), ball(arm * 1.1, hand, 0, -0.21, 0));
  const armL = make(1), armR = make(-1);
  armR.add(box(0.006, 0.006, 0.17, 0xe8c48a, 0.01, -0.22, -0.07), box(0.006, 0.006, 0.17, 0xe8c48a, -0.01, -0.22, -0.07));
  const sticks = armR.children.slice(-2);
  const head = joint(0, neck, 0, ball(r, skin, 0, r * 0.9, 0));
  const torso = joint(0, 0, 0, mesh(new THREE.CapsuleGeometry(body[0], body[1], 4, 9), cloth, 0, neck / 2 - 0.03, 0), armL, armR, head);
  const root = new THREE.Group();
  root.add(torso);
  return { root, torso, head, armL, armR, sticks, ears: [], top: neck + r * 2 };
}
const eyes = (g, r, y, gap = 0.042, s = 0.015) => { for (const k of [-1, 1]) g.head.add(ball(s, 0x1a1210, k * gap, y, -r * 0.96)); };

/* ---------- A 사람: 모자와 옷차림으로 구분, 얼굴은 눈뿐이고 몸으로만 말한다 ---------- */
function personA(kind, look) {
  const skin = [0xe8b98f, 0xd9a273, 0xf0c8a4, 0xc98d5f][look];
  if (kind === 'normal') {
    const g = rig({ skin, cloth: [0x3d6b8f, 0x7a6a8c, 0x5b7a5e, 0x8c6a55][look] }), h = g.head, hair = [0x2a1c16, 0x4a2f1f, 0x1d1a1c, 0x6b6660][look];
    eyes(g, 0.115, 0.105);
    h.add(ball(0.122, hair, 0, 0.14, 0.03, 1, 0.92, 0.95));
    if (look === 1) h.add(ball(0.06, hair, 0, 0.26, 0.05));
    if (look === 2) h.add(ball(0.06, hair, 0.1, 0.06, 0.04, 0.7, 1.6, 1), ball(0.06, hair, -0.1, 0.06, 0.04, 0.7, 1.6, 1));
    return g;
  }
  if (kind === 'hurry') {
    const g = rig({ skin, cloth: 0xff7a1a });
    eyes(g, 0.115, 0.095);
    g.head.add(mesh(new THREE.SphereGeometry(0.135, 12, 6, 0, 6.3, 0, 1.6), 0xffd21c, 0, 0.125, 0), cyl(0.165, 0.165, 0.014, 0xffd21c, 0, 0.125, -0.015, 14), box(0.03, 0.03, 0.26, 0xfff0a0, 0, 0.255, 0));
    for (const x of [-0.07, 0.07]) g.torso.add(box(0.03, 0.34, 0.27, 0xf4f7c0, x, 0.31, 0));
    return g;
  }
  const g = rig({ skin, cloth: 0x4a2348, body: [0.145, 0.28] });
  eyes(g, 0.115, 0.115);
  const beret = ball(0.155, 0x8e2f5c, 0.03, 0.215, 0.01, 1.1, 0.38, 1.05); beret.rotation.z = -0.22;
  g.head.add(beret, ball(0.016, 0x8e2f5c, 0.045, 0.285, 0.01), ball(0.03, 0x2a1c16, 0.03, 0.06, -0.115, 1.3, 0.5, 0.6), ball(0.03, 0x2a1c16, -0.03, 0.06, -0.115, 1.3, 0.5, 0.6));
  g.torso.add(mesh(new THREE.ConeGeometry(0.11, 0.2, 4), 0xfaf6ec, 0, 0.47, -0.1), cyl(0.1, 0.12, 0.05, 0xfaf6ec, 0, 0.57, 0));
  return g;
}

/* ---------- B 동물: 귀 모양으로 구분, 귀가 기분을 함께 말한다 ---------- */
function animalB(kind, look) {
  const ear = (g, s, x, y, tilt, ...parts) => { const e = joint(s * x, y, 0.01, ...parts); e.base = -s * tilt; e.rotation.z = e.base; e.side = s; g.head.add(e); g.ears.push(e); };
  const snout = (g, c, r = 0.05) => g.head.add(ball(r, c, 0, 0.075, -0.105, 1.1, 0.8, 0.9), ball(0.018, 0x1a1210, 0, 0.1, -0.148, 1.2, 0.8, 1));
  if (kind === 'normal') {
    // 곰, 강아지, 판다, 햄스터. 귀는 모두 짧고 둥글거나 처졌다.
    const fur = [0x9a6a44, 0xe0c49a, 0xf4f1ea, 0xe8a552][look], g = rig({ skin: fur, cloth: [0x3d6b8f, 0x5b7a5e, 0x8c6a55, 0x7a6a8c][look], r: 0.13, body: [0.145, 0.28] });
    if (look === 2) for (const s of [-1, 1]) g.head.add(ball(0.034, 0x2a2628, s * 0.055, 0.137, -0.108, 0.9, 1.2, 0.5));
    if (look === 2) for (const s of [-1, 1]) g.head.add(ball(0.013, 0xffffff, s * 0.055, 0.143, -0.13)); else eyes(g, 0.13, 0.14, 0.055);
    if (look === 3) g.head.add(ball(0.062, 0xfff4e4, 0.06, 0.065, -0.085), ball(0.062, 0xfff4e4, -0.06, 0.065, -0.085), ball(0.014, 0xe86a7a, 0, 0.1, -0.135), box(0.022, 0.022, 0.012, 0xffffff, 0, 0.05, -0.142)); else snout(g, [0xf3dfc0, 0xfff4e4, 0xffffff][look]);
    for (const s of [-1, 1]) {
      if (look === 1) { ear(g, s, 0.115, 0.205, -0.35, ball(0.05, 0x8a5a34, s * 0.012, -0.055, -0.01, 0.6, 1.5, 0.9)); g.ears.at(-1).k = -0.3; }
      else if (look === 3) ear(g, s, 0.08, 0.225, 0.2, ball(0.036, fur, 0, 0.008, 0, 1, 1, 0.6), ball(0.02, 0xf0a0a0, 0, 0.008, -0.018, 1, 1, 0.5));
      else ear(g, s, 0.095, 0.2, 0, ball(0.05, look === 2 ? 0x2a2628 : fur, 0, 0.015, 0, 1, 1, 0.6), ball(0.03, look === 2 ? 0x4a4448 : 0xf0b8a0, 0, 0.015, -0.022, 1, 1, 0.5));
    }
    return g;
  }
  if (kind === 'hurry') {
    const g = rig({ skin: 0xf6f1ea, cloth: 0xffb400, r: 0.12, body: [0.115, 0.32] });
    eyes(g, 0.12, 0.13, 0.055); g.head.add(ball(0.016, 0xe86a7a, 0, 0.095, -0.125));
    for (const s of [-1, 1]) ear(g, s, 0.05, 0.2, 0.16, mesh(new THREE.CapsuleGeometry(0.034, 0.18, 3, 7), 0xf6f1ea, 0, 0.11, 0), mesh(new THREE.CapsuleGeometry(0.018, 0.15, 3, 6), 0xf08a9a, 0, 0.11, -0.024));
    return g;
  }
  const g = rig({ skin: 0xe8702a, cloth: 0x3a2450, r: 0.125, body: [0.14, 0.28], hand: 0x3a2018 });
  eyes(g, 0.125, 0.14, 0.055);
  const nose = mesh(new THREE.ConeGeometry(0.065, 0.13, 7), 0xfff4e4, 0, 0.08, -0.135); nose.rotation.x = -Math.PI / 2;
  const lens = mesh(new THREE.TorusGeometry(0.032, 0.006, 5, 14), 0xffd76a, 0.057, 0.142, -0.125); 
  g.head.add(nose, ball(0.018, 0x1a1210, 0, 0.08, -0.2), lens);
  for (const s of [-1, 1]) ear(g, s, 0.085, 0.185, 0.2, mesh(new THREE.ConeGeometry(0.06, 0.15, 4), 0xe8702a, 0, 0.055, 0), mesh(new THREE.ConeGeometry(0.03, 0.09, 4), 0x3a2018, 0, 0.05, -0.035));
  g.torso.add(mesh(new THREE.ConeGeometry(0.13, 0.26, 4), 0xfaf6ec, 0, 0.42, -0.1), cyl(0.09, 0.11, 0.05, 0xfaf6ec, 0, 0.58, 0));
  return g;
}

/* ---------- C 큰 머리 인형: 머리 윤곽과 색으로 구분, 얼굴 그림이 기분을 말한다 ---------- */
const faces = {};
function faceTexture(mood) {
  if (faces[mood]) return faces[mood];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.lineWidth = 9; x.lineCap = 'round'; x.strokeStyle = x.fillStyle = '#24130f';
  const line = (...p) => { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
  const arc = (cx, cy, r, a, b) => { x.beginPath(); x.arc(cx, cy, r, a, b); x.stroke(); };
  const dot = (cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
  const P = Math.PI;
  if (mood === 'wait') { dot(36, 52, 10); dot(92, 52, 10); line(52, 92, 76, 92); }
  if (mood === 'fidget') { dot(36, 56, 9); dot(92, 56, 9); line(20, 32, 48, 40); line(108, 32, 80, 40); line(44, 96, 54, 88, 64, 96, 74, 88, 84, 96); }
  if (mood === 'eat') { arc(36, 58, 13, P, 0); arc(92, 58, 13, P, 0); dot(64, 94, 13); }
  if (mood === 'poor') { line(24, 56, 48, 56); line(80, 56, 104, 56); arc(64, 108, 20, P * 1.15, P * 1.85); }
  if (mood === 'good') { dot(36, 52, 10); dot(92, 52, 10); arc(64, 78, 22, P * 0.1, P * 0.9); }
  if (mood === 'best') { arc(36, 58, 14, P, 0); arc(92, 58, 14, P, 0); x.fillStyle = '#b3261e'; x.beginPath(); x.arc(64, 78, 28, 0, P); x.fill(); x.stroke(); }
  if (mood === 'angry') { line(18, 32, 50, 48); line(110, 32, 78, 48); dot(38, 60, 9); dot(90, 60, 9); arc(64, 112, 24, P * 1.1, P * 1.9); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (faces[mood] = t);
}
function dollC(kind, look) {
  const skin = { normal: [0xf0c8a4, 0xe8b98f, 0xd9a273, 0xf4d4b4][look], hurry: 0xf6a184, gourmet: 0xf0d0b0 }[kind];
  const cloth = { normal: [0x3d6b8f, 0x5b7a5e, 0x7a6a8c, 0x8c6a55][look], hurry: 0xd0342c, gourmet: 0x4a2a6a }[kind];
  const g = rig({ skin, cloth, r: 0.16, neck: 0.5, body: [0.11, 0.2], arm: 0.036 }), h = g.head;
  h.children[0].removeFromParent();
  if (kind === 'normal') { const hair = [0x2a1c16, 0x4a2f1f, 0x1d1a1c, 0x6b6660][look]; h.add(ball(0.165, skin, 0, 0.155, 0, 1.08, 0.98, 0.9), ball(0.168, hair, 0, 0.2, 0.035, 1.1, 0.88, 0.92)); }
  if (kind === 'hurry') {
    h.add(ball(0.165, skin, 0, 0.15, 0, 0.95, 1, 0.9));
    for (const [x, y, z, r, l] of [[0, 0.33, 0.02, 0, 0.26], [0.09, 0.29, 0.02, -0.5, 0.22], [-0.09, 0.29, 0.02, 0.5, 0.22], [0.15, 0.2, 0.04, -1, 0.17], [-0.15, 0.2, 0.04, 1, 0.17], [0, 0.26, 0.12, 0, 0.22]]) { const s = mesh(new THREE.ConeGeometry(0.075, l, 5), 0xffc21c, x, y, z); s.rotation.z = r; h.add(s); }
  }
  if (kind === 'gourmet') {
    h.add(box(0.31, 0.27, 0.25, skin, 0, 0.145, 0), cyl(0.12, 0.13, 0.17, 0x2c1a40, 0, 0.375, 0, 12), cyl(0.21, 0.21, 0.02, 0x2c1a40, 0, 0.29, 0, 14), cyl(0.133, 0.133, 0.035, 0xffd76a, 0, 0.32, 0, 12));
    g.torso.add(box(0.07, 0.05, 0.03, 0xffd76a, 0.035, 0.44, -0.12), box(0.07, 0.05, 0.03, 0xffd76a, -0.035, 0.44, -0.12));
  }
  g.face = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ map: faceTexture('wait'), transparent: true, depthWrite: false }));
  g.face.rotation.y = Math.PI; g.face.position.set(0, 0.13, -0.158); h.add(g.face);
  g.top = 0.5 + 0.45;
  return g;
}
const BUILD = { A: personA, B: animalB, C: dollC };

/* ---------- 손님 다섯의 흐름. 진짜 규칙이 아니라 몸짓을 보여 주는 대본이다 ---------- */
const SEAT = [[0.54, 0.8], [0, 0.8], [-0.54, 0.8]], LINE = [[0.27, 1.32], [-0.27, 1.32]], SIT = 0.5, STAND = 0.62;
const MIX = [['normal', 'hurry', 'gourmet', 'normal', 'hurry'], ['gourmet', 'normal', 'normal', 'hurry', 'gourmet'], ['hurry', 'gourmet', 'normal', 'gourmet', 'normal'], ['normal', 'normal', 'normal', 'normal', 'normal']];
const WAIT = { normal: 9, hurry: 7, gourmet: 12 }, ENDS = ['best', 'good', 'angry', 'best', 'poor', 'good'];
let guests = [], made = 0, clock = 0, tilt = 0.3;
function add(at, x) {
  const kinds = MIX[mix], kind = kinds[made % kinds.length], g = BUILD[variant](kind, made % 4);
  const o = { ...g, kind, end: ENDS[made % ENDS.length], state: 'walk', t: 0, seat: null, line: null, seed: made * 1.7 };
  if (day === 'rain') o.torso.add(mesh(new THREE.CylinderGeometry(0.1, 0.27, 0.36, 10), 0x4fb3c8, 0, 0.4, 0));
  if (day === 'cold') { const s = mesh(new THREE.TorusGeometry(0.1, 0.042, 6, 12), 0xc9302c, 0, 0.575, 0); s.rotation.x = Math.PI / 2; o.torso.add(s, box(0.07, 0.2, 0.035, 0xc9302c, 0.05, 0.46, -0.155)); }
  made++; o.root.position.set(x ?? 1.9, STAND, 1.5); o.icon = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); o.icon.scale.setScalar(0.17); o.icon.visible = false; scene.add(o.icon, o.root);
  const bowl = joint(0, 0, 0, cyl(0.095, 0.05, 0.07, 0xc23a2a, 0, 0.035, 0, 14), cyl(0.082, 0.082, 0.006, 0xd9a050, 0, 0.07, 0, 14)); bowl.visible = false; scene.add(bowl); o.bowl = bowl;
  Object.assign(o, at); guests.push(o); return o;
}
function drop(o) { o.root.removeFromParent(); o.icon.removeFromParent(); o.bowl.removeFromParent(); guests = guests.filter((g) => g !== o); }
function reset() {
  for (const o of [...guests]) drop(o);
  made = 0; clock = 0;
  for (let i = 0; i < 5; i++) { const at = i < 3 ? { seat: i } : { line: i - 3 }, p = i < 3 ? SEAT[i] : LINE[i - 3]; const o = add(at, p[0]); o.root.position.set(p[0], i < 3 ? SIT : STAND, p[1]); o.state = pose === 'giveup' ? (i > 2 ? 'giveup' : 'wait') : pose === 'auto' || i > 2 ? 'wait' : pose; o.t = pose === 'auto' ? i * 1.8 : 0; }
}
const go = (o, s) => { o.state = s; o.t = 0; };
function script(o, dt) {
  o.t += dt;
  const p = o.root.position, to = o.seat !== null ? SEAT[o.seat] : o.line !== null ? LINE[o.line] : null;
  if (o.state === 'walk') { const d = Math.hypot(to[0] - p.x, to[1] - p.z), s = Math.min(1, (dt * (o.kind === 'hurry' ? 1.6 : 1)) / Math.max(d, 1e-6)); p.x += (to[0] - p.x) * s; p.z += (to[1] - p.z) * s; p.y = STAND; if (d < 0.01) { p.y = o.seat !== null ? SIT : STAND; go(o, 'wait'); } return; }
  if (o.state === 'out' || o.state === 'storm') { if (o.t < (o.state === 'storm' ? 1.1 : 0.3)) { p.y += (STAND - p.y) * 0.2; return; } const v = o.state === 'storm' ? 1.7 : 0.9; if (p.z < 1.06) p.z += dt * v; else p.x -= dt * v * o.exit; if (Math.abs(p.x) > 2.2) { if (pose === 'auto') drop(o); else { p.x = 2.1 * o.exit; o.seat = o.home; go(o, 'walk'); } } return; }
  if (o.state === 'giveup') { if (o.t > 5) { const v = dt * 0.7; if (p.z < 1.7) p.z += v; else p.x += v * (o.line ? -1 : 1); if (Math.abs(p.x) > 2.2) go(o, 'walk'); } return; }
  if (pose === 'giveup') { if (o.line !== null && o.state === 'wait' && o.t > 2) go(o, 'giveup'); return; }
  if (pose !== 'auto') { if (o.state === 'wait' && o.home !== undefined && o.line === null) leave(o, 'storm'); return; }
  if (o.line !== null) { const free = [0, 1, 2].find((s) => !guests.some((g) => g.seat === s)); if (o.line === 0 && free !== undefined) { o.line = null; o.seat = free; go(o, 'walk'); for (const n of guests) if (n.line === 1) { n.line = 0; go(n, 'walk'); } } return; }
  const w = WAIT[o.kind];
  if (o.state === 'wait' && o.t > w * (o.end === 'angry' ? 0.6 : 0.72)) go(o, 'fidget');
  else if (o.state === 'fidget' && o.t > 3) o.end === 'angry' ? leave(o, 'storm') : go(o, 'eat');
  else if (o.state === 'eat' && o.t > 3.2) go(o, o.end);
  else if (['poor', 'good', 'best'].includes(o.state) && o.t > 2) leave(o, 'out');
}
function leave(o, how) { o.home = o.seat; o.exit = o.seat === 0 ? -1 : 1; if (o.seat === 1) o.exit = -1; o.seat = null; go(o, how); }

const ICON = { fidget: '💦', eat: '🍜', poor: '😕', good: '🙂', best: '😍', storm: '💢' }, iconMaps = {};
const iconMap = (s) => { if (!iconMaps[s]) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.font = '76px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 48, 52); iconMaps[s] = new THREE.CanvasTexture(c); iconMaps[s].colorSpace = THREE.SRGBColorSpace; } return iconMaps[s]; };
const SAY = { poor: ['음… 아쉽네요', '#ffd23c'], good: ['맛있어요', '#7dff9b'], best: ['최고예요!', '#7dff9b'], storm: ['그냥 갈래요!', '#ff7a6b'] };

/* ---------- 몸짓. 앞으로 숙이기는 x축 음수다 ---------- */
function act(o) {
  const t = o.t, a = clock + o.seed, s = o.state, m = { y: 0, lean: 0, roll: 0, turn: 0, nod: 0, shake: 0, cock: 0, l: 0.5, r: 0.5, lz: 0, rz: 0, ear: 0, face: 'wait' };
  const abs = (f) => Math.abs(Math.sin(f));
  if (s === 'wait') { m.y = Math.sin(a * 2) * 0.004; m.shake = Math.sin(a * 0.7) * 0.3; if (o.line !== null) { m.l = m.r = 0.1; m.cock = Math.sin(a * 0.9) * 0.22; m.roll = Math.sin(a * 0.9) * 0.05; } }
  if (s === 'fidget') { m.roll = Math.sin(a * 9) * 0.13; m.y = abs(a * 9) * 0.025; m.lean = -0.14; m.shake = Math.sin(a * 3.2) * 0.5; m.r = 1.0 + abs(a * 11) * 0.45; m.l = 0.9; m.ear = Math.sin(a * 14) * 0.25; m.face = 'fidget'; }
  if (s === 'giveup') { m.ear = 1.1; m.nod = -0.3; m.l = m.r = 0.1; if (t < 5) { m.cock = Math.sin(t * 2) * 0.35; m.roll = Math.sin(t * 2) * 0.12; m.ear = t / 5; } else { m.y = abs(a * 5) * 0.015; m.turn = o.root.position.z < 1.7 ? Math.PI : o.line ? Math.PI / 2 : -Math.PI / 2; } }
  if (s === 'eat') { m.lean = -0.22; m.nod = -0.25 + Math.sin(a * 6) * 0.13; m.r = 1.7 + Math.sin(a * 6) * 0.35; m.l = 1.0; m.face = 'eat'; }
  if (s === 'poor') { m.lean = -0.1; m.nod = -0.5; m.shake = Math.sin(t * 5) * 0.35; m.y = -0.02; m.l = m.r = 0.15; m.ear = 1.3; m.face = 'poor'; }
  if (s === 'good') { m.nod = -0.1 + Math.sin(t * 8) * 0.22; m.r = 1.9; m.rz = -0.3; m.face = 'good'; }
  if (s === 'best') { m.y = abs(t * 7) * 0.09; m.nod = 0.25; m.l = m.r = 2.75 + Math.sin(t * 14) * 0.2; m.lz = 0.45; m.rz = -0.45; m.roll = Math.sin(t * 7) * 0.09; m.ear = -0.15; m.face = 'best'; }
  if (s === 'storm') { m.face = 'angry'; m.ear = 0.5; if (t < 1.1) { m.lean = -0.25; m.y = abs(t * 12) * 0.04; m.l = m.r = 1.5 + Math.sin(t * 26) * 0.5; } else { m.y = abs(t * 11) * 0.05; m.l = Math.sin(t * 11) * 0.9; m.r = -m.l; m.lean = -0.2; m.turn = o.root.position.z < 1.04 ? Math.PI : (Math.PI / 2) * o.exit * 1; } }
  if (s === 'out' || s === 'walk') { m.y = abs(a * 6) * 0.02; m.l = Math.sin(a * 6) * 0.5; m.r = -m.l; m.turn = s === 'walk' ? (Math.abs(o.root.position.z - 0.8) > 0.3 && o.root.position.x > 0.7 ? Math.PI / 2 : 0) : t < 0.3 ? 0 : o.root.position.z < 1.04 ? Math.PI : (Math.PI / 2) * o.exit; m.face = s === 'out' ? (o.end === 'poor' ? 'poor' : 'good') : 'wait'; }
  const e = 0.25, k = (obj, ax, v) => { obj.rotation[ax] += (v - obj.rotation[ax]) * e; };
  o.torso.position.y += (m.y - o.torso.position.y) * 0.5; k(o.torso, 'x', m.lean); k(o.torso, 'z', m.roll); k(o.root, 'y', m.turn);
  const calm = ['eat', 'poor'].includes(s) ? 0.35 : 1; k(o.head, 'x', m.nod + tilt * calm); k(o.head, 'y', m.shake); k(o.head, 'z', m.cock); k(o.armL, 'x', m.l); k(o.armR, 'x', m.r); k(o.armL, 'z', m.lz); k(o.armR, 'z', m.rz);
  for (const w of o.ears) k(w, 'z', w.base - w.side * m.ear * (w.k ?? 1));
  for (const c of o.sticks) c.visible = s === 'eat';
  if (o.face) o.face.material.map = faceTexture(m.face);
  const p = o.root.position; o.bowl.visible = ['eat', 'poor', 'good', 'best'].includes(s); o.bowl.position.set(p.x, shelf, 0.53);
  o.icon.visible = icons && s in ICON; if (o.icon.visible) { o.icon.material.map = iconMap(ICON[s]); o.icon.material.needsUpdate = true; o.icon.position.set(p.x + 0.16, p.y + o.top + 0.02 + Math.sin(a * 5) * 0.01, p.z - 0.05); }
}

/* ---------- 구도 ---------- */
const FRAMED = [[[0.2, 0.92, 0.08], [0.72, 1.1, 0.34]], [[-0.73, 0.93, 0.08], [-0.04, 1.07, 0.38]], [[-0.68, 0.8, 0.68], [0.68, 1.3, 0.92]], [[-0.45, 0.755, -0.62], [0.5, 0.8, -0.42]], [[-0.35, 0.76, -0.33], [0.75, 0.9, -0.12]]]
  .flatMap(([a, b]) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2])));
const ray = new THREE.Raycaster(new THREE.Vector3(0.05, 1.1, 0.53), new THREE.Vector3(0, -1, 0));
pocha.root.updateMatrixWorld(true);
const heights = [0.36, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6].map((z) => { ray.set(new THREE.Vector3(0.1, 1.1, z), new THREE.Vector3(0, -1, 0)); return [z, +(ray.intersectObject(pocha.root, true)[0]?.point.y ?? 0).toFixed(3)]; });
const shelf = 0.93;
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
function layout() {
  const phone = { full: null, tall: [390, 664], wide: [750, 342] }[size];
  frame.classList.toggle('phone', !!phone); frame.classList.toggle('gray', gray);
  frame.style.width = phone ? phone[0] + 'px' : ''; frame.style.height = phone ? phone[1] + 'px' : '';
  const w = frame.clientWidth, h = frame.clientHeight, tall = h > w; renderer.setSize(w, h, false);
  camera.fov = tall ? 40 : 50; camera.aspect = w / h; tilt = tall ? 0.45 : 0.28;
  const angle = THREE.MathUtils.degToRad(tall ? 50 : 33), dir = new THREE.Vector3(0, Math.sin(angle), -Math.cos(angle)), look = new THREE.Box3().setFromPoints(FRAMED).getCenter(new THREE.Vector3());
  const top = 1 - (2 * (tall ? 118 : 74)) / h, bottom = -1 + 28 / h, side = 1 - 20 / w; let d = 3;
  for (let i = 0; i < 60; i++) {
    camera.position.copy(look).addScaledVector(dir, d); camera.lookAt(look); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    const n = FRAMED.map((p) => p.clone().project(camera)), xs = n.map((p) => p.x), ys = n.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const scale = Math.max((x1 - x0) / (2 * side), (y1 - y0) / (top - bottom)), half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
    look.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), ((y0 + y1) / 2 - (top + bottom) / 2) * half * 0.7).addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), ((x0 + x1) / 2) * half * camera.aspect * 0.7);
    d *= 1 + (scale - 1) * 0.7;
  }
  drawBar();
}
const screen = (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(camera); return { x: ((p.x + 1) / 2) * frame.clientWidth, y: ((1 - p.y) / 2) * frame.clientHeight }; };
const MENU = ['간장 라멘', '차슈 라멘', '모둠 라멘', '파 라멘', '돈코츠 라멘'];
function draw() {
  let html = '';
  for (const o of guests) {
    const p = o.root.position;
    if (['wait', 'fidget'].includes(o.state) && o.seat !== null) { const c = screen(SEAT[o.seat][0], 1.3, 0.8), left = o.state === 'fidget' ? Math.max(4, 28 - o.t * 8) : Math.max(28, 100 - (o.t / WAIT[o.kind]) * 90); html += '<div class="ticket" style="left:' + c.x + 'px;top:8px">' + MENU[Math.round(o.seed / 1.7) % 5] + '<i style="background:linear-gradient(90deg,' + (left > 50 ? '#3c9a4a' : left > 28 ? '#e0a020' : '#d0342c') + ' ' + left + '%,#0003 ' + left + '%)"></i></div>'; }
    if (words && SAY[o.state] && !(o.state === 'storm' && o.t > 1.6)) { const c = screen(p.x, p.y + o.top + 0.1, p.z); html += '<div class="say" style="left:' + c.x + 'px;top:' + Math.max(16, c.y) + 'px;color:' + SAY[o.state][1] + '">' + SAY[o.state][0] + '</div>'; }
    if (labels) { const c = screen(p.x, p.y + 0.42, p.z); html += '<div class="kind" style="left:' + c.x + 'px;top:' + c.y + 'px">' + KINDS[o.kind] + '</div>'; }
  }
  marks.innerHTML = html;
}
function drawBar() {
  const b = (label, on, f, cls = '') => { const n = document.createElement('button'); n.textContent = label; n.className = cls + (on ? ' on' : ''); n.onclick = f; return n; };
  const set = (f, again) => () => { f(); save(); if (again) reset(); layout(); }, name = document.createElement('span'); name.textContent = variant + ' ' + NAMES[variant];
  const br = () => document.createElement('hr');
  bar.replaceChildren(b('←', false, () => flip(-1)), name, b('→', false, () => flip(1)), br(),
    ...Object.entries(POSES).map(([k, v]) => b(v, pose === k, set(() => { pose = k; }, true))), br(),
    b({ plain: '평범한 날', rain: '비', cold: '한파' }[day], day !== 'plain', set(() => { day = { plain: 'rain', rain: 'cold', cold: 'plain' }[day]; }, true)), b('손님 섞기', false, set(() => { mix = (mix + 1) % MIX.length; }, true)), b('말', words, set(() => { words = !words; })), b('머리 위 그림', icons, set(() => { icons = !icons; })), b('종류 이름', labels, set(() => { labels = !labels; })), b('흑백', gray, set(() => { gray = !gray; })),
    b('폰 세로', size === 'tall', set(() => { size = 'tall'; }), 'pc'), b('폰 가로', size === 'wide', set(() => { size = 'wide'; }), 'pc'), b('꽉 찬 화면', size === 'full', set(() => { size = 'full'; }), 'pc'));
}
const save = () => { for (const [k, v] of Object.entries({ variant, pose, size, words: +words, icons: +icons, labels: +labels, gray: +gray, mix, day })) q.set(k, v); history.replaceState(null, '', '?' + q); };
function flip(n) { variant = 'ABC'[('ABC'.indexOf(variant) + n + 3) % 3]; save(); reset(); layout(); }
addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') flip(-1); if (e.key === 'ArrowRight') flip(1); });
addEventListener('resize', layout);
let last = 0, spawn = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; clock += dt;
  for (const o of [...guests]) { script(o, dt); act(o); }
  if (pose === 'auto') { spawn += dt; const line = [0, 1].find((s) => !guests.some((g) => g.line === s)); if (spawn > 2.5 && line !== undefined) { spawn = 0; add({ line }); } }
  if (pose === 'angry') for (const o of guests) if (o.state === 'angry') leave(o, 'storm');
  draw(); renderer.render(scene, camera); requestAnimationFrame(tick);
}
window.proto = { get s() { return { shelf, heights, tri: renderer.info.render.triangles, calls: renderer.info.render.calls, guests: guests.map((g) => [g.kind, g.state, g.seat, g.line, ...g.root.position.toArray().map((n) => +n.toFixed(2))]) }; } };
reset(); layout(); requestAnimationFrame(tick);
