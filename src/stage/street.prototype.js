// 시제품: 버릴 코드다. 물음은 "주방 시점과 정면 시점에서 포차 뒤의 밤거리를 얼마나, 어떤 모습으로 보여줄 것인가?" (이슈 #23)
// ?variant=A 불빛만(건물 없음), B 그림자 골목(납작한 윤곽과 창), C 가게 골목(입체 건물과 소품)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadPocha } from './pocha';

const $ = (s) => document.querySelector(s);
const frame = $('#frame'),
  canvas = $('canvas'),
  marks = $('#marks'),
  bar = $('#bar');
const q = new URLSearchParams(location.search);
const real = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('real', real);
const NAMES = { A: '불빛만', B: '그림자 골목', C: '가게 골목' };
const VIEWS = { kitchen: '주방 시점', front: '정면 시점' };
const TIMES = { day: '낮 준비', night: '밤 영업', close: '마감 정산' };
const DAYS = { plain: '평범한 날', rain: '비', cold: '한파', fest: '축제' };
const PLACES = {
  pocha: '포차',
  empty: '엔딩: 빈 골목',
  shop: '엔딩: 작은 가게',
};
const S = {
  variant: 'A',
  view: 'kitchen',
  time: 'night',
  day: 'plain',
  place: 'pocha',
  size: real ? 'full' : 'tall',
};
for (const k of Object.keys(S))
  if (q.get(k) && !(k === 'size' && real)) S[k] = q.get(k);
let seed = 7;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = (a) => a[Math.floor(rnd() * a.length)];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0, 8, 26);
const pocha = await loadPocha();
const ambient = new THREE.HemisphereLight(0xffe9d2, 0x5a5468),
  sun = new THREE.DirectionalLight(0xffd0a0);
sun.position.set(-3, 5, 4);
const frontLamp = new THREE.PointLight(0xffc27a, 1.4, 4);
frontLamp.position.set(0, 1.5, 0.15);
scene.add(ambient, sun, frontLamp, pocha.root);
const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.12);
pocha.root.getObjectByName('cart').traverse((o) => {
  if (o.isMesh) {
    o.material = o.material.clone();
    o.material.clippingPlanes = [cut];
    o.material.side = THREE.DoubleSide;
  }
});
const lanterns = ['fl', 'fr', 'rl', 'rr'].map((n) =>
  pocha.root.getObjectByName('lantern_' + n),
);

const mat = (color, extra) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness: 0.85,
    flatShading: true,
    ...extra,
  });
const mesh = (geo, color, x = 0, y = 0, z = 0, extra) => {
  const m = new THREE.Mesh(geo, mat(color, extra));
  m.position.set(x, y, z);
  return m;
};
const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.IcosahedronGeometry(r, 1), c, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
const box = (w, h, d, c, x, y, z) =>
  mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z);
const cyl = (a, b, h, c, x, y, z, n = 10) =>
  mesh(new THREE.CylinderGeometry(a, b, h, n), c, x, y, z);
const joint = (x, y, z, ...parts) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(...parts);
  return g;
};

// 요리사는 -Z 쪽에 있다. 손님 얼굴은 -Z를 본다.
function rig({
  skin,
  cloth,
  r = 0.115,
  neck = 0.6,
  body = [0.13, 0.3],
  arm = 0.04,
  hand = skin,
}) {
  const make = (s) =>
    joint(
      s * (body[0] + 0.012),
      neck - 0.12,
      0,
      mesh(new THREE.CapsuleGeometry(arm, 0.17, 3, 7), cloth, 0, -0.09, 0),
      ball(arm * 1.1, hand, 0, -0.21, 0),
    );
  const armL = make(1),
    armR = make(-1);
  armR.add(
    box(0.006, 0.006, 0.17, 0xe8c48a, 0.01, -0.22, -0.07),
    box(0.006, 0.006, 0.17, 0xe8c48a, -0.01, -0.22, -0.07),
  );
  const sticks = armR.children.slice(-2);
  const head = joint(0, neck, 0, ball(r, skin, 0, r * 0.9, 0));
  const torso = joint(
    0,
    0,
    0,
    mesh(
      new THREE.CapsuleGeometry(body[0], body[1], 4, 9),
      cloth,
      0,
      neck / 2 - 0.03,
      0,
    ),
    armL,
    armR,
    head,
  );
  const root = new THREE.Group();
  root.add(torso);
  return { root, torso, head, armL, armR, sticks, ears: [], top: neck + r * 2 };
}
const eyes = (g, r, y, gap = 0.042, s = 0.015) => {
  for (const k of [-1, 1]) g.head.add(ball(s, 0x1a1210, k * gap, y, -r * 0.96));
};

