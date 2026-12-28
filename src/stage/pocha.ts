import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import modelUrl from './pocha.glb?url';

const LANTERNS = ['lantern_fl', 'lantern_fr', 'lantern_rl', 'lantern_rr'];

export type Pocha = {
  readonly root: THREE.Object3D;
  /** 초롱 불빛. 0이면 꺼지고 1이면 밤 영업 밝기다. */
  setGlow(level: number): void;
};

/** 모델은 `bun run model`이 만든다. 단위는 m, 정면은 +Z다. */
export async function loadPocha(): Promise<Pocha> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: root } = await loader.loadAsync(modelUrl);

  const paper = new Set<THREE.MeshBasicMaterial>();
  root.traverse((object) => {
    if (
      object instanceof THREE.Mesh &&
      object.material instanceof THREE.MeshBasicMaterial
    )
      paper.add(object.material);
  });

  const lamps = LANTERNS.map((name) => {
    const lantern = root.getObjectByName(name);
    if (!lantern) throw new Error(`모델에 ${name} 노드가 없습니다.`);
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
  };
}
