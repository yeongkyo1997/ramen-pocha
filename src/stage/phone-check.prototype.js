// 시제품: 버릴 코드다. 물음은 "지금의 포차 화면은 실제 휴대폰에서 얼마나 부드럽게 돌아가는가?" (이슈 #17)
// 구도와 손님은 prototype/camera 브랜치의 A안에서 가져왔다.
import * as THREE from 'three';
import { loadPocha } from './pocha';

const $ = (s) => document.querySelector(s);
const canvas = $('canvas');
const panel = $('#panel');
const KEY = 'ramen-pocha:phone-check';
const env = /KAKAOTALK/i.test(navigator.userAgent) ? '카카오톡' : '브라우저';

// ---- 기록. 창이 종료돼도 남도록 바뀔 때마다 저장한다.
let storage = '됨';
let record = null;
try {
  record = JSON.parse(localStorage.getItem(KEY));
} catch (error) {
  storage = `읽기 실패: ${error.name}`;
}
const fresh = () => ({
  step: 0,
  visits: [],
  lines: [],
  buckets: [],
  drawn: '',
});
record ??= fresh();
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch (error) {
    storage = `쓰기 실패: ${error.name}`;
  }
};
const clock = () => new Date().toLocaleTimeString('ko-KR', { hour12: false });
const note = (line) => {
  record.lines.push(`${clock()} ${line}`);
  save();
};
record.visits.push(Date.now());
note(
  `열림 ${record.visits.length}번째 (${performance.getEntriesByType('navigation')[0]?.type}, 단계 ${record.step})`,
);

// ---- 장면: 밤 영업 구도
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
renderer.info.autoReset = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12141f);
const pocha = await loadPocha().catch((error) => {
  $('#title').textContent =
    '포차 모델을 불러오지 못했습니다. 새로고침해 주세요.';
  throw error;
});
pocha.setGlow(1);
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(20, 48),
  new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 1 }),
);
ground.rotation.x = -Math.PI / 2;
const front = new THREE.PointLight(0xffc27a, 1.2, 4);
front.position.set(0, 1.45, 0.3);
scene.add(
  new THREE.HemisphereLight(0xffe9d2, 0x5a5468, 1.3),
  ground,
  front,
  pocha.root,
);

const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.12);
const cutMaterials = new Map();
pocha.root.getObjectByName('cart').traverse((o) => {
  if (!o.isMesh) return;
  if (!cutMaterials.has(o.material)) {
    const m = o.material.clone();
    m.clippingPlanes = [cut];
    m.side = THREE.DoubleSide;
    cutMaterials.set(o.material, m);
  }
  o.material = cutMaterials.get(o.material);
});
for (const k of ['fl', 'fr', 'rl', 'rr'])
  pocha.root.getObjectByName(`lantern_${k}`).visible = false;

const guests = [
  [0.54, 0x3d6b8f],
  [0, 0x8a5a9c],
  [-0.54, 0x4f8a5b],
].map(([x, color]) => {
  const part = (geometry, tint, y, z) => {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: tint,
        roughness: 1,
        flatShading: true,
      }),
    );
    mesh.position.set(x, y, z);
    return mesh;
  };
  const guest = new THREE.Group();
  guest.add(
    part(new THREE.CapsuleGeometry(0.13, 0.32, 4, 10), color, 0.75, 0.8),
    part(new THREE.IcosahedronGeometry(0.115, 1), 0xe8b98f, 1.14, 0.78),
    part(new THREE.IcosahedronGeometry(0.12, 1), 0x2a1c16, 1.18, 0.81),
  );
  scene.add(guest);
  return guest;
});