function animalB(kind, look) {
  const ear = (g, s, x, y, tilt, ...parts) => {
    const e = joint(s * x, y, 0.01, ...parts);
    e.base = -s * tilt;
    e.rotation.z = e.base;
    e.side = s;
    g.head.add(e);
    g.ears.push(e);
  };
  const snout = (g, c, r = 0.05) =>
    g.head.add(
      ball(r, c, 0, 0.075, -0.105, 1.1, 0.8, 0.9),
      ball(0.018, 0x1a1210, 0, 0.1, -0.148, 1.2, 0.8, 1),
    );
  if (kind === 'normal') {
    // 곰, 강아지, 판다, 햄스터. 귀는 모두 짧고 둥글거나 처졌다.
    const fur = [0x9a6a44, 0xe0c49a, 0xf4f1ea, 0xe8a552][look],
      g = rig({
        skin: fur,
        cloth: [0x3d6b8f, 0x5b7a5e, 0x8c6a55, 0x7a6a8c][look],
        r: 0.13,
        body: [0.145, 0.28],
      });
    if (look === 2)
      for (const s of [-1, 1])
        g.head.add(
          ball(0.034, 0x2a2628, s * 0.055, 0.137, -0.108, 0.9, 1.2, 0.5),
        );
    if (look === 2)
      for (const s of [-1, 1])
        g.head.add(ball(0.013, 0xffffff, s * 0.055, 0.143, -0.13));
    else eyes(g, 0.13, 0.14, 0.055);
    if (look === 3)
      g.head.add(
        ball(0.062, 0xfff4e4, 0.06, 0.065, -0.085),
        ball(0.062, 0xfff4e4, -0.06, 0.065, -0.085),
        ball(0.014, 0xe86a7a, 0, 0.1, -0.135),
        box(0.022, 0.022, 0.012, 0xffffff, 0, 0.05, -0.142),
      );
    else snout(g, [0xf3dfc0, 0xfff4e4, 0xffffff][look]);
    for (const s of [-1, 1]) {
      if (look === 1) {
        ear(
          g,
          s,
          0.115,
          0.205,
          -0.35,
          ball(0.05, 0x8a5a34, s * 0.012, -0.055, -0.01, 0.6, 1.5, 0.9),
        );
        g.ears.at(-1).k = -0.3;
      } else if (look === 3)
        ear(
          g,
          s,
          0.08,
          0.225,
          0.2,
          ball(0.036, fur, 0, 0.008, 0, 1, 1, 0.6),
          ball(0.02, 0xf0a0a0, 0, 0.008, -0.018, 1, 1, 0.5),
        );
      else
        ear(
          g,
          s,
          0.095,
          0.2,
          0,
          ball(0.05, look === 2 ? 0x2a2628 : fur, 0, 0.015, 0, 1, 1, 0.6),
          ball(
            0.03,
            look === 2 ? 0x4a4448 : 0xf0b8a0,
            0,
            0.015,
            -0.022,
            1,
            1,
            0.5,
          ),
        );
    }
    return g;
  }
  if (kind === 'hurry') {
    const g = rig({
      skin: 0xf6f1ea,
      cloth: 0xffb400,
      r: 0.12,
      body: [0.115, 0.32],
    });
    eyes(g, 0.12, 0.13, 0.055);
    g.head.add(ball(0.016, 0xe86a7a, 0, 0.095, -0.125));
    for (const s of [-1, 1])
      ear(
        g,
        s,
        0.05,
        0.2,
        0.16,
        mesh(
          new THREE.CapsuleGeometry(0.034, 0.18, 3, 7),
          0xf6f1ea,
          0,
          0.11,
          0,
        ),
        mesh(
          new THREE.CapsuleGeometry(0.018, 0.15, 3, 6),
          0xf08a9a,
          0,
          0.11,
          -0.024,
        ),
      );
    return g;
  }
  const g = rig({
    skin: 0xe8702a,
    cloth: 0x3a2450,
    r: 0.125,
    body: [0.14, 0.28],
    hand: 0x3a2018,
  });
  eyes(g, 0.125, 0.14, 0.055);
  const nose = mesh(
    new THREE.ConeGeometry(0.065, 0.13, 7),
    0xfff4e4,
    0,
    0.08,
    -0.135,
  );
  nose.rotation.x = -Math.PI / 2;
  const lens = mesh(
    new THREE.TorusGeometry(0.032, 0.006, 5, 14),
    0xffd76a,
    0.057,
    0.142,
    -0.125,
  );
  g.head.add(nose, ball(0.018, 0x1a1210, 0, 0.08, -0.2), lens);
  for (const s of [-1, 1])
    ear(
      g,
      s,
      0.085,
      0.185,
      0.2,
      mesh(new THREE.ConeGeometry(0.06, 0.15, 4), 0xe8702a, 0, 0.055, 0),
      mesh(new THREE.ConeGeometry(0.03, 0.09, 4), 0x3a2018, 0, 0.05, -0.035),
    );
  g.torso.add(
    mesh(new THREE.ConeGeometry(0.13, 0.26, 4), 0xfaf6ec, 0, 0.42, -0.1),
    cyl(0.09, 0.11, 0.05, 0xfaf6ec, 0, 0.58, 0),
  );
  return g;
}

/* ---------- 도형을 모아 두 덩어리(빛 받는 것, 스스로 빛나는 것)로 굽는다 ---------- */
class Kit {
  lit = [];
  glow = [];
  lamps = [];
  put(geo, color, to) {
    const n = geo.index ? geo.toNonIndexed() : geo;
    n.deleteAttribute('uv');
    const c = new THREE.Color(color),
      k = n.attributes.position.count,
      a = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) a.set([c.r, c.g, c.b], i * 3);
    n.setAttribute('color', new THREE.BufferAttribute(a, 3));
    to.push(n);
  }
  box(w, h, d, c, x, y, z, glow) {
    this.put(
      new THREE.BoxGeometry(w, h, d).translate(x, y, z),
      c,
      glow ? this.glow : this.lit,
    );
    if (glow && w * h > 0.03) this.lamps.push([x, y, z, w, h, c]);
    return this;
  }
  poly(points, c, z) {
    this.put(
      new THREE.ShapeGeometry(
        new THREE.Shape(points.map((p) => new THREE.Vector2(...p))),
      ).translate(0, 0, z),
      c,
      this.lit,
    );
    return this;
  }
  build() {
    const out = new THREE.Group();
    if (this.lit.length)
      out.add(
        new THREE.Mesh(
          mergeGeometries(this.lit),
          new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.95,
            side: THREE.DoubleSide,
          }),
        ),
      );
    if (this.glow.length) {
      const m = new THREE.Mesh(mergeGeometries(this.glow), glowMat);
      out.add(m);
    }
    if (this.lamps.length) out.add(streaks(this.lamps));
    return out;
  }
}
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
// 젖은 바닥의 반사: 빛나는 것만 바닥 아래에 뒤집어 한 번 더 그리고, 반투명한 바닥 너머로 비친다.
function mirror(o) {
  const m = o.clone();
  m.scale.y *= -1;
  m.position.y *= -1;
  m.renderOrder = -2;
  m.userData.mirror = true;
  return m;
}
// 창과 간판은 번진 빛줄기로 비친다.
const streakMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
});
function streaks(lamps) {
  const all = lamps.map(([x, y, z, w, h, c]) => {
    const n = new THREE.PlaneGeometry(w * 1.7, h * 1.3 + 1.1).translate(
        x,
        -y - 0.25,
        z + 0.05,
      ),
      k = new THREE.Color(c),
      a = [];
    for (let i = 0; i < 4; i++) a.push(k.r, k.g, k.b);
    n.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
    return n;
  });
  streakMat.map ??= mist;
  const m = new THREE.Mesh(mergeGeometries(all), streakMat);
  m.renderOrder = -2;
  return m;
}
const softDot = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.62, '#fffc');
  r.addColorStop(0.8, '#fff5');
  r.addColorStop(1, '#fff0');
  x.fillStyle = r;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const mist = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff8');
  r.addColorStop(1, '#fff0');
  x.fillStyle = r;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

