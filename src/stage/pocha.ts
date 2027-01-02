import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import modelUrl from './pocha.glb?url';

const LANTERNS = ['lantern_fl', 'lantern_fr', 'lantern_rl', 'lantern_rr'];

export type Pocha = {
  readonly root: THREE.Object3D;
  /** 초롱 불빛. 0이면 꺼지고 1이면 밤 영업 밝기다. */
  setGlow(level: number): void;
  /** 초롱을 하나씩 켠다. 순서는 앞 왼쪽, 앞 오른쪽, 뒤 왼쪽, 뒤 오른쪽이다. */
  lightLanterns(levels: readonly number[]): void;
};

/** 초롱 하나의 종이 재질을 떼어 내 그 초롱만 밝기를 바꾸게 한다. */
export function separatePaper(lantern: THREE.Object3D) {
  const papers: THREE.MeshBasicMaterial[] = [];
  lantern.traverse((object) => {
    if (
      object instanceof THREE.Mesh &&
      object.material instanceof THREE.MeshBasicMaterial
    ) {
      object.material = object.material.clone();
      papers.push(object.material);
    }
  });
  return papers;
}

// 밤하늘 아래에서 꺼진 종이는 낮보다 어둡게 둔다.
export const paintPaper = (
  papers: readonly THREE.MeshBasicMaterial[],
  level: number,
) => {
  for (const material of papers) material.color.setScalar(0.22 + 1.08 * level);
};

/** 모델은 `bun run model`이 만든다. 단위는 m, 정면은 +Z다. */
export async function loadPocha(): Promise<Pocha> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: root } = await loader.loadAsync(modelUrl);

  const lanterns = LANTERNS.map((name) => {
    const node = root.getObjectByName(name);
    if (!node) throw new Error(`모델에 ${name} 노드가 없습니다.`);
    return { node, papers: separatePaper(node) };
  });

  const paper = new Set<THREE.MeshBasicMaterial>();
  root.traverse((object) => {
    if (
      object instanceof THREE.Mesh &&
      object.material instanceof THREE.MeshBasicMaterial
    )
      paper.add(object.material);
  });

  const lamps = lanterns.map(({ node: lantern }) => {
    const lamp = new THREE.PointLight(0xff9a4a, 0, 6);
    lamp.position.copy(lantern.position);
    lamp.position.x *= 1.25;
    lamp.position.z *= 1.4;
    root.add(lamp);
    return lamp;
  });
  const bulb = new THREE.PointLight(0xffc27a, 0, 5);
  bulb.position.set(0, 1.6, 0);
  root.add(bulb);

  return {
    root,
    setGlow(level) {
      for (const material of paper)
        material.color.setScalar(0.55 + 0.75 * level);
      for (const lamp of lamps) lamp.intensity = 2.6 * level;
      bulb.intensity = 5 * level;
    },
    lightLanterns(levels) {
      let total = 0;
      for (const [i, { papers }] of lanterns.entries()) {
        const level = levels[i] ?? 0;
        total += level;
        paintPaper(papers, level);
        const lamp = lamps[i];
        if (lamp) lamp.intensity = 2.6 * level;
      }
      bulb.intensity = (5 * total) / lanterns.length;
    },
  };
}
