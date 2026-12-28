import * as THREE from 'three';
import type { GameState, Phase } from '../sim/game';
import { createPocha } from './pocha';

const lighting: Record<Phase, { sky: number; ambient: number; lamps: number }> =
  {
    prep: { sky: 0xd98a5b, ambient: 2.4, lamps: 0 },
    service: { sky: 0x12141f, ambient: 0.5, lamps: 30 },
    closing: { sky: 0x0b0c14, ambient: 0.35, lamps: 10 },
  };

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const background = new THREE.Color();
  scene.background = background;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(5, 3.6, 8);
  camera.lookAt(0, 1.2, 0);

  const ambient = new THREE.HemisphereLight(0xffe2c4, 0x3a3f5c);
  const pocha = createPocha();
  scene.add(ambient, pocha.root);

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
      for (const lamp of pocha.lamps) lamp.intensity = light.lamps;
      draw();
    },
  };
}
