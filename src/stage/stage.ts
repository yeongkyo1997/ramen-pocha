import * as THREE from 'three';
import type { GameState, Phase } from '../sim/game';
import type { Pocha } from './pocha';

type Light = {
  readonly sky: number;
  readonly ambient: number;
  readonly sun: number;
  readonly glow: number;
};

const lighting: Record<Phase, Light> = {
  prep: { sky: 0xd98a5b, ambient: 2.2, sun: 2.4, glow: 0 },
  service: { sky: 0x12141f, ambient: 0.7, sun: 0.25, glow: 1 },
  closing: { sky: 0x0b0c14, ambient: 0.5, sun: 0.15, glow: 0.35 },
};

export function createStage(canvas: HTMLCanvasElement, pocha: Pocha) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const background = new THREE.Color();
  scene.background = background;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.set(-2.9, 2.35, 5.2);
  camera.lookAt(0, 1.02, 0);

  const ambient = new THREE.HemisphereLight(0xffe9d2, 0x5a5468);
  const sun = new THREE.DirectionalLight(0xffd0a0);
  sun.position.set(-3, 5, 4);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(20, 48),
    new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ambient, sun, ground, pocha.root);

  function draw() {
    renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    draw();
  }

  resize();
  window.addEventListener('resize', resize);

  return {
    render(state: GameState) {
      const light = lighting[state.phase];
      background.set(light.sky);
      ambient.intensity = light.ambient;
      sun.intensity = light.sun;
      pocha.setGlow(light.glow);
      draw();
    },
  };
}