/* ---------- 거리 한쪽. 벽면은 z=0이고 +z를 본다. 뒤는 -z다 ---------- */
const WARM = [0xffb45c, 0xffd08a, 0xff8a3c, 0xffe2a8],
  NEON = [0xff5a4a, 0x4fd0c0, 0xffb45c, 0xff7ab0, 0xffd08a];
function sideA() {
  const out = new THREE.Group();
  for (const [n, size, alpha] of [
    [120, 0.5, 0.6],
    [60, 1.1, 0.4],
    [22, 2, 0.24],
  ]) {
    const p = [],
      c = [];
    for (let i = 0; i < n; i++) {
      p.push((rnd() - 0.5) * 22, 0.3 + rnd() * rnd() * 4.5, -1.5 - rnd() * 9);
      const k = new THREE.Color(pick(NEON));
      c.push(k.r, k.g, k.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: softDot,
        size,
        vertexColors: true,
        transparent: true,
        opacity: alpha,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    m.userData.alpha = alpha;
    out.add(m, mirror(m));
  }
  return out;
}
function wires(k, z) {
  const f = (x) => 0.2 * Math.abs(Math.sin((x / 6) * Math.PI));
  for (const y of [3.0, 3.15, 3.4])
    for (let x = -9; x < 9; x += 0.5) {
      const a = y - f(x),
        b = y - f(x + 0.5);
      k.put(
        new THREE.BoxGeometry(Math.hypot(0.5, b - a) + 0.01, 0.018, 0.018)
          .rotateZ(Math.atan2(b - a, 0.5))
          .translate(x + 0.25, (a + b) / 2, z),
        0x0b0c14,
        k.lit,
      );
    }
}
function sideB() {
  const k = new Kit();
  const layer = (z, color, lo, hi, w0, w1, lights) => {
    for (let x = -9; x < 9; ) {
      const w = w0 + rnd() * (w1 - w0),
        h = lo + rnd() * (hi - lo),
        gable = rnd() < 0.5;
      k.poly(
        gable
          ? [
              [x, 0],
              [x + w, 0],
              [x + w, h],
              [x + w + 0.12, h - 0.03],
              [x + w / 2, h + 0.55],
              [x - 0.12, h - 0.03],
              [x, h],
            ]
          : [
              [x, 0],
              [x + w, 0],
              [x + w, h],
              [x + w * 0.7, h],
              [x + w * 0.7, h + 0.25],
              [x + w * 0.45, h + 0.25],
              [x + w * 0.45, h],
              [x, h],
            ],
        color,
        z,
      );
      for (let wy = 0.75; wy < h - 0.35; wy += 0.75)
        for (let wx = x + 0.35; wx < x + w - 0.3; wx += 0.6)
          if (rnd() < lights) {
            const c = pick(WARM);
            k.box(0.3, 0.36, 0.01, c, wx, wy + 0.2, z + 0.02, true);
            k.box(0.02, 0.36, 0.012, color, wx, wy + 0.2, z + 0.026);
          }
      x += w + (rnd() < 0.35 ? 0.7 : 0.04);
    }
  };
  layer(-6, 0x34344e, 4, 6.5, 1.6, 2.8, 0.3);
  layer(-2.6, 0x25263a, 2.8, 4.2, 1.8, 3, 0.24);
  layer(0, 0x171824, 1.7, 2.7, 2, 3.2, 0.26);
  for (const x of [-3.4, 2.7])
    k.box(0.1, 4.4, 0.02, 0x0b0c14, x, 2.2, 0.35).box(
      0.7,
      0.06,
      0.02,
      0x0b0c14,
      x,
      3.4,
      0.35,
    );
  wires(k, 0.35);
  return k.build();
}
function sign(text, bg, fg, w, h, vertical) {
  const c = document.createElement('canvas'),
    s = 128;
  c.width = Math.round(w * s * 1.5);
  c.height = Math.round(h * s * 1.5);
  const x = c.getContext('2d');
  x.fillStyle = bg;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const f = vertical
    ? Math.min(c.width * 0.72, (c.height / text.length) * 0.8)
    : Math.min(c.height * 0.72, (c.width / text.length) * 0.8);
  x.font = '900 ' + f + 'px "Apple SD Gothic Neo", sans-serif';
  if (vertical)
    [...text].forEach((t, i) =>
      x.fillText(t, c.width / 2, (c.height * (i + 0.5)) / text.length),
    );
  else x.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }),
  );
  m.userData.sign = true;
  return m;
}
function sideC(flip) {
  const k = new Kit(),
    out = new THREE.Group(),
    WALL = [0x4a4350, 0x54473f, 0x3d4a52, 0x5a4a4a, 0x474a3e];
  const shutter = (x, w) => {
    for (let y = 0.1; y < 1.95; y += 0.13)
      k.box(w - 0.5, 0.11, 0.05, 0x6a6e74, x, y, 0.03);
    k.box(w - 0.4, 0.2, 0.18, 0x3a3c42, x, 2.05, 0.06);
  };
  const shop = (x, w, c) => {
    k.box(w - 0.4, 1.35, 0.03, 0xffc878, x, 1.15, 0.02, true);
    for (let i = 0; i < 4; i++)
      k.box(
        0.05,
        1.4,
        0.07,
        0x2c2422,
        x - (w - 0.4) / 2 + (i * (w - 0.4)) / 3,
        1.15,
        0.04,
      );
    k.box(w - 0.3, 0.45, 0.12, 0x3a2c26, x, 0.23, 0.04);
    for (let i = 0; i < 7; i++) {
      const s = (w - 0.1) / 7;
      k.put(
        new THREE.BoxGeometry(s, 0.04, 0.62)
          .rotateX(0.42)
          .translate(x - (w - 0.1) / 2 + s * (i + 0.5), 1.98, 0.3),
        i % 2 ? 0xe8dcc8 : c,
        k.lit,
      );
    }
  };
  const door = (x) => {
    k.box(0.85, 1.9, 0.06, 0x2c3a34, x - 0.4, 0.95, 0.03)
      .box(0.5, 0.5, 0.02, 0xffd08a, x - 0.4, 1.45, 0.07, true)
      .box(1.1, 0.14, 0.35, 0x5a5a60, x - 0.4, 0.07, 0.17);
    k.box(0.6, 0.42, 0.3, 0x9a9c9e, x + 0.65, 0.3, 0.16).box(
      0.6,
      0.42,
      0.3,
      0x8a8c90,
      x + 0.65,
      1.7,
      0.16,
    );
  };
  const alley = (x, w) => {
    k.box(w, 4.6, 0.1, 0x1c1e2a, x, 2.3, -5)
      .box(0.3, 0.4, 0.05, 0xffb45c, x + 0.3, 1.7, -4.9, true)
      .box(0.34, 0.5, 0.3, 0x30465a, x - 0.4, 0.25, -0.6)
      .box(0.34, 0.34, 0.3, 0xa0522d, x - 0.4, 0.67, -0.6);
  };
  const units = flip
    ? [
        ['shop', 2.6, 0x3d7a6a],
        ['alley', 1.4],
        ['shutter', 2.5],
        ['shop', 2.6, 0xb84a34],
        ['door', 2.3],
        ['shutter', 2.5],
        ['shop', 2.5, 0x8a6a2c],
      ]
    : [
        ['shutter', 2.4],
        ['shop', 2.6, 0x3d6a8a],
        ['door', 2.3],
        ['shutter', 2.5],
        ['alley', 1.4],
        ['shop', 2.7, 0x4a7a4a],
        ['shutter', 2.4],
      ];
  let x = -8;
  units.forEach(([type, w, c], i) => {
    const m = x + w / 2;
    x += w;
    if (type === 'alley') return alley(m, w);
    k.box(w - 0.02, 4.8, 0.5, WALL[i % 5], m, 2.4, -0.25).box(
      w,
      0.12,
      0.16,
      0x2c2a30,
      m,
      2.5,
      0.04,
    );
    for (const s of [-0.28, 0.28]) {
      const on = rnd() < 0.45;
      k.box(
        0.6,
        0.75,
        0.03,
        on ? pick(WARM) : 0x1a1f2c,
        m + s * w,
        3.35,
        0.02,
        on,
      ).box(0.7, 0.06, 0.12, 0x2c2a30, m + s * w, 2.95, 0.05);
    }
    if (type === 'shutter') shutter(m, w);
    else if (type === 'shop') shop(m, w, c);
    else door(m);
  });
  const px = flip ? 1.9 : -2.35;
  k.box(0.12, 5, 0.12, 0x4a4a4e, px, 2.5, 0.75)
    .box(0.9, 0.07, 0.07, 0x4a4a4e, px, 3.5, 0.75)
    .box(0.5, 0.05, 0.05, 0x4a4a4e, px + 0.25, 2.95, 0.75)
    .box(0.24, 0.08, 0.14, 0xfff0c8, px + 0.5, 2.9, 0.75, true);
  wires(k, 0.75);
  const vx = flip ? -1.0 : 2.0;
  k.box(0.75, 1.6, 0.5, 0xb8342c, vx, 0.8, 0.3).box(
    0.6,
    0.75,
    0.02,
    0xe8f4ff,
    vx,
    1.12,
    0.56,
    true,
  );
  for (let i = 0; i < 12; i++)
    k.box(
      0.07,
      0.15,
      0.03,
      pick([0xd0342c, 0x3d8a5a, 0xe0a020, 0x3d6b8f]),
      vx - 0.22 + (i % 4) * 0.147,
      0.92 + Math.floor(i / 4) * 0.21,
      0.575,
      true,
    );
  for (const [a, b] of flip
    ? [
        [0.4, 0.4],
        [-2.6, 0.35],
      ]
    : [
        [-1.25, 0.35],
        [3.1, 0.45],
      ])
    k.box(0.45, 0.3, 0.35, 0xb8863c, a, 0.15, b)
      .box(0.42, 0.28, 0.33, 0x3d6b8f, a + 0.03, 0.44, b)
      .box(0.3, 0.26, 0.3, 0x8a4a34, a + 0.5, 0.13, b)
      .box(0.2, 0.3, 0.2, 0x4a7a3a, a + 0.5, 0.4, b);
  k.box(18, 0.1, 0.9, 0x55555c, 0, 0.0, 0.42);
  for (const [t, bg, fg, w, h, sx, sy, v] of flip
    ? [
        ['분식', '#c8402c', '#fff3df', 1.2, 0.42, 0.15, 2.3],
        ['세탁', '#2f6a5a', '#fff3df', 0.4, 0.95, -2.7, 2.3, 1],
      ]
    : [
        ['국수', '#2f5d8a', '#fff3df', 1.3, 0.42, -4.3, 2.35],
        ['이발', '#fff3df', '#b3261e', 0.4, 0.95, -1.2, 2.2, 1],
        ['철물', '#e0a020', '#2b1810', 1.3, 0.42, 4.55, 2.35],
      ]) {
    const m = sign(t, bg, fg, w, h, v);
    m.position.set(sx, sy, 0.24);
    out.add(m);
    k.lamps.push([sx, sy, 0.24, w, h, bg]);
  }
  out.add(k.build());
  return out;
}
const SIDES = { A: sideA, B: sideB, C: sideC };