const things = {
  bowls: ['그릇', [0.2, 0.92, 0.08], [0.72, 1.1, 0.34]],
  basket_left: ['면 1', [0.21, 0.76, -0.28], [0.44, 0.9, -0.13]],
  basket_right: ['면 2', [0.52, 0.76, -0.28], [0.75, 0.9, -0.13]],
  pot_right: ['간장 육수', [-0.38, 0.93, 0.08], [-0.04, 1.07, 0.38]],
  pot_left: ['돼지뼈 육수', [-0.73, 0.93, 0.08], [-0.39, 1.07, 0.38]],
  tub_scallion: ['파', [-0.02, 0.77, -0.33], [0.17, 0.87, -0.12]],
  tub_chashu: ['차슈', [-0.19, 0.77, -0.33], [-0.05, 0.88, -0.12]],
  tub_eggs: ['달걀', [-0.35, 0.77, -0.33], [-0.21, 0.88, -0.12]],
  guest1: ['손님 1', [0.4, 0.8, 0.68], [0.68, 1.3, 0.92]],
  guest2: ['손님 2', [-0.14, 0.8, 0.68], [0.14, 1.3, 0.92]],
  guest3: ['손님 3', [-0.68, 0.8, 0.68], [-0.4, 1.3, 0.92]],
};
const corners = ([, lo, hi]) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map(
    (i) =>
      new THREE.Vector3(
        i & 1 ? hi[0] : lo[0],
        i & 2 ? hi[1] : lo[1],
        i & 4 ? hi[2] : lo[2],
      ),
  );
// 도마 자리에는 만드는 중인 그릇이 놓이므로 화면에 함께 담는다.
const framed = [
  ...Object.values(things),
  ['', [-0.45, 0.755, -0.62], [0.5, 0.8, -0.42]],
].flatMap(corners);

const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
let target = null; // 부하를 늘릴 때 덧그리는 곳
function layout() {
  const w = innerWidth;
  const h = innerHeight;
  const tall = h > w;
  renderer.setSize(w, h, false);
  target?.dispose();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  target = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4 });
  camera.fov = tall ? 40 : 50;
  camera.aspect = w / h;
  const angle = THREE.MathUtils.degToRad(tall ? 50 : 33);
  const dir = new THREE.Vector3(0, Math.sin(angle), -Math.cos(angle));
  const look = new THREE.Box3()
    .setFromPoints(framed)
    .getCenter(new THREE.Vector3());
  const top = 1 - (2 * (tall ? 104 : 60)) / h;
  const bottom = -1 + 28 / h;
  const side = 1 - 20 / w;
  let d = 3;
  for (let i = 0; i < 60; i++) {
    camera.position.copy(look).addScaledVector(dir, d);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const ndc = framed.map((p) => p.clone().project(camera));
    const xs = ndc.map((p) => p.x);
    const ys = ndc.map((p) => p.y);
    const [x0, x1, y0, y1] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
    const scale = Math.max((x1 - x0) / (2 * side), (y1 - y0) / (top - bottom));
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    look
      .addScaledVector(up, ((y0 + y1) / 2 - (top + bottom) / 2) * half * 0.7)
      .addScaledVector(right, ((x0 + x1) / 2) * half * camera.aspect * 0.7);
    d *= 1 + (scale - 1) * 0.7;
  }
  $('#names').replaceChildren(
    ...rects().map((r) => {
      const n = document.createElement('div');
      n.className = 'name';
      n.textContent = r.label;
      n.style.left = `${r.cx}px`;
      n.style.top = `${r.cy + r.h / 2}px`;
      return n;
    }),
  );
}
function rects() {
  return Object.entries(things).map(([key, thing]) => {
    const v = corners(thing).map((c) => c.project(camera));
    const xs = v.map((c) => ((c.x + 1) / 2) * innerWidth);
    const ys = v.map((c) => ((1 - c.y) / 2) * innerHeight);
    const [x0, x1, y0, y1] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
    return {
      key,
      label: thing[0],
      cx: (x0 + x1) / 2,
      cy: (y0 + y1) / 2,
      w: x1 - x0,
      h: y1 - y0,
    };
  });
}

