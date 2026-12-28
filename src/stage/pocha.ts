import * as THREE from 'three';

type Vec3 = readonly [x: number, y: number, z: number];

function mesh(geometry: THREE.BufferGeometry, color: number, [x, y, z]: Vec3) {
  const material = new THREE.MeshStandardMaterial({ color, flatShading: true });
  const result = new THREE.Mesh(geometry, material);
  result.position.set(x, y, z);
  return result;
}

const box = (size: Vec3, color: number, at: Vec3) =>
  mesh(new THREE.BoxGeometry(...size), color, at);

const cylinder = (radius: number, height: number, color: number, at: Vec3) =>
  mesh(new THREE.CylinderGeometry(radius, radius, height, 8), color, at);

export function createPocha() {
  const root = new THREE.Group();

  root.add(box([40, 0.1, 40], 0x3d404d, [0, -0.05, 0]));

  for (const x of [-2.1, 2.1]) {
    for (const z of [-1.3, 1.3]) {
      root.add(cylinder(0.05, 2.6, 0x9aa0a8, [x, 1.3, z]));
    }
  }

  const roof = mesh(
    new THREE.ConeGeometry(3.3, 0.9, 4),
    0xe8591c,
    [0, 3.05, 0],
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.7;
  root.add(roof);
  root.add(box([4.4, 1.6, 0.06], 0xd14a14, [0, 1.8, -1.35]));

  root.add(box([4, 0.9, 0.9], 0x7a4a2b, [0, 0.45, 0.5]));
  root.add(box([4.2, 0.08, 1.1], 0xb9793f, [0, 0.94, 0.5]));

  for (const x of [-1.2, -0.5]) {
    root.add(cylinder(0.28, 0.4, 0xb8bec6, [x, 1.18, 0.4]));
  }

  for (const x of [-1.4, 0, 1.4]) {
    root.add(cylinder(0.22, 0.5, 0x2f6fb0, [x, 0.25, 1.7]));
  }

  const lamps = [-1.3, 0, 1.3].map((x) => {
    root.add(
      mesh(new THREE.IcosahedronGeometry(0.16), 0xffc566, [x, 2.3, 0.9]),
    );
    const lamp = new THREE.PointLight(0xffa04d, 0, 9);
    lamp.position.set(x, 2.1, 1.1);
    root.add(lamp);
    return lamp;
  });

  return { root, lamps };
}