/* ---------- 바닥. 투명한 곳이 물웅덩이다 ---------- */
const groundTex = document.createElement('canvas');
groundTex.width = groundTex.height = 2048;
const groundMap = new THREE.CanvasTexture(groundTex);
groundMap.colorSpace = THREE.SRGBColorSpace;
groundMap.anisotropy = 8;
groundMap.wrapS = groundMap.wrapT = THREE.MirroredRepeatWrapping;
groundMap.repeat.set(3, 3);
groundMap.offset.set(-1, -1);
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(48, 48),
  new THREE.MeshStandardMaterial({
    map: groundMap,
    transparent: true,
    roughness: 0.75,
  }),
);
ground.rotation.x = -Math.PI / 2;
ground.renderOrder = -1;
scene.add(ground);
const at = (x, z) => [(x + 8) * 128, (z + 8) * 128];
function paintGround() {
  seed = 11;
  const x = groundTex.getContext('2d'),
    wet = S.day === 'rain',
    snow = S.day === 'cold',
    L = 2048;
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, L, L);
  x.fillStyle = wet ? '#30313b' : '#474751';
  x.globalAlpha = wet ? 0.8 : 1;
  x.fillRect(0, 0, L, L);
  x.globalAlpha = 1;
  x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = rnd() < 0.5 ? '#ffffff10' : '#00000022';
    x.fillRect(rnd() * L, rnd() * L, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  if (S.variant === 'C') {
    x.strokeStyle = '#0004';
    x.lineWidth = 3;
    for (let z = 0; z < L; z += 38) {
      x.beginPath();
      x.moveTo(0, z);
      x.lineTo(L, z);
      x.stroke();
      for (let a = (z / 38) % 2 ? 0 : 38; a < L; a += 76) {
        x.beginPath();
        x.moveTo(a, z);
        x.lineTo(a, z + 38);
        x.stroke();
      }
    }
    const [mx, mz] = at(-0.75, 1.95);
    x.fillStyle = '#2c2d34';
    x.beginPath();
    x.arc(mx, mz, 40, 0, 7);
    x.fill();
    x.strokeStyle = '#6a6a74';
    x.lineWidth = 5;
    x.stroke();
    for (let i = -2; i < 3; i++) {
      x.beginPath();
      x.moveTo(mx - 26, mz + i * 11);
      x.lineTo(mx + 26, mz + i * 11);
      x.stroke();
    }
    const [, gz] = at(0, 2.75);
    x.fillStyle = '#22232a';
    x.fillRect(0, gz, L, 26);
  }
  if (S.variant === 'B') {
    const [, gz] = at(0, 2.35);
    x.fillStyle = '#c8b06a55';
    x.fillRect(0, gz, L, 14);
  }
  x.globalCompositeOperation = 'destination-out';
  const spots = [
    [0.95, 1.75, 0.55],
    [-0.35, 1.7, 0.45],
    [-1.1, 1.3, 0.4],
    [0.3, 2.4, 0.6],
    [1.5, 1.1, 0.4],
    [-1.6, 2.3, 0.6],
  ];
  for (let i = 0; i < 26; i++)
    spots.push([(rnd() - 0.5) * 13, (rnd() - 0.5) * 13, 0.3 + rnd() * 0.6]);
  if (wet || (!snow && S.time !== 'day'))
    for (const [a, b, r] of spots) {
      const [cx, cz] = at(a, b);
      for (let i = 0; i < 5; i++) {
        const rr = r * (0.5 + rnd() * 0.5) * 128 * (wet ? 1.25 : 0.8),
          ox = cx + (rnd() - 0.5) * r * 180,
          oz = cz + (rnd() - 0.5) * r * 80,
          gr = x.createRadialGradient(0, 0, rr * 0.55, 0, 0, rr);
        gr.addColorStop(0, wet ? '#000000b0' : '#00000070');
        gr.addColorStop(1, '#0000');
        x.save();
        x.translate(ox, oz);
        x.scale(1, 0.55);
        x.fillStyle = gr;
        x.beginPath();
        x.arc(0, 0, rr, 0, 7);
        x.fill();
        x.restore();
      }
    }
  if (snow) {
    x.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 1500; i++) {
      const a = (rnd() - 0.5) * 16,
        b = (rnd() - 0.5) * 16;
      if (Math.abs(a) < 1.5 && b > -0.9 && b < 1.6 && rnd() < 0.93) continue;
      const [cx, cz] = at(a, b),
        r = 30 + rnd() * 70,
        gr = x.createRadialGradient(cx, cz, 0, cx, cz, r);
      gr.addColorStop(0, '#cfd6e6b0');
      gr.addColorStop(1, '#cfd6e600');
      x.fillStyle = gr;
      x.fillRect(cx - r, cz - r, r * 2, r * 2);
    }
  }
  ground.material.roughness = wet ? 0.35 : 0.75;
  groundMap.needsUpdate = true;
}

