import { MeshoptSimplifier } from 'meshoptimizer';
import { Quaternion, ShapeUtils, Vector2, Vector3 } from 'three';

export type Mesh = {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
};

type Vec3 = [number, number, number];

export const at = (data: Float32Array, i: number): Vec3 => [
  data[i * 3] ?? 0,
  data[i * 3 + 1] ?? 0,
  data[i * 3 + 2] ?? 0,
];

/** 면마다 따로 있던 꼭짓점을 위치가 같으면 하나로 잇는다. */
export function weld(mesh: Mesh): Mesh {
  const ids = new Map<string, number>();
  const positions: number[] = [];
  const remap = new Uint32Array(mesh.positions.length / 3);
  for (let i = 0; i < remap.length; i++) {
    const p = at(mesh.positions, i);
    const key = p.map((v) => Math.round(v * 50)).join();
    let id = ids.get(key);
    if (id === undefined) {
      id = positions.length / 3;
      ids.set(key, id);
      positions.push(...p);
    }
    remap[i] = id;
  }
  const indices: number[] = [];
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [a = 0, b = 0, c = 0] = Array.from(
      mesh.indices.subarray(t, t + 3),
      (i) => remap[i] ?? 0,
    );
    if (a !== b && b !== c && c !== a) indices.push(a, b, c);
  }
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
  };
}

export function cap(mesh: Mesh): Mesh {
  const edges = new Set<string>();
  const corners = (t: number) => [0, 1, 2].map((k) => mesh.indices[t + k] ?? 0);
  const open: [number, number][] = [];
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const face = corners(t);
    face.forEach((a, k) => {
      edges.add(`${a},${face[(k + 1) % 3]}`);
    });
  }
  for (let t = 0; t < mesh.indices.length; t += 3)
    corners(t).forEach((a, k, face) => {
      const b = face[(k + 1) % 3] ?? 0;
      if (!edges.has(`${b},${a}`)) open.push([b, a]);
    });
  const next = new Map<number, number[]>();
  for (const [from, to] of open)
    next.set(from, [...(next.get(from) ?? []), to]);

  const indices: number[] = [];
  for (const [start] of open) {
    const loop: number[] = [];
    for (let v = next.get(start)?.pop(); v !== undefined; ) {
      loop.push(v);
      if (v === start) break;
      v = next.get(v)?.pop();
    }
    if (loop.length < 3) continue;
    const points = loop.map((i) => new Vector3(...at(mesh.positions, i)));
    const normal = points.reduce((sum, p, i) => {
      const q = points[(i + 1) % points.length] ?? p;
      return sum.add(
        new Vector3(
          (p.y - q.y) * (p.z + q.z),
          (p.z - q.z) * (p.x + q.x),
          (p.x - q.x) * (p.y + q.y),
        ),
      );
    }, new Vector3());
    normal.normalize();
    const flat = new Quaternion().setFromUnitVectors(
      normal,
      new Vector3(0, 0, 1),
    );
    const outline = points.map((p) => {
      const q = p.clone().applyQuaternion(flat);
      return new Vector2(q.x, q.y);
    });
    for (const face of ShapeUtils.triangulateShape(outline, [])) {
      const [a = 0, b = 0, c = 0] = face;
      const [p, q, r] = [a, b, c].map((i) => outline[i] ?? new Vector2());
      if (!p || !q || !r) continue;
      const turn = q.clone().sub(p).cross(r.clone().sub(p));
      const ids = [a, b, c].map((i) => loop[i] ?? 0);
      indices.push(...(turn < 0 ? ids.reverse() : ids));
    }
  }
  return { positions: mesh.positions, indices: new Uint32Array(indices) };
}

export async function simplify(mesh: Mesh, error: number): Promise<Mesh> {
  await MeshoptSimplifier.ready;
  const [indices] = MeshoptSimplifier.simplify(
    mesh.indices,
    mesh.positions,
    3,
    0,
    error,
    ['ErrorAbsolute', 'Prune'],
  );
  return { positions: mesh.positions, indices };
}

/** 구운 음영이 큰 면 안에서도 변하도록 긴 모서리를 반으로 나눈다. */
export function subdivide(mesh: Mesh, longest: number): Mesh {
  const positions = Array.from(mesh.positions);
  let triangles = Array.from(mesh.indices);
  const point = (i: number): Vec3 => [
    positions[i * 3] ?? 0,
    positions[i * 3 + 1] ?? 0,
    positions[i * 3 + 2] ?? 0,
  ];
  for (;;) {
    const middles = new Map<string, number>();
    const split = (a: number, b: number): number | undefined => {
      const [p, q] = [point(a), point(b)];
      if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= longest) return;
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      let id = middles.get(key);
      if (id === undefined) {
        id = positions.length / 3;
        middles.set(key, id);
        positions.push((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
      }
      return id;
    };
    const next: number[] = [];
    for (let t = 0; t < triangles.length; t += 3) {
      const corners = triangles.slice(t, t + 3);
      const outline: number[] = [];
      const cut: number[] = [];
      for (let k = 0; k < 3; k++) {
        const a = corners[k] ?? 0;
        const middle = split(a, corners[(k + 1) % 3] ?? 0);
        outline.push(a);
        if (middle !== undefined) {
          cut.push(outline.length);
          outline.push(middle);
        }
      }
      // 잘린 점에서 부채꼴로 나누면 한 변 위의 점끼리 이어지지 않는다.
      const from = cut[0] ?? 0;
      if (cut.length === 3) {
        const [a = 0, ab = 0, b = 0, bc = 0, c = 0, ca = 0] = outline;
        next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        continue;
      }
      const n = outline.length;
      for (let k = 1; k + 1 < n; k++)
        next.push(
          outline[from] ?? 0,
          outline[(from + k) % n] ?? 0,
          outline[(from + k + 1) % n] ?? 0,
        );
    }
    triangles = next;
    if (middles.size === 0) break;
  }
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(triangles),
  };
}

export function faceNormals(mesh: Mesh): Float32Array {
  const normals = new Float32Array(mesh.indices.length);
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) =>
      at(mesh.positions, mesh.indices[t + k] ?? 0),
    ) as [Vec3, Vec3, Vec3];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const n: Vec3 = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const size = Math.hypot(...n) || 1;
    normals.set([n[0] / size, n[1] / size, n[2] / size], t);
  }
  return normals;
}

/** 이웃 면과의 각이 `crease`보다 작을 때만 부드럽게 이은, 삼각형 모서리마다의 법선. */
export function cornerNormals(mesh: Mesh, crease: number): Float32Array {
  const faces = faceNormals(mesh);
  const limit = Math.cos((crease * Math.PI) / 180);
  const around = new Map<number, number[]>();
  mesh.indices.forEach((v, i) => {
    const list = around.get(v);
    if (list) list.push(Math.floor(i / 3));
    else around.set(v, [Math.floor(i / 3)]);
  });
  const result = new Float32Array(mesh.indices.length * 3);
  mesh.indices.forEach((v, i) => {
    const own = at(faces, Math.floor(i / 3));
    const sum: Vec3 = [0, 0, 0];
    for (const f of around.get(v) ?? []) {
      const n = at(faces, f);
      if (n[0] * own[0] + n[1] * own[1] + n[2] * own[2] < limit) continue;
      for (let k = 0; k < 3; k++) sum[k] = (sum[k] ?? 0) + (n[k] ?? 0);
    }
    const size = Math.hypot(...sum) || 1;
    result.set([sum[0] / size, sum[1] / size, sum[2] / size], i * 3);
  });
  return result;
}
