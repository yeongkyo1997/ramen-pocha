// 시제품: 버릴 코드다. 물음은 "포차 안을 오갈 때 카메라와 화면은 어떻게 바뀌는가?" (이슈 #2)
// 구도 세 가지를 ?variant=A|B|C 로 바꿔 본다. A 한 자리, B 자리 옮기기, C 두 칸 화면.
import * as THREE from 'three';
import { loadPocha } from './pocha';

const $ = (s) => document.querySelector(s);
const frame = $('#frame'), canvas = $('canvas'), marks = $('#marks'), tabs = $('#tabs'), bar = $('#bar'), task = $('#task');
const q = new URLSearchParams(location.search);
const real = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('real', real);
let variant = q.get('variant') ?? 'A', size = real ? 'full' : (q.get('size') ?? 'full');
let showHits = q.has('hits'), showNames = !q.has('nonames'), station = 'noodle';

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12141f);
const pocha = await loadPocha();
pocha.setGlow(1);
const ground = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
scene.add(new THREE.HemisphereLight(0xffe9d2, 0x5a5468, 1.3), ground, pocha.root);

// 위에서 내려다볼 때 지붕, 선반, 걸린 도구를 잘라 낸다.
const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
const cutMaterials = new Map();
pocha.root.getObjectByName('cart').traverse((o) => {
  if (!o.isMesh) return;
  if (!cutMaterials.has(o.material)) {
    const m = o.material.clone(); m.clippingPlanes = [cut]; m.side = THREE.DoubleSide; cutMaterials.set(o.material, m);
  }
  o.material = cutMaterials.get(o.material);
});
const lanterns = ['fl', 'fr', 'rl', 'rr'].map((k) => pocha.root.getObjectByName('lantern_' + k));

// 모델에 없는 것: 도마, 장부, 전화, 손님
const box = (x, y, z, w, h, d, color) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
  m.position.set(x, y + h / 2, z); scene.add(m); return m;
};
box(-0.25, 0.755, -0.52, 0.4, 0.025, 0.19, 0xe8cf9a);
box(-0.25, 0.78, -0.55, 0.22, 0.035, 0.03, 0x5d9a38);
box(0.4, 0.755, -0.52, 0.2, 0.02, 0.17, 0x2f5d8a);
box(0.4, 0.775, -0.52, 0.18, 0.004, 0.15, 0xf4ecd4);
box(0.7, 0.755, -0.52, 0.17, 0.07, 0.15, 0xc9302c);
box(0.7, 0.825, -0.52, 0.19, 0.035, 0.05, 0x7d1a18);
const guests = [[0.54, 0x3d6b8f, '간장', 80], [0, 0x8a5a9c, '돈코츠', 55], [-0.54, 0x4f8a5b, '모둠', 30]];
for (const [x, color] of guests) {
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.32, 4, 10), new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
  body.position.set(x, 0.75, 0.8);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.115, 1), new THREE.MeshStandardMaterial({ color: 0xe8b98f, roughness: 1, flatShading: true }));
  head.position.set(x, 1.14, 0.78);
  const hair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshStandardMaterial({ color: 0x2a1c16, roughness: 1, flatShading: true }));
  hair.position.set(x, 1.18, 0.81);
  scene.add(body, head, hair);
}
const front = new THREE.PointLight(0xffc27a, 1.2, 4); front.position.set(0, 1.45, 0.3); scene.add(front);