/* ---------- 작은 가게. 초롱과 천막 색을 이어받는다 ---------- */
function makeShop() {
  const k = new Kit(),
    out = new THREE.Group(),
    O = 0xe8691c;
  k.box(2.7, 2.9, 1.2, 0x6a4a34, 0, 1.45, -0.6)
    .box(2.9, 0.12, 1.5, 0x3a2820, 0, 2.95, -0.5)
    .box(2.7, 0.5, 0.1, 0x4a3226, 0, 0.25, 0.03);
  k.box(1.45, 1.05, 0.03, 0xffc878, -0.5, 1.1, 0.03, true);
  for (let i = 0; i < 4; i++)
    k.box(0.05, 1.1, 0.06, 0x2c1c16, -1.22 + i * 0.48, 1.1, 0.05);
  k.box(0.8, 1.75, 0.06, 0x3a2820, 0.85, 0.9, 0.03)
    .box(0.6, 1.2, 0.03, 0xffd8a0, 0.85, 1.05, 0.06, true)
    .box(0.04, 1.2, 0.05, 0x2c1c16, 0.85, 1.05, 0.08);
  for (let i = 0; i < 9; i++)
    k.put(
      new THREE.BoxGeometry(0.31, 0.04, 0.75)
        .rotateX(0.42)
        .translate(-1.24 + i * 0.31, 1.95, 0.35),
      i % 2 ? 0xf4e4c8 : O,
      k.lit,
    );
  for (let i = 0; i < 3; i++)
    k.box(0.25, 0.42, 0.02, O, 0.58 + i * 0.27, 1.55, 0.12);
  out.add(k.build());
  const s = sign('라멘', '#fff3df', '#b3261e', 1.3, 0.5);
  s.position.set(0, 2.5, 0.03);
  out.add(s);
  for (const x of [-1.25, 1.25]) {
    const l = lanterns[0].clone();
    l.position.set(x, 1.62, 0.8);
    out.add(l);
    const p = new THREE.PointLight(0xff9a4a, 2.6, 6);
    p.position.set(x, 1.5, 1);
    out.add(p);
  }
  return out;
}

