import { gunzipSync } from 'node:zlib';

/** 3D Builds에서 `--built`로 내보낸 파일의 몸체 하나. 좌표는 mm이고 Z가 위쪽이다. */
export type Body = {
  readonly name: string;
  readonly color: string;
  /** 조립 위치. 몸체가 제자리에 그려졌으면 원점이다. */
  readonly origin: readonly [number, number, number];
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
};

function field(value: unknown, key: string): unknown {
  if (typeof value !== 'object' || value === null || !(key in value))
    throw new Error(`원본에 ${key} 항목이 없습니다.`);
  return Reflect.get(value, key);
}

function text(value: unknown, key: string): string {
  const found = field(value, key);
  if (typeof found !== 'string')
    throw new Error(`${key}은(는) 글자여야 합니다.`);
  return found;
}

function bytes(value: unknown, key: string): ArrayBuffer {
  return new Uint8Array(Buffer.from(text(value, key), 'base64')).buffer;
}

export async function readBodies(path: string): Promise<Body[]> {
  const raw = await Bun.file(path).bytes();
  const json: unknown = JSON.parse(
    new TextDecoder().decode(path.endsWith('.gz') ? gunzipSync(raw) : raw),
  );
  if (field(json, 'format') !== 'built 1' || field(json, 'up') !== 'z')
    throw new Error('"built 1" 형식이고 Z가 위쪽인 파일만 변환합니다.');
  const bodies = field(json, 'bodies');
  if (!Array.isArray(bodies)) throw new Error('bodies는 목록이어야 합니다.');
  const shapes = field(json, 'shapes');

  return bodies.map((body: unknown) => {
    const shape = field(shapes, text(body, 'shape'));
    const m = field(body, 'matrix');
    if (!Array.isArray(m) || m.length !== 16 || !m.every(Number.isFinite))
      throw new Error('matrix는 숫자 16개여야 합니다.');
    const local = new Float32Array(bytes(shape, 'positions'));
    const positions = new Float32Array(local.length);
    for (let i = 0; i < local.length; i += 3) {
      const [x = 0, y = 0, z = 0] = local.subarray(i, i + 3);
      for (let k = 0; k < 3; k++)
        positions[i + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k];
    }
    return {
      name: text(body, 'id').replace(/^.*#/, ''),
      color: text(body, 'color'),
      origin: [m[12], m[13], m[14]],
      positions,
      indices: new Uint32Array(bytes(shape, 'indices')),
    };
  });
}