// 누를 수 있는 것 [이름, 최소, 최대]
const things = {
  bowls: ['그릇', [0.2, 0.92, 0.08], [0.72, 1.1, 0.34]],
  basket_left: ['면 1', [0.21, 0.76, -0.28], [0.44, 0.9, -0.13]],
  basket_right: ['면 2', [0.52, 0.76, -0.28], [0.75, 0.9, -0.13]],
  pot_right: ['간장 육수', [-0.38, 0.93, 0.08], [-0.04, 1.07, 0.38]],
  pot_left: ['돼지뼈 육수', [-0.73, 0.93, 0.08], [-0.39, 1.07, 0.38]],
  tub_scallion: ['파', [-0.02, 0.77, -0.33], [0.17, 0.87, -0.12]],
  tub_chashu: ['차슈', [-0.19, 0.77, -0.33], [-0.05, 0.88, -0.12]],
  tub_eggs: ['달걀', [-0.35, 0.77, -0.33], [-0.21, 0.88, -0.12]],
  board: ['도마', [-0.45, 0.755, -0.62], [-0.05, 0.8, -0.42]],
  ledger: ['장부', [0.3, 0.755, -0.61], [0.5, 0.78, -0.43]],
  phone: ['전화', [0.6, 0.755, -0.6], [0.8, 0.86, -0.44]],
  guest1: ['손님 1', [0.4, 0.8, 0.68], [0.68, 1.3, 0.92]],
  guest2: ['손님 2', [-0.14, 0.8, 0.68], [0.14, 1.3, 0.92]],
  guest3: ['손님 3', [-0.68, 0.8, 0.68], [-0.4, 1.3, 0.92]],
};
const corners = (lo, hi) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]));
const COOK = Object.keys(things).filter((k) => !/guest/.test(k));
const GUESTS = ['guest1', 'guest2', 'guest3'];

// 구도: 담을 물건, 바라보는 각도(수평선에서 내려다보는 도), 세로 시야각, 지붕을 자르는 높이
const shots = {
  all: (tall) => tall ? { see: [...COOK, ...GUESTS], pitch: 50, fov: 40, cut: 1.12 } : { see: [...COOK, ...GUESTS], pitch: 33, fov: 50, cut: 1.12 },
  bench: () => ({ see: COOK, pitch: 66, fov: 35, cut: 1.12 }),
  guests: () => ({ see: GUESTS, pitch: 10, fov: 40, cut: 1.12 }),
  noodle: () => ({ see: ['bowls', 'basket_left', 'basket_right', 'tub_scallion'], pitch: 48, fov: 40, cut: 1.12 }),
  soup: () => ({ see: ['pot_left', 'pot_right', 'tub_chashu', 'tub_eggs', 'tub_scallion'], pitch: 48, fov: 40, cut: 1.12 }),
  board: () => ({ see: ['board'], pitch: 68, fov: 35, cut: 1.12 }),
  ledger: () => ({ see: ['ledger', 'phone'], pitch: 62, fov: 35, cut: 1.12 }),
};
const stations = { guests: '손님', noodle: '면·그릇', soup: '육수·토핑', board: '도마', ledger: '장부·전화' };
const names = { A: '한 자리', B: '자리 옮기기', C: '두 칸 화면' };

function fit(key, w, h, pad) {
  const s = shots[key](h > w);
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
  return { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: s.fov, cut: s.cut };
}

let panes = [];
function layout(jump) {
  const phone = { full: null, tall: [390, 664], wide: [750, 342] }[size];
  frame.classList.toggle('phone', !!phone);
  frame.style.width = phone ? phone[0] + 'px' : ''; frame.style.height = phone ? phone[1] + 'px' : '';
  const W = frame.clientWidth, H = frame.clientHeight, tall = H > W;
  frame.classList.toggle('wide', !tall);
  renderer.setSize(W, H, false);
  const top = tall ? 84 : 40, old = panes[0];
  tabs.style.display = variant === 'B' ? '' : 'none';
  if (variant === 'A') panes = [{ key: 'all', x: 0, y: 0, w: W, h: H, pad: { top: top + 20, bottom: 14 } }];
  if (variant === 'B') panes = [{ key: station, x: 0, y: 0, w: W, h: H, pad: { top: top + (station === 'guests' ? 24 : 0), bottom: 72 } }];
  if (variant === 'C') {
    const cutAt = tall ? Math.round(H * 0.4) : Math.round(W * 0.36);
    panes = tall
      ? [{ key: 'guests', x: 0, y: 0, w: W, h: cutAt, pad: { top: 112, bottom: 4 } }, { key: 'bench', x: 0, y: cutAt, w: W, h: H - cutAt, pad: { top: 12, bottom: 12 } }]
      : [{ key: 'guests', x: 0, y: 0, w: cutAt, h: H, pad: { top: 110, bottom: 10 } }, { key: 'bench', x: cutAt, y: 0, w: W - cutAt, h: H, pad: { top: 74, bottom: 12 } }];
  }
  for (const p of panes) {
    p.to = fit(p.key, p.w, p.h, p.pad);
    p.cam = new THREE.PerspectiveCamera(p.to.fov, p.w / p.h, 0.05, 60);
  }
  const p = panes[0];
  if (!jump && old && panes.length === 1) { p.from = { pos: old.cam.position.clone(), quat: old.cam.quaternion.clone(), fov: old.cam.fov }; p.t0 = performance.now(); }
  tabs.replaceChildren(...Object.entries(stations).map(([k, label]) => {
    const b = document.createElement('button'); b.textContent = label; b.classList.toggle('on', k === station);
    b.onclick = () => { if (k !== station) { station = k; stats.moves++; layout(); drawTask(); } }; return b;
  }));
  drawBar();
}