/* ---------- 비, 눈, 김, 축제 등불 ---------- */
const N = { rain: 420, cold: 420 },
  drops = Array.from({ length: 420 }, () => [
    Math.random(),
    Math.random(),
    Math.random(),
    0.7 + Math.random() * 0.6,
  ]);
const rain = new THREE.LineSegments(
  new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(N.rain * 6), 3),
  ),
  new THREE.LineBasicMaterial({
    color: 0xb8cce8,
    transparent: true,
    opacity: 0.42,
  }),
);
const snow = new THREE.Points(
  new THREE.BufferGeometry().setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(N.cold * 3), 3),
  ),
  new THREE.PointsMaterial({
    map: softDot,
    color: 0xffffff,
    size: 0.05,
    transparent: true,
    depthWrite: false,
  }),
);
rain.frustumCulled = snow.frustumCulled = false;
const ringGeo = new THREE.RingGeometry(0.8, 1, 14).rotateX(-Math.PI / 2),
  rings = new THREE.InstancedMesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: 0xc8dcf4,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
    70,
  );
rings.frustumCulled = false;
const ringSeed = Array.from({ length: 70 }, () => [
  Math.random(),
  Math.random(),
  Math.random(),
]);
scene.add(rain, snow, rings);
const steam = Array.from({ length: 34 }, (_, i) => {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: mist,
      transparent: true,
      depthWrite: false,
      color: 0xfff0e0,
    }),
  );
  s.k = i;
  scene.add(s);
  return s;
});
function weather(t) {
  const front = S.view === 'front',
    x0 = front ? -4 : -2.2,
    x1 = -x0,
    z0 = front ? -1.9 : 0.98,
    z1 = front ? 4 : 3.6,
    dry = (x, z) =>
      S.place !== 'empty' &&
      Math.abs(x) < (S.place === 'shop' ? 1.45 : 1.05) &&
      z < 0.95 &&
      z > (S.place === 'shop' ? -3 : -0.85);
  rain.visible = rings.visible = S.day === 'rain';
  snow.visible = S.day === 'cold';
  if (rain.visible) {
    const a = rain.geometry.attributes.position;
    drops.forEach(([p, r, s, v], i) => {
      const x = x0 + p * (x1 - x0),
        z = z0 + r * (z1 - z0),
        y = dry(x, z) ? -9 : 3.8 - ((s * 3.8 + t * 6.5 * v) % 3.8);
      a.setXYZ(i * 2, x, y, z);
      a.setXYZ(i * 2 + 1, x + 0.012, y + 0.2, z);
    });
    a.needsUpdate = true;
    const m = new THREE.Matrix4();
    ringSeed.forEach(([p, r, s], i) => {
      const f = (t * 1.5 + s) % 1,
        n = Math.floor(t * 1.5 + s),
        h = (k) => {
          const v = Math.sin((i + n * 71.3) * k) * 43758.5;
          return v - Math.floor(v);
        },
        x = x0 + h(12.9) * (x1 - x0),
        z = z0 + h(78.2) * (z1 - z0),
        k = dry(x, z) ? 0 : f * 0.09;
      m.makeScale(k, 1, k).setPosition(x, 0.006, z);
      rings.setMatrixAt(i, m);
    });
    rings.instanceMatrix.needsUpdate = true;
  }
  if (snow.visible) {
    const a = snow.geometry.attributes.position;
    drops.forEach(([p, r, s, v], i) => {
      const z = z0 + r * (z1 - z0),
        y = 3.6 - ((s * 3.6 + t * 0.55 * v) % 3.6),
        x = x0 + p * (x1 - x0) + Math.sin(t * v + i) * 0.12;
      a.setXYZ(i, x, dry(x, z) ? -9 : y, z);
    });
    a.needsUpdate = true;
  }
  const many = S.day === 'cold' ? 34 : 12;
  steam.forEach((s, i) => {
    s.visible = i < many && S.place === 'pocha';
    const f = (t * 0.32 + i * 0.381) % 1,
      px = i % 2 ? -0.21 : -0.56;
    s.position.set(
      px + Math.sin(t + i * 2) * 0.05 * f,
      1.02 + f * (S.day === 'cold' ? 0.75 : 0.45),
      0.23 + f * 0.1,
    );
    s.scale.setScalar(0.14 + f * (S.day === 'cold' ? 0.5 : 0.28));
    s.material.opacity =
      Math.sin(f * Math.PI) * (S.day === 'cold' ? 0.42 : 0.3);
  });
}
function festival() {
  const k = new Kit(),
    C = [0xff5a3c, 0xffc14a, 0xff7a9a, 0x5ad0b0];
  for (const [z, y] of S.view === 'front'
    ? [
        [-1.25, 2.75],
        [-0.95, 3.15],
      ]
    : [
        [3.3, 1.9],
        [4.0, 2.5],
      ])
    for (let i = -9; i < 9; i++) {
      const u = i * 0.45,
        d = 0.22 * Math.sin((((i + 9) % 6) / 6) * Math.PI);
      k.box(0.47, 0.012, 0.012, 0x1a1210, u + 0.22, y - d + 0.13, z);
      k.put(
        new THREE.IcosahedronGeometry(0.1, 1)
          .scale(1, 1.2, 1)
          .translate(u, y - d, z),
        C[(i + 9) % 4],
        k.glow,
      );
      k.lamps.push([u, y - d, z, 0.3, 0.3, C[(i + 9) % 4]]);
    }
  const out = k.build();
  for (const [x, c] of [
    [-1.1, 0xff7a4a],
    [1.1, 0xffc14a],
  ]) {
    const l = new THREE.PointLight(c, S.view === 'front' ? 3 : 7, 5);
    l.position.set(
      x,
      S.view === 'front' ? 1.9 : 1.3,
      S.view === 'front' ? -0.9 : 2.5,
    );
    out.add(l);
  }
  return out;
}

