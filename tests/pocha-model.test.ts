import { expect, test } from 'bun:test';
import { NodeIO } from '@gltf-transform/core';
import {
  EXTMeshoptCompression,
  KHRMaterialsUnlit,
  KHRMeshQuantization,
} from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';

const path = 'src/stage/pocha.glb';
const doc = await new NodeIO()
  .registerExtensions([
    EXTMeshoptCompression,
    KHRMaterialsUnlit,
    KHRMeshQuantization,
  ])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  .read(path);

test('게임이 따로 다루는 물건은 이름 있는 노드로 있다', () => {
  const names = doc
    .getRoot()
    .listNodes()
    .map((node) => node.getName());
  expect(names.sort()).toEqual([
    'basket_left',
    'basket_right',
    'board',
    'cart',
    'lantern_fl',
    'lantern_fr',
    'lantern_rl',
    'lantern_rr',
    'noodles_left',
    'noodles_right',
    'pot_left',
    'pot_right',
    'roof',
    'shelf',
    'signs',
    'stool_a',
    'stool_b',
    'stool_c',
    'stool_d',
    'stool_e',
    'tools',
    'tub_chashu',
    'tub_eggs',
    'tub_scallion',
  ]);
});

test('바닥에 서 있고 m 단위이며 Y가 위쪽이다', () => {
  const scene =
    doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  if (!scene) throw new Error('장면이 없습니다.');
  const { min, max } = getBounds(scene);
  expect(min[1]).toBeCloseTo(0, 1);
  expect(max[1]).toBeCloseTo(2.18, 1);
});

test('브라우저 게임에 맞는 크기다', () => {
  const triangles = doc
    .getRoot()
    .listMeshes()
    .flatMap((mesh) => mesh.listPrimitives())
    .reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);
  expect(triangles).toBeLessThan(80_000);
  expect(Bun.file(path).size).toBeLessThan(1_500_000);
});