// 시험 주문: 한 그릇을 만들어 내고, 전화를 받고, 도마로 간다.
const steps = [['bowls', '그릇 꺼내기'], ['basket_left', '면 1 건지기'], ['pot_right', '간장 육수 붓기'], ['tub_scallion', '파 올리기'], ['tub_eggs', '달걀 올리기'], ['guest1', '손님 1에게 내기'], ['phone', '전화 받기'], ['ledger', '장부에 적기'], ['basket_right', '면 2 건지기'], ['pot_left', '돼지뼈 육수 붓기'], ['tub_chashu', '차슈 올리기'], ['guest2', '손님 2에게 내기'], ['board', '도마로 가기']];
const results = {};
let stats;
const restart = () => { stats = { step: 0, miss: 0, moves: 0, start: 0, end: 0 }; drawTask(); };
function drawTask() {
  const s = steps[stats.step];
  const secs = stats.start ? ((stats.end || performance.now()) - stats.start) / 1000 : 0;
  const line = '빗나감 ' + stats.miss + ' · 화면 전환 ' + stats.moves + ' · ' + secs.toFixed(1) + '초';
  task.innerHTML = s ? (stats.step + 1) + '/' + steps.length + ' ' + s[1] + '<small>' + line + '</small>' : '끝! ' + line + '<small>' + Object.entries(results).map(([k, v]) => k + ' ' + v).join(' / ') + '</small>';
  for (const [i, b] of [...tabs.children].entries()) b.classList.toggle('alert', s?.[0] === 'phone' && Object.keys(stations)[i] === 'ledger' && station !== 'ledger');
}

function rects(p) {
  return Object.entries(things).flatMap(([key, [label, lo, hi]]) => {
    const v = corners(lo, hi).map((c) => c.project(p.cam));
    if (v.some((c) => c.z > 1)) return [];
    const xs = v.map((c) => p.x + ((c.x + 1) / 2) * p.w), ys = v.map((c) => p.y + ((1 - c.y) / 2) * p.h);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (cx < p.x || cx > p.x + p.w || cy < p.y || cy > p.y + p.h) return [];
    if (panes.length === 2 && (p.key === 'guests') !== key.startsWith('guest')) return [];
    return [{ key, label, x0, y0, w: x1 - x0, h: y1 - y0, cx, cy }];
  });
}
canvas.addEventListener('pointerdown', (e) => {
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const p = panes.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
  // 실제 크기가 44px보다 작으면 44px까지 넓혀서 받는다.
  const hit = rects(p).filter((o) => Math.abs(x - o.cx) <= Math.max(o.w, 44) / 2 && Math.abs(y - o.cy) <= Math.max(o.h, 44) / 2)
    .sort((a, b) => Math.hypot(x - a.cx, y - a.cy) - Math.hypot(x - b.cx, y - b.cy))[0];
  if (stats.step >= steps.length) return;
  stats.start ||= performance.now();
  const ok = hit?.key === steps[stats.step][0];
  if (ok) stats.step++; else stats.miss++;
  if (stats.step === steps.length) { stats.end = performance.now(); results[variant + (frame.clientHeight > frame.clientWidth ? ' 세로' : ' 가로')] = ((stats.end - stats.start) / 1000).toFixed(1) + '초, 빗나감 ' + stats.miss; }
  const s = document.createElement('div'); s.className = 'spark ' + (ok ? 'ok' : 'no'); s.style.left = x + 'px'; s.style.top = y + 'px';
  frame.append(s); setTimeout(() => s.remove(), 350); drawTask();
});