/* ---------- 손님 다섯: 가만히 기다린다 ---------- */
let guests = [];
function seatGuests() {
  for (const o of guests) o.root.removeFromParent();
  guests = [];
  if (S.place === 'empty' || S.time !== 'night') return;
  const list =
    S.place === 'shop'
      ? [
          ['normal', 0, -0.6, 1.0],
          ['hurry', 0, 0.1, 1.15],
          ['gourmet', 0, 0.75, 1.0],
        ]
      : [
          ['normal', 0, 0.54, 0.8],
          ['hurry', 0, 0, 0.8],
          ['gourmet', 0, -0.54, 0.8],
          ['normal', 3, 0.27, 1.32],
          ['normal', 2, -0.27, 1.32],
        ];
  list.forEach(([kind, look, x, z], i) => {
    const o = animalB(kind, look);
    for (const c of o.sticks) c.visible = false;
    if (S.day === 'rain')
      o.torso.add(
        mesh(
          new THREE.CylinderGeometry(0.1, 0.27, 0.36, 10),
          0x4fb3c8,
          0,
          0.4,
          0,
        ),
      );
    if (S.day === 'cold') {
      const s = mesh(
        new THREE.TorusGeometry(0.1, 0.042, 6, 12),
        0xc9302c,
        0,
        0.575,
        0,
      );
      s.rotation.x = Math.PI / 2;
      o.torso.add(s);
    }
    o.root.position.set(x, S.place === 'shop' || i > 2 ? 0.62 : 0.5, z);
    if (S.place === 'shop') o.root.position.y = 0.05;
    if (S.place === 'shop' && S.variant === 'C') {
      o.root.position.x += 0.5;
      o.root.position.z -= 2.0;
    }
    o.seed = i * 1.7;
    scene.add(o.root);
    guests.push(o);
  });
}

/* ---------- 때. 앞의 셋은 지금 게임의 조명표다 ---------- */
const LIGHT = {
  day: { sky: 0xd98a5b, amb: 2.2, sun: 2.4, glow: 0, lamp: 0.35 },
  night: { sky: 0x12141f, amb: 1.1, sun: 0.25, glow: 1, lamp: 1 },
  close: { sky: 0x0b0c14, amb: 0.6, sun: 0.15, glow: 0.35, lamp: 0.6 },
};
let street,
  fest,
  shop = makeShop();
scene.add(shop);
const lanternMirror = lanterns.map((l) => {
  const m = mirror(l);
  pocha.root.add(m);
  return m;
});
function build() {
  street?.removeFromParent();
  fest?.removeFromParent();
  fest = null;
  const front = S.view === 'front',
    l = LIGHT[S.time];
  seed = front ? 7 : 23;
  street = SIDES[S.variant](!front);
  street.position.z = front ? -2.3 : 4.3;
  street.rotation.y = front ? 0 : Math.PI;
  scene.add(street);
  if (S.day === 'fest') scene.add((fest = festival()));
  const sky = new THREE.Color(l.sky);
  if (S.day === 'rain')
    sky.lerp(new THREE.Color(S.time === 'day' ? 0x6a7080 : 0x141a26), 0.7);
  if (S.day === 'cold')
    sky.lerp(new THREE.Color(S.time === 'day' ? 0xb8bcc8 : 0x1c2436), 0.7);
  scene.background.copy(sky);
  scene.fog.color.copy(sky);
  scene.fog.near = S.day === 'cold' ? 5 : 8;
  scene.fog.far = S.day === 'cold' ? 18 : 26;
  ambient.intensity = l.amb;
  sun.intensity = S.day === 'rain' || S.day === 'cold' ? l.sun * 0.3 : l.sun;
  const gone = S.place !== 'pocha';
  pocha.setGlow(gone && S.place === 'empty' ? 0 : l.glow);
  frontLamp.intensity =
    S.place === 'pocha' && S.view === 'kitchen' ? 1.4 * l.glow : 0;
  glowMat.color.setScalar(S.time === 'day' ? 0.75 : l.lamp);
  streakMat.color.setScalar(S.time === 'day' ? 0.3 : l.lamp * 4);
  street.traverse((o) => {
    if (o.userData.alpha)
      o.material.opacity =
        o.userData.alpha * (S.time === 'day' ? 0.35 : l.lamp);
    if (o.userData.sign || (o.material?.map?.isCanvasTexture && !o.isPoints))
      o.material.color.setScalar(S.time === 'close' ? 0.55 : 0.9);
  });
  pocha.root.traverse((o) => {
    if (o.isPointLight) o.visible = !gone;
  });
  for (const c of pocha.root.children)
    if (!c.isPointLight)
      c.visible =
        S.place === 'pocha' || (S.place === 'empty' && c.name === 'stool_a');
  for (const n of lanterns) n.visible = S.place === 'pocha' && front;
  for (const m of lanternMirror) m.visible = S.place === 'pocha';
  shop.visible = S.place === 'shop';
  // C에서는 포차 바로 뒤의 셔터 내린 가게가 내 가게로 열린다.
  shop.position.set(
    S.variant === 'C' ? 0.55 : 0,
    0,
    S.variant === 'C' ? -2.2 : 0,
  );
  shop.scale.setScalar(S.variant === 'C' ? 0.92 : 1);
  cut.constant = front ? 99 : 1.12;
  paintGround();
  seatGuests();
  layout();
}

