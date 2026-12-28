/**
 * 3D Builds에서 내보낸 CAD 메시를 게임용 GLB로 바꾼다.
 *
 *   bun run model
 *
 * 1. 몸체를 게임 노드로 나눈다(recipe.ts).
 * 2. 꼭짓점을 잇고 삼각형을 줄인다(mesh.ts).
 * 3. 밖에서 보이지 않는 면을 지우고 주변 음영을 꼭짓점 색에 굽는다(light.ts).
 * 4. 노드마다 재질별로 합쳐 압축한 GLB를 쓴다.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import {
  EXTMeshoptCompression,
  KHRMaterialsUnlit,
  KHRMeshQuantization,
} from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { Color } from 'three';
import { cullHidden, openness, Scene } from './light';
import {
  at,
  cornerNormals,
  type Mesh,
  simplify,
  subdivide,
  weld,
} from './mesh';
import { glowAt, isGlowing, nodeOf, STATIC_NODE, tolerance } from './recipe';
import { type Body, readBodies } from './source';

const CREASE = 38;
const LONGEST_EDGE = 320;
const SHADE_REACH = 450;
const DARKEST = 0.3;

type Piece = { readonly body: Body; readonly node: string; mesh: Mesh };

const [input, output] = Bun.argv.slice(2);
if (!input || !output)
  throw new Error('사용법: convert.ts <built.json[.gz]> <결과.glb>');

const triangles = (pieces: readonly { mesh: Mesh }[]) =>
  pieces.reduce((n, p) => n + p.mesh.indices.length / 3, 0);

function splitByNode(body: Body, mesh: Mesh): Piece[] {
  const groups = new Map<string, number[]>();
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const face = Array.from(mesh.indices.subarray(t, t + 3));
    const x = face.reduce((s, i) => s + at(mesh.positions, i)[0], 0) / 3;
    const node = nodeOf(body, x);
    const group = groups.get(node);
    if (group) group.push(...face);
    else groups.set(node, [...face]);
  }
  return Array.from(groups, ([node, indices]) => ({
    body,
    node,
    mesh: { positions: mesh.positions, indices: new Uint32Array(indices) },
  }));
}

/**
 * 색마다 나뉜 초롱 종이를 한 몸체로 합친다. 따로 줄이면 이음새가 벌어진다.
 * 색은 어차피 높이로 다시 정하고, 조각끼리 맞닿은 속면은 서로 지운다.
 */
function joinShades(bodies: readonly Body[]): Body[] {
  const shades = Map.groupBy(bodies.filter(isGlowing), (b) => nodeOf(b, 0));
  const joined = Array.from(shades.values(), (group): Body => {
    const [first] = group;
    if (!first) throw new Error('빈 초롱입니다.');
    const positions: number[] = [];
    const indices: number[] = [];
    for (const body of group) {
      const offset = positions.length / 3;
      for (const v of body.positions) positions.push(v);
      for (const i of body.indices) indices.push(i + offset);
    }
    const mesh = weld({
      positions: new Float32Array(positions),
      indices: new Uint32Array(indices),
    });
    const faces = new Map<string, number[]>();
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const face = Array.from(mesh.indices.subarray(t, t + 3));
      const key = face.toSorted((a, b) => a - b).join();
      if (!faces.delete(key)) faces.set(key, face);
    }
    return {
      ...first,
      positions: mesh.positions,
      indices: new Uint32Array([...faces.values()].flat()),
    };
  });
  return [...bodies.filter((b) => !isGlowing(b)), ...joined];
}

const bodies = await readBodies(input);
const pieces: Piece[] = [];
for (const body of joinShades(bodies))
  pieces.push(
    ...splitByNode(body, await simplify(weld(body), tolerance(body))),
  );
const simplified = triangles(pieces);

const byNode = Map.groupBy(pieces, (p) => p.node);
for (const group of byNode.values()) {
  // 움직이는 노드는 자기 자신에게 가린 면만 지워야 들어 올렸을 때 구멍이 없다.
  const scene = new Scene(group.map((p) => p.mesh));
  for (const piece of group) piece.mesh = cullHidden(piece.mesh, scene);
}
const visible = triangles(pieces);
for (const piece of pieces) piece.mesh = subdivide(piece.mesh, LONGEST_EDGE);

const everything = new Scene(pieces.map((p) => p.mesh));
const doc = new Document();
const buffer = doc.createBuffer();
const lit = doc
  .createMaterial('lit')
  .setRoughnessFactor(0.85)
  .setMetallicFactor(0);