function drawBar() {
  const b = (label, on, f, cls = '') => { const n = document.createElement('button'); n.textContent = label; n.className = cls + (on ? ' on' : ''); n.onclick = f; return n; };
  const label = document.createElement('span'); label.textContent = variant + ' ' + names[variant];
  bar.replaceChildren(b('←', false, () => flip(-1)), label, b('→', false, () => flip(1)),
    b('꽉 찬 화면', size === 'full', () => resize('full'), 'pc'), b('폰 세로', size === 'tall', () => resize('tall'), 'pc'), b('폰 가로', size === 'wide', () => resize('wide'), 'pc'),
    b('이름', showNames, () => { showNames = !showNames; drawBar(); }), b('크기', showHits, () => { showHits = !showHits; drawBar(); }), b('다시', false, restart));
}
const save = () => { q.set('variant', variant); q.set('size', size); history.replaceState(null, '', '?' + q); };
function flip(n) { variant = 'ABC'[('ABC'.indexOf(variant) + n + 3) % 3]; station = 'noodle'; save(); restart(); layout(true); }
function resize(s) { size = s; save(); layout(true); }
addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') flip(-1); if (e.key === 'ArrowRight') flip(1); });
addEventListener('resize', () => layout(true));

function tick() {
  const H = frame.clientHeight; let html = '';
  renderer.setScissorTest(true);
  for (const p of panes) {
    const t = p.from ? Math.min(1, (performance.now() - p.t0) / 260) : 1, k = t * t * (3 - 2 * t);
    if (p.from) { p.cam.position.lerpVectors(p.from.pos, p.to.pos, k); p.cam.quaternion.slerpQuaternions(p.from.quat, p.to.quat, k); p.cam.fov = p.from.fov + (p.to.fov - p.from.fov) * k; }
    else { p.cam.position.copy(p.to.pos); p.cam.quaternion.copy(p.to.quat); }
    p.cam.updateProjectionMatrix(); p.cam.updateMatrixWorld();
    cut.constant = p.to.cut; for (const l of lanterns) l.visible = false;
    renderer.setViewport(p.x, H - p.y - p.h, p.w, p.h); renderer.setScissor(p.x, H - p.y - p.h, p.w, p.h);
    renderer.render(scene, p.cam);
    for (const o of rects(p)) {
      if (o.key.startsWith('guest')) { const g = guests[+o.key[5] - 1]; html += '<div class="bubble" style="left:' + o.cx + 'px;top:' + (o.y0 - 2) + 'px">' + g[2] + '<i style="--p:' + g[3] + '%"></i></div>'; }
      else if (showNames && !showHits) html += '<div class="name" style="left:' + o.cx + 'px;top:' + (o.y0 + o.h) + 'px">' + o.label + '</div>';
      if (showHits) html += '<div data-n="' + o.label + '" class="hit ' + (Math.min(o.w, o.h) < 44 ? 'small' : '') + '" style="left:' + o.x0 + 'px;top:' + o.y0 + 'px;width:' + o.w + 'px;height:' + o.h + 'px">' + Math.round(o.w) + '×' + Math.round(o.h) + '</div>';
    }
  }
  if (panes.length === 2) { const p = panes[1]; html += '<div class="divider" style="' + (p.x ? 'left:' + (p.x - 2) + 'px;top:0;width:4px;height:100%' : 'top:' + (p.y - 2) + 'px;left:0;height:4px;width:100%') + '"></div>'; }
  marks.innerHTML = html;
  requestAnimationFrame(tick);
}
restart(); layout(true); tick();
setInterval(() => { if (stats.start && !stats.end) drawTask(); }, 200);
document.title = '[시제품] 준비됨';
