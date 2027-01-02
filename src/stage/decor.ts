import * as THREE from 'three';
import { type DecorTier, decorTier, earnedDecor } from '../sim/debt';
import type { GameState } from '../sim/game';
import { paintPaper, separatePaper } from './pocha';

type Lit = Exclude<DecorTier, 0>;

type Item = {
  readonly tier: Lit;
  readonly nodes: readonly THREE.Object3D[];
  readonly staggers: number;
};

const DELAY_MS = 250;
const STAGGER_MS = 130;
const POP_MS = 380;
const BULBS = 13;

const pop = (t: number) =>
  t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

function createBoard(
  text: string,
  background: string,
  color: string,
  width: number,
  height: number,
) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * 192);
  canvas.height = Math.round(height * 192);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('간판을 그릴 2D 캔버스를 만들지 못했습니다.');
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = color;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const vertical = height > width;
  const [across, along] = vertical
    ? [canvas.width, canvas.height]
    : [canvas.height, canvas.width];
  const size = Math.min(across * 0.72, (along / text.length) * 0.8);
  context.font = `900 ${size}px "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
  if (vertical)
    [...text].forEach((letter, i) => {
      context.fillText(
        letter,
        canvas.width / 2,
        (canvas.height * (i + 0.5)) / text.length,
      );
    });
  else context.fillText(text, canvas.width / 2, canvas.height / 2);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }),
  );
}

const solid = (
  geometry: THREE.BufferGeometry,
  color: number,
  x: number,
  y: number,
  z: number,
) => {
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness: 0.85 }),
  );
  mesh.position.set(x, y, z);
  return mesh;
};

function group(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  node.add(...parts);
  return node;
}

export function createDecor(pocha: THREE.Object3D) {
  const small: {
    readonly tier: Lit;
    readonly papers: readonly THREE.MeshBasicMaterial[];
  }[] = [];
  const lantern = (
    tier: Lit,
    name: string,
    size: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const model = pocha.getObjectByName(name);
    if (!model) throw new Error(`모델에 ${name} 노드가 없습니다.`);
    const copy = model.clone();
    copy.position.set(x, y, z);
    copy.scale.multiplyScalar(size);
    small.push({ tier, papers: separatePaper(copy) });
    return copy;
  };

  const sign = createBoard('라멘 포차', '#ffe9b8', '#b3261e', 1.32, 0.23);
  sign.position.z = 0.036;
  const post = new THREE.BoxGeometry(0.04, 0.3, 0.04);
  const roof = group(
    0,
    2.2,
    0.46,
    solid(new THREE.BoxGeometry(1.4, 0.3, 0.06), 0x4a2a18, 0, 0, 0),
    solid(post, 0x4a2a18, -0.5, -0.05, -0.06),
    solid(post, 0x4a2a18, 0.5, -0.05, -0.06),
    sign,
  );

  const banner = createBoard('어서오세요', '#c8301e', '#fff3df', 0.25, 1.1);
  banner.position.set(-0.14, 1.22, 0);
  const flag = group(
    -1.17,
    0,
    0.8,
    solid(
      new THREE.CylinderGeometry(0.014, 0.018, 1.86, 7),
      0xe8dcc8,
      0,
      0.93,
      0,
    ),
    solid(new THREE.BoxGeometry(0.28, 0.018, 0.018), 0xe8dcc8, -0.13, 1.79, 0),
    solid(new THREE.CylinderGeometry(0.12, 0.14, 0.09), 0x4a4a50, 0, 0.045, 0),
    banner,
  );

  const sphere = new THREE.IcosahedronGeometry(0.028, 1);
  const glass = new THREE.MeshBasicMaterial();
  const bulb = (x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(sphere, glass);
    mesh.position.set(x, y, z);
    return mesh;
  };

  const lightingOrder: readonly Item[] = [
    { tier: 1, nodes: [roof], staggers: 1 },
    {
      tier: 1,
      nodes: [lantern(1, 'lantern_fl', 0.5, -0.86, 2.2, 0.46)],
      staggers: 1,
    },
    {
      tier: 1,
      nodes: [lantern(1, 'lantern_fr', 0.5, 0.86, 2.2, 0.46)],
      staggers: 1,
    },
    ...Array.from(
      { length: BULBS },
      (_, i): Item => ({
        tier: 2,
        nodes: [
          bulb(-0.7 + i * 0.1167, 2.38, 0.48),
          bulb(-0.96 + i * 0.16, 1.78 - 0.03 * (i % 2), 0.88),
        ],
        staggers: 0.35,
      }),
    ),
    { tier: 2, nodes: [flag], staggers: 1 },
    {
      tier: 2,
      nodes: [lantern(2, 'lantern_fl', 0.6, -0.99, 1.06, 0.57)],
      staggers: 1,
    },
    {
      tier: 2,
      nodes: [lantern(2, 'lantern_fr', 0.6, 0.99, 1.06, 0.57)],
      staggers: 1,
    },
  ];
  const sizes = new Map(
    lightingOrder.flatMap(({ nodes }) =>
      nodes.map((node) => [node, node.scale.clone()] as const),
    ),
  );

  // 불빛은 숨기지 않고 세기만 바꾼다. 빛의 수가 바뀌면 재질을 다시 컴파일한다.
  const lamps = (
    [
      { tier: 1, power: 1.4, y: 2.3, z: 1.1 },
      { tier: 2, power: 1.8, y: 1.6, z: 1.2 },
    ] as const
  ).map(({ tier, power, y, z }) => {
    const light = new THREE.PointLight(0xffd08a, 0, 4);
    light.position.set(0, y, z);
    return { tier, power, light };
  });

  const root = new THREE.Group();
  root.add(
    ...lightingOrder.flatMap(({ nodes }) => nodes),
    ...lamps.map(({ light }) => light),
  );

  let tier: DecorTier = 0;
  let earned: DecorTier = 0;
  let held: DecorTier = 0;
  let cued = false;
  let ended = false;
  let glow = 0;
  let reveal: { readonly from: DecorTier; ms: number } | null = null;

  const isNew = (item: Item, from: DecorTier) =>
    item.tier > from && item.tier <= tier;

  function light(level: number, lit: number) {
    glow = level * lit;
    glass.color.set(0xffe2a0).multiplyScalar(0.25 + 0.55 * lit + 0.2 * glow);
    for (const board of [sign, banner])
      board.material.color.setScalar(0.35 + 0.4 * lit + 0.2 * glow);
  }

  return {
    root,
    show(state: GameState | undefined, level: number) {
      const closing = state?.phase === 'closing' ? state : undefined;
      const ending = state?.phase === 'ending' ? state : undefined;
      // 12일째에 따라잡은 몫은 정산이 아니라 엔딩 장면에서 켠다.
      if (ending) {
        earned = decorTier(ending.repaid);
        held = earnedDecor(ending);
      } else {
        earned = state ? earnedDecor(state) : 0;
        held = closing ? decorTier(closing.morning.repaid) : earned;
      }
      cued = closing
        ? cued || closing.page !== 'money'
        : Boolean(ending) && ended && cued;
      ended = Boolean(ending);
      if (!reveal || !cued) {
        tier = cued ? earned : held;
        reveal = null;
      }
      light(level, 1);
      for (const { papers } of small)
        for (const material of papers)
          material.color.setScalar(0.55 + 0.75 * level);
    },
    /** 장면을 처음부터 다시 보여줄 때 따라잡은 장식을 도로 숨긴다. */
    rewind() {
      cued = false;
      reveal = null;
      tier = held;
    },
    get lanterns() {
      return small.filter((lantern) => lantern.tier <= tier).length;
    },
    /** lit는 켜진 초롱의 몫이고, 전구와 간판도 따라서 어두워진다. */
    lightLanterns(levels: readonly number[], level: number, lit: number) {
      const on = small.filter((lantern) => lantern.tier <= tier);
      for (const [i, { papers }] of on.entries())
        paintPaper(papers, levels[i] ?? 0);
      light(level, lit);
    },
    cue() {
      if (cued) return;
      cued = true;
      if (earned > tier) reveal = { from: tier, ms: 0 };
      tier = earned;
    },
    get revealing() {
      return reveal !== null;
    },
    advance(ms: number) {
      if (!reveal) return;
      reveal.ms += ms;
      const { from } = reveal;
      const steps = lightingOrder
        .filter((item) => isNew(item, from))
        .reduce((total, { staggers }) => total + staggers, 0);
      if (reveal.ms >= DELAY_MS + steps * STAGGER_MS + POP_MS) reveal = null;
    },
    applyAfterView(front: boolean) {
      let order = 0;
      const lit: Record<Lit, number> = { 1: 0, 2: 0 };
      for (const item of lightingOrder) {
        let progress = item.tier <= tier ? 1 : 0;
        if (reveal && isNew(item, reveal.from)) {
          order += item.staggers;
          const since = reveal.ms - DELAY_MS - order * STAGGER_MS;
          progress = THREE.MathUtils.clamp(since / POP_MS, 0, 1);
        }
        lit[item.tier] = progress;
        for (const node of item.nodes) {
          node.visible = front && progress > 0;
          const size = sizes.get(node);
          if (size) node.scale.copy(size).multiplyScalar(pop(progress));
        }
      }
      for (const { tier: need, power, light } of lamps)
        light.intensity = front ? power * glow * lit[need] : 0;
    },
  };
}
