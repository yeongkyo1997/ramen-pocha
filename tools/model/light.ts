import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Ray,
  Vector3,
} from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { at, faceNormals, type Mesh } from './mesh';

/** 바닥(z = 0)과 수레 주변을 아는 광선 검사기. 단위는 mm다. */
export class Scene {
  readonly #bvh: MeshBVH;
  readonly #ray = new Ray();
  readonly #size: { readonly x: number; readonly y: number };

  constructor(meshes: readonly Mesh[]) {
    const count = meshes.reduce((n, m) => n + m.positions.length, 0);
    const positions = new Float32Array(count);
    const indices: number[] = [];
    let offset = 0;
    for (const mesh of meshes) {
      positions.set(mesh.positions, offset);
      for (const i of mesh.indices) indices.push(i + offset / 3);
      offset += mesh.positions.length;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box) throw new Error('빈 모델입니다.');
    this.#size = {
      x: Math.max(-box.min.x, box.max.x),
      y: Math.max(-box.min.y, box.max.y),
    };
    this.#bvh = new MeshBVH(geometry);
  }

  /** 막는 물체까지의 거리. 없으면 Infinity다. */
  hit(from: Vector3, direction: Vector3, far: number): number {
    this.#ray.set(from, direction);
    return (
      this.#bvh.raycastFirst(this.#ray, DoubleSide, 0, far)?.distance ??
      Infinity
    );
  }

  /** 바닥 위에 있는 카메라가 이 점을 이 방향에서 볼 수 있는가. */
  seenFrom(from: Vector3, direction: Vector3): boolean {
    if (direction.z < 0) {
      const t = (100 - from.z) / direction.z;
      const x = Math.abs(from.x + direction.x * t);
      const y = Math.abs(from.y + direction.y * t);
      const outside = x > this.#size.x + 500 || y > this.#size.y + 500;
      if (t < 0 || !outside) return false;
    }
    return this.hit(from, direction, Infinity) === Infinity;
  }
}

/** 고르게 퍼진 방향들. 난수를 쓰지 않아 다시 변환해도 결과가 같다. */
const sphere = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const z = 1 - (2 * i + 1) / count;
    const r = Math.sqrt(1 - z * z);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    return new Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
  });

const SEE = sphere(200);
const SHADE = sphere(160);

/**
 * 삼각형 안에 고르게 놓인 점들의 무게중심 좌표. 글씨나 테두리가 큰 면의 일부만
 * 덮은 것을 다 가렸다고 보지 않도록, 면이 클수록 촘촘하게 놓는다.
 */
function samples(longest: number): [number, number, number][] {
  const n = Math.min(12, Math.max(3, Math.ceil(longest / 30)));
  const points: [number, number, number][] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n - i; j++) {
      const u = (i + 1 / 3) / n;
      const v = (j + 1 / 3) / n;
      points.push([u, v, 1 - u - v]);
    }
  return points;
}

/** 밖에서 절대 보이지 않는 삼각형을 뺀다. */
export function cullHidden(mesh: Mesh, scene: Scene): Mesh {
  const normals = faceNormals(mesh);
  const kept: number[] = [];
  const from = new Vector3();
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const face = Array.from(mesh.indices.subarray(t, t + 3));
    const [a, b, c] = face.map((i) => new Vector3(...at(mesh.positions, i)));
    if (!a || !b || !c) continue;
    const normal = new Vector3(...at(normals, t / 3));
    const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
    const seen = samples(longest).some(([u, v, w]) => {
      from
        .set(0, 0, 0)
        .addScaledVector(a, u)
        .addScaledVector(b, v)
        .addScaledVector(c, w)
        .addScaledVector(normal, 0.5);
      return SEE.some((d) => d.dot(normal) > 0.02 && scene.seenFrom(from, d));
    });
    if (seen) kept.push(...face);
  }
  return { positions: mesh.positions, indices: new Uint32Array(kept) };
}

/** 주변이 트인 정도. 0이면 완전히 막혔고 1이면 완전히 열렸다. */
export function openness(
  scene: Scene,
  point: readonly [number, number, number],
  normal: readonly [number, number, number],
  reach: number,
): number {
  const n = new Vector3(...normal);
  const from = new Vector3(...point).addScaledVector(n, 1.5);
  let open = 0;
  let total = 0;
  for (const d of SHADE) {
    const weight = d.dot(n);
    if (weight <= 0.05) continue;
    total += weight;
    const ground = d.z < 0 ? Math.max(0, from.z) / -d.z : Infinity;
    const distance = Math.min(scene.hit(from, d, reach), ground, reach);
    open += weight * (distance / reach);
  }
  return total ? open / total : 1;
}