const glow = doc
  .createMaterial('glow')
  .setExtension(
    'KHR_materials_unlit',
    doc.createExtension(KHRMaterialsUnlit).createUnlit(),
  );
const root = doc.createScene('pocha');

function pivotOf(node: string, group: readonly Piece[]) {
  if (node === STATIC_NODE) return [0, 0, 0] as const;
  const placed = group[0]?.body.origin;
  if (placed?.some((v) => v !== 0)) return placed;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { mesh } of group)
    for (const i of mesh.indices)
      at(mesh.positions, i).forEach((v, k) => {
        min[k] = Math.min(min[k] ?? v, v);
        max[k] = Math.max(max[k] ?? v, v);
      });
  const [x0 = 0, y0 = 0, z0 = 0] = min;
  const [x1 = 0, y1 = 0] = max;
  return [(x0 + x1) / 2, (y0 + y1) / 2, z0] as const;
}

for (const [name, group] of [...byNode].sort(([a], [b]) =>
  a.localeCompare(b),
)) {
  const pivot = pivotOf(name, group);
  const mesh = doc.createMesh(name);
  for (const material of [lit, glow]) {
    const vertices = new Map<string, number>();
    const data = {
      position: [] as number[],
      normal: [] as number[],
      color: [] as number[],
    };
    const indices: number[] = [];
    for (const piece of group) {
      if (isGlowing(piece.body) !== (material === glow)) continue;
      const flat = new Color(piece.body.color);
      const normals = cornerNormals(piece.mesh, CREASE);
      piece.mesh.indices.forEach((v, corner) => {
        const p = at(piece.mesh.positions, v);
        const n = at(normals, corner);
        const key = [
          piece.body.name,
          v,
          ...n.map((c) => Math.round(c * 60)),
        ].join();
        let id = vertices.get(key);
        if (id === undefined) {
          id = vertices.size;
          vertices.set(key, id);
          const shade =
            material === glow
              ? 1
              : DARKEST +
                (1 - DARKEST) * openness(everything, p, n, SHADE_REACH);
          // CAD는 mm에 Z가 위쪽이고, glTF는 m에 Y가 위쪽이다.
          data.position.push(
            (p[0] - pivot[0]) / 1000,
            (p[2] - pivot[2]) / 1000,
            -(p[1] - pivot[1]) / 1000,
          );
          data.normal.push(n[0], n[2], -n[1]);
          const base = material === glow ? glowAt(p[2] - pivot[2]) : flat;
          data.color.push(base.r * shade, base.g * shade, base.b * shade);
        }
        indices.push(id);
      });
    }
    if (!indices.length) continue;
    const accessor = (values: number[]) =>
      doc
        .createAccessor()
        .setType('VEC3')
        .setArray(new Float32Array(values))
        .setBuffer(buffer);
    mesh.addPrimitive(
      doc
        .createPrimitive()
        .setMaterial(material)
        .setAttribute('POSITION', accessor(data.position))
        .setAttribute('NORMAL', accessor(data.normal))
        .setAttribute('COLOR_0', accessor(data.color))
        .setIndices(
          doc
            .createAccessor()
            .setType('SCALAR')
            .setArray(new Uint32Array(indices))
            .setBuffer(buffer),
        ),
    );
  }
  root.addChild(
    doc
      .createNode(name)
      .setMesh(mesh)
      .setTranslation([pivot[0] / 1000, pivot[2] / 1000, -pivot[1] / 1000]),
  );
}

await doc.transform(
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizeColor: 12 }),
);
const io = new NodeIO()
  .registerExtensions([
    EXTMeshoptCompression,
    KHRMaterialsUnlit,
    KHRMeshQuantization,
  ])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const glb = await io.writeBinary(doc);
await Bun.write(output, glb);

const original = bodies.reduce((n, b) => n + b.indices.length / 3, 0);
console.log(
  [
    `원본 삼각형    ${original.toLocaleString()}`,
    `줄인 뒤        ${simplified.toLocaleString()}`,
    `가린 면 제거   ${visible.toLocaleString()}`,
    `긴 면 나눔     ${triangles(pieces).toLocaleString()}`,
    `노드           ${byNode.size}`,
    `${output}  ${(glb.length / 1024).toFixed(0)} KB`,
  ].join('\n'),
);