// ---- 프레임. 화면이 가려진 동안의 간격은 세지 않는다.
let load = 1;
let last = 0;
let sample = null;
let bucket = { t: 0, n: 0 };
function tick(now) {
  requestAnimationFrame(tick);
  const dt = last ? now - last : 0;
  last = now;
  if (dt) {
    sample?.push(dt);
    bucket.t += dt;
    bucket.n++;
    if (bucket.t >= 30000) {
      record.buckets.push(Math.round((bucket.n * 1000) / bucket.t));
      save();
      bucket = { t: 0, n: 0 };
    }
  }
  for (const [i, g] of guests.entries())
    g.position.y = Math.sin(now / 300 + i) * 0.015;
  renderer.info.reset();
  for (let i = 1; i < load; i++) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  if (load === 1)
    record.drawn = `삼각형 ${renderer.info.render.triangles}, 그리기 ${renderer.info.render.calls}번`;
}
async function measure(times, seconds) {
  load = times;
  await wait(1);
  sample = [];
  await wait(seconds);
  const d = sample.sort((a, b) => a - b);
  sample = null;
  load = 1;
  if (!d.length) return '측정 실패(화면이 가려짐)';
  const mean = d.reduce((a, b) => a + b, 0) / d.length;
  const slow = d.filter((x) => x > 34).length;
  return `평균 ${(1000 / mean).toFixed(1)}fps, 느린 1% ${d[Math.floor(d.length * 0.99)].toFixed(1)}ms, 34ms 넘은 프레임 ${slow}/${d.length}`;
}
const wait = (s) => new Promise((done) => setTimeout(done, s * 1000));

// ---- 다른 앱에 다녀오기, 컨텍스트 손실
let leftAt = 0;
let onReturn = null;
document.addEventListener('visibilitychange', () => {
  last = 0;
  if (document.hidden) {
    leftAt = Date.now();
    note('화면을 떠남');
    return;
  }
  const away = leftAt ? Math.round((Date.now() - leftAt) / 1000) : 0;
  note(
    `돌아옴: ${away}초 만, 소리 상태 ${audio?.state ?? '없음'}, WebGL ${renderer.getContext().isContextLost() ? '잃음' : '정상'}`,
  );
  onReturn?.(away);
});
canvas.addEventListener('webglcontextlost', () => note('WebGL 컨텍스트 잃음'));
canvas.addEventListener('webglcontextrestored', () =>
  note('WebGL 컨텍스트 복구'),
);
addEventListener('pageshow', (e) => {
  if (e.persisted) note('뒤로가기 캐시에서 복구');
});
let zoomed = false;
visualViewport?.addEventListener('resize', () => {
  if (visualViewport.scale > 1.01 && !zoomed) {
    zoomed = true;
    note('화면이 확대됨');
  }
});

// ---- 소리
let audio = null;
async function beep(session) {
  if (session && navigator.audioSession) navigator.audioSession.type = session;
  audio ??= new AudioContext();
  const before = audio.state;
  await Promise.race([audio.resume().catch(() => {}), wait(1)]);
  const start = audio.currentTime + 0.05;
  for (const [i, hz] of [523, 659, 784, 1047, 784, 1047].entries()) {
    const osc = new OscillatorNode(audio, { frequency: hz, type: 'triangle' });
    const gain = new GainNode(audio, { gain: 0 });
    gain.gain.setValueAtTime(0.5, start + i * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, start + i * 0.25 + 0.24);
    osc.connect(gain).connect(audio.destination);
    osc.start(start + i * 0.25);
    osc.stop(start + i * 0.25 + 0.25);
  }
  return `audioSession ${navigator.audioSession?.type ?? '없음'}, 상태 ${before}→${audio.state}`;
}

// ---- 단계
function show(title, text, buttons = {}) {
  $('#where').textContent =
    `${env} · ${Math.min(record.step + 1, steps.length)}/${steps.length}`;
  $('#title').textContent = title;
  $('#text').textContent = text;
  $('#buttons').replaceChildren(
    ...Object.entries(buttons).map(([label, act], i) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.className = i ? 'weak' : '';
      b.onclick = act;
      return b;
    }),
  );
}
const choose = (title, text, labels) =>
  new Promise((done) => {
    show(
      title,
      text,
      Object.fromEntries(labels.map((l) => [l, () => done(l)])),
    );
  });