/* ---------- 구도: 주방은 카메라 결정(#2), 정면은 정산 시제품(#21)의 값 ---------- */
const FRAMED = [
  [
    [0.2, 0.92, 0.08],
    [0.72, 1.1, 0.34],
  ],
  [
    [-0.73, 0.93, 0.08],
    [-0.04, 1.07, 0.38],
  ],
  [
    [-0.68, 0.8, 0.68],
    [0.68, 1.3, 0.92],
  ],
  [
    [-0.45, 0.755, -0.62],
    [0.5, 0.8, -0.42],
  ],
  [
    [-0.35, 0.76, -0.33],
    [0.75, 0.9, -0.12],
  ],
].flatMap(([a, b]) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map(
    (i) =>
      new THREE.Vector3(
        i & 1 ? b[0] : a[0],
        i & 2 ? b[1] : a[1],
        i & 4 ? b[2] : a[2],
      ),
  ),
);
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
let tilt = 0.3;
function layout() {
  const phone = { full: null, tall: [390, 664], wide: [750, 342] }[S.size];
  frame.classList.toggle('phone', !!phone);
  frame.style.width = phone ? phone[0] + 'px' : '';
  frame.style.height = phone ? phone[1] + 'px' : '';
  const w = frame.clientWidth,
    h = frame.clientHeight,
    tall = h > w;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (S.view === 'front') {
    tilt = 0;
    camera.fov = 30;
    const d = Math.max(1.35, 1.35 / camera.aspect) / Math.tan(Math.PI / 12),
      y = tall ? 1.55 : 1.15;
    camera.position.set(-0.32 * d, 1.1 + 0.2 * d, 0.93 * d);
    camera.lookAt(0, y, 0);
    camera.updateProjectionMatrix();
    marks.innerHTML = '';
    return drawBar();
  }
  camera.fov = tall ? 40 : 50;
  tilt = tall ? 0.45 : 0.28;
  const angle = THREE.MathUtils.degToRad(tall ? 50 : 33),
    dir = new THREE.Vector3(0, Math.sin(angle), -Math.cos(angle)),
    look = new THREE.Box3()
      .setFromPoints(FRAMED)
      .getCenter(new THREE.Vector3());
  const top = 1 - (2 * (tall ? 118 : 74)) / h,
    bottom = -1 + 28 / h,
    side = 1 - 20 / w;
  let d = 3;
  for (let i = 0; i < 60; i++) {
    camera.position.copy(look).addScaledVector(dir, d);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const n = FRAMED.map((p) => p.clone().project(camera)),
      xs = n.map((p) => p.x),
      ys = n.map((p) => p.y),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys);
    const scale = Math.max((x1 - x0) / (2 * side), (y1 - y0) / (top - bottom)),
      half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
    look
      .addScaledVector(
        new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion),
        ((y0 + y1) / 2 - (top + bottom) / 2) * half * 0.7,
      )
      .addScaledVector(
        new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion),
        ((x0 + x1) / 2) * half * camera.aspect * 0.7,
      );
    d *= 1 + (scale - 1) * 0.7;
  }
  camera.updateMatrixWorld();
  marks.innerHTML =
    S.time === 'night' && S.place === 'pocha'
      ? [0.54, 0, -0.54]
          .map((x, i) => {
            const p = new THREE.Vector3(x, 1.3, 0.8).project(camera);
            return (
              '<div class="ticket" style="left:' +
              ((p.x + 1) / 2) * w +
              'px;top:8px">' +
              ['간장 라멘', '차슈 라멘', '모둠 라멘'][i] +
              '<i></i></div>'
            );
          })
          .join('')
      : '';
  drawBar();
}
const info = document.createElement('em');
function drawBar() {
  const b = (label, on, f, cls = '') => {
    const n = document.createElement('button');
    n.textContent = label;
    n.className = cls + (on ? ' on' : '');
    n.onclick = f;
    return n;
  };
  const row = (key, names, cls) =>
    Object.entries(names).map(([k, v]) =>
      b(
        v,
        S[key] === k,
        () => {
          S[key] = k;
          if (key === 'place' && k !== 'pocha') {
            S.view = 'front';
            S.time = 'night';
            S.day = 'plain';
          }
          if (key === 'view' && k === 'kitchen') S.place = 'pocha';
          save();
          build();
        },
        cls,
      ),
    );
  const name = document.createElement('span');
  name.textContent = S.variant + ' ' + NAMES[S.variant];
  const br = () => document.createElement('hr');
  bar.replaceChildren(
    b('←', false, () => flip(-1)),
    name,
    b('→', false, () => flip(1)),
    info,
    br(),
    ...row('view', VIEWS),
    ...row('time', TIMES),
    br(),
    ...row('day', DAYS),
    br(),
    ...row('place', PLACES),
    ...row(
      'size',
      { tall: '폰 세로', wide: '폰 가로', full: '꽉 찬 화면' },
      'pc',
    ),
  );
}
const save = () => {
  for (const [k, v] of Object.entries(S)) q.set(k, v);
  history.replaceState(null, '', '?' + q);
};
function flip(n) {
  S.variant = 'ABC'[('ABC'.indexOf(S.variant) + n + 3) % 3];
  save();
  build();
}
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') flip(-1);
  if (e.key === 'ArrowRight') flip(1);
});
addEventListener('resize', layout);
let shown = 0;
function tick(now) {
  const t = now / 1000;
  weather(t);
  for (const o of guests) {
    const a = t + o.seed;
    o.torso.position.y = Math.sin(a * 2) * 0.004;
    o.head.rotation.set(tilt, Math.sin(a * 0.7) * 0.3, 0);
    o.armL.rotation.x = o.armR.rotation.x = 0.4;
  }
  renderer.render(scene, camera);
  if (t - shown > 0.5) {
    shown = t;
    info.textContent =
      '삼각형 ' +
      renderer.info.render.triangles.toLocaleString() +
      ' · 그리기 ' +
      renderer.info.render.calls;
  }
  requestAnimationFrame(tick);
}
window.proto = S;
build();
requestAnimationFrame(tick);
document.title = '[시제품] 준비됨';