async function askSound(name, text, session) {
  await choose(name, text, ['소리 내기']);
  let how = await beep(session);
  for (;;) {
    const heard = await choose(
      '소리가 들렸나요?',
      '1.5초 동안 여섯 음이 납니다.',
      ['들렸다', '안 들렸다', '다시 듣기'],
    );
    if (heard !== '다시 듣기') {
      note(`소리 [${name}] ${heard} (${how})`);
      return;
    }
    how = await beep(session);
  }
}
async function away(name, text) {
  const back = new Promise((done) => {
    onReturn = done;
  });
  const skip = choose(name, text, ['건너뛰기']);
  const result = await Promise.race([back, skip]);
  onReturn = null;
  if (result === '건너뛰기') {
    note(`[${name}] 건너뜀`);
    return;
  }
  const look = await choose(
    `${result}초 만에 돌아왔습니다. 포차 화면은 어떤가요?`,
    '손님이 움직이고 있으면 정상입니다.',
    ['그대로다', '멈췄거나 깨졌다'],
  );
  note(`[${name}] ${look}`);
  await askSound(
    `${name} 뒤 소리`,
    '돌아온 뒤에도 소리가 나는지 봅니다.',
    null,
  );
}

const ORDER = [
  'bowls',
  'basket_left',
  'pot_right',
  'tub_scallion',
  'tub_eggs',
  'guest1',
  'basket_right',
  'pot_left',
  'tub_chashu',
  'guest2',
  'tub_eggs',
  'tub_chashu',
  'tub_scallion',
  'guest3',
];
let onTap = null;
canvas.addEventListener('pointerdown', (e) => onTap?.(e.clientX, e.clientY));
function taps(name) {
  return new Promise((done) => {
    let at = 0;
    const misses = [];
    let begun = 0;
    const ask = () =>
      show(
        `${at + 1}/${ORDER.length} ${things[ORDER[at]][0]} 누르기`,
        `빗나감 ${misses.length}`,
      );
    onTap = (x, y) => {
      begun ||= performance.now();
      // 작은 물건은 44px까지 넓혀 받는다.
      const hit = rects()
        .filter(
          (r) =>
            Math.abs(x - r.cx) <= Math.max(r.w, 44) / 2 &&
            Math.abs(y - r.cy) <= Math.max(r.h, 44) / 2,
        )
        .sort(
          (a, b) =>
            Math.hypot(x - a.cx, y - a.cy) - Math.hypot(x - b.cx, y - b.cy),
        )[0];
      const ok = hit?.key === ORDER[at];
      const spark = document.createElement('div');
      spark.className = `spark ${ok ? '' : 'no'}`;
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      document.body.append(spark);
      setTimeout(() => spark.remove(), 300);
      if (ok) at++;
      else misses.push(`${things[ORDER[at]][0]}→${hit?.label ?? '빈 곳'}`);
      if (at < ORDER.length) return ask();
      onTap = null;
      const smallest = rects().sort(
        (a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h),
      )[0];
      note(
        `누르기 [${name}] ${innerWidth}×${innerHeight}, ${((performance.now() - begun) / 1000).toFixed(1)}초, 빗나감 ${misses.length}${misses.length ? ` (${misses.join(', ')})` : ''}, 가장 작은 것 ${smallest.label} ${Math.round(smallest.w)}×${Math.round(smallest.h)}px`,
      );
      done();
    };
    ask();
  });
}

function report() {
  const inset = getComputedStyle(panel);
  return [
    `== ${env} ==`,
    navigator.userAgent,
    `화면 ${innerWidth}×${innerHeight} (기기 ${screen.width}×${screen.height}, 배율 ${devicePixelRatio}), 위 여백 ${inset.paddingTop}`,
    `저장 ${storage}, 열린 횟수 ${record.visits.length}`,
    `audioSession ${navigator.audioSession ? '있음' : '없음'}, ${record.drawn}`,
    `30초마다 fps: ${record.buckets.join(' ') || '아직 없음'}`,
    ...record.lines,
  ].join('\n');
}
function showReport(title, text, buttons) {
  const area = document.createElement('textarea');
  area.readOnly = true;
  area.value = report();
  show(title, text, {
    '결과 복사': async (e) => {
      area.value = report();
      try {
        await navigator.clipboard.writeText(area.value);
      } catch {
        area.focus();
        area.select();
        document.execCommand('copy');
      }
      e.target.textContent = '복사했습니다';
    },
    ...buttons,
  });
  $('#text').append(area);
}

const steps = [
  () =>
    choose(
      '포차를 이 휴대폰에서 재 봅니다 (약 7분)',
      '먼저 무음 모드를 켜고, 저전력 모드를 끄고, 음량을 절반 이상으로 올려 주세요. 이어폰은 빼 주세요.',
      ['시작'],
    ),
  async () => {
    const lines = [];
    for (const [times, seconds] of [
      [1, 15],
      [2, 8],
      [4, 8],
    ]) {
      show(
        `부드러움을 재는 중 (${times}배로 그리기, ${seconds}초)`,
        '화면을 그대로 두고 기다려 주세요.',
      );
      lines.push(`프레임 [${times}배] ${await measure(times, seconds)}`);
    }
    for (const line of lines) note(line);
    return choose(
      '눈으로 보기에 손님의 움직임은 어떤가요?',
      '지금은 1배로 그리고 있습니다.',
      ['부드럽다', '조금 끊긴다', '많이 끊긴다'],
    ).then((a) => note(`눈으로 본 느낌: ${a}`));
  },
  async () => {
    await choose(
      '물건을 차례로 눌러 봅니다',
      '휴대폰을 세로로 들고, 위에 나오는 이름의 물건을 누르세요. 게임할 때처럼 빠르게 하세요.',
      ['시작'],
    );
    await taps('세로');
  },
  async () => {
    const a = await choose(
      '이번에는 휴대폰을 가로로 돌려 주세요',
      '화면이 돌아가지 않으면 화면 방향 고정을 꺼 주세요.',
      ['돌렸다', '건너뛰기'],
    );
    if (a === '돌렸다') await taps('가로');
    else note('가로 누르기 건너뜀');
  },
  () =>
    askSound(
      '무음 켬, 기본 설정',
      '무음 모드가 켜져 있는지 확인하고 누르세요.',
      'auto',
    ),
  () =>
    askSound(
      '무음 켬, playback 설정',
      '무음 모드를 그대로 두고 누르세요.',
      'playback',
    ),
  () =>
    askSound('무음 끔, 기본 설정', '이제 무음 모드를 끄고 누르세요.', 'auto'),
  () =>
    away('짧게 다녀오기', '홈 화면으로 나가 다른 앱을 10초쯤 쓰고 돌아오세요.'),
  () =>
    away(
      '길게 다녀오기',
      '카메라 앱을 켜고 3분쯤 다른 앱도 쓰다가 돌아오세요. 이 창은 닫지 마세요.',
    ),
  () =>
    new Promise(() => {
      // 창을 닫았다가 다시 열면 아래 재개 코드가 다음 단계로 넘긴다.
      showReport(
        '먼저 결과를 복사해 메모에 붙여 두세요',
        '그다음 이 창을 완전히 닫고 같은 링크를 다시 여세요. 첫 화면이 나오면 저장이 지워진 것입니다.',
        {},
      );
    }),
  () =>
    new Promise(() => {
      showReport(
        '끝났습니다',
        '닫았다 열어도 저장이 남았습니다. 결과를 복사해 Claude에게 보내 주세요.',
        {
          '처음부터 다시': () => {
            localStorage.removeItem(KEY);
            location.reload();
          },
        },
      );
    }),
];

layout();
addEventListener('resize', layout);
requestAnimationFrame((now) => {
  note(`첫 화면까지 ${(now / 1000).toFixed(1)}초`);
  tick(now);
});
if (record.step === 9) {
  note('닫았다 다시 열어도 저장이 남음');
  record.step = 10;
  save();
} else if (record.step > 0) {
  note('도중에 페이지가 다시 열림');
}
while (record.step < steps.length) {
  await steps[record.step]();
  record.step++;
  save();
}
