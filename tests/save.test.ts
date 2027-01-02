import { expect, test } from 'bun:test';
import {
  type Action,
  type GameState,
  newCampaign,
  reduce,
} from '../src/sim/game';
import {
  decode,
  decodeEndings,
  encode,
  encodeEndings,
  SAVE_VERSION,
} from '../src/sim/save';
import {
  autoCook,
  buy,
  EGG,
  morning,
  NEGI,
  open,
  prepared,
  READY,
  run,
  SEED,
  startCut,
  tick,
  withPreppedStock,
} from './helpers';

const reload = (state: GameState): GameState => {
  const loaded = decode(encode(state));
  if (loaded.kind !== 'exact') throw new Error(`읽지 못함: ${loaded.kind}`);
  expect(loaded.state).toEqual(state);
  return loaded.state;
};

const moments = (state: GameState): string[] => {
  if (state.phase === 'prep') return ['prep', state.cutting ? 'cutting' : ''];
  if (state.phase === 'closing')
    return [
      state.page,
      state.payment ? 'payment' : '',
      state.discarded.length ? 'discarded' : '',
    ];
  if (state.phase !== 'service') return [state.phase];
  const { seats, line, reboils, kitchen } = state.night;
  return [
    'service',
    seats.some((seat) => seat?.kind === 'eating') ? 'eating' : '',
    line.length ? 'line' : '',
    reboils.soy || reboils.pork ? 'reboil' : '',
    kitchen.hold?.kind ?? '',
  ];
};

function playToEnding(keep: (state: GameState) => GameState) {
  let state = keep(newCampaign(SEED));
  const seen = new Set<string>();
  const history: GameState[] = [];
  const to = (next: GameState) => {
    state = keep(next);
    for (const moment of moments(state)) seen.add(moment);
  };
  const act = (...actions: Action[]) => {
    for (const action of actions) to(reduce(state, action));
  };
  while (state.phase !== 'ending') {
    if (state.day === 1) act(...READY);
    else {
      act(buy({ noodle: 1, negi: 1, egg: 1 }), ...NEGI, ...EGG);
      if (state.day % 3) to(withPreppedStock(state));
    }
    act({ kind: 'openShop' });
    for (let step = 0; state.phase === 'service'; step += 1) {
      act(tick(100));
      if (step === 300) act({ kind: 'pause' }, { kind: 'resume' });
      to(autoCook(state)[0]);
    }
    history.push(state);
    act({ kind: 'turnPage', page: 'reputation' });
    act({ kind: 'turnPage', page: 'tomorrow' });
    act({ kind: 'startNextDay' }, { kind: 'finish' });
    history.push(state);
  }
  return { history, seen };
}

test('행동마다 저장했다 읽어도 12일 캠페인이 똑같이 이어진다', () => {
  const played = playToEnding(reload);
  expect(played.history).toEqual(playToEnding((state) => state).history);
  for (const moment of [
    'prep',
    'cutting',
    'service',
    'eating',
    'line',
    'reboil',
    'drain',
    'pour',
    'money',
    'reputation',
    'tomorrow',
    'payment',
    'discarded',
    'ending',
  ])
    expect(played.seen).toContain(moment);
});

const envelope = (state: GameState) =>
  JSON.parse(encode(state)) as Record<string, object>;

const startOfDay = () => run(newCampaign(SEED), ...READY, { kind: 'redoDay' });

test('버전이 다르거나 나간 순간이 깨진 저장은 그날 아침으로 읽는다', () => {
  const mid = run(open(), tick(20_000));
  const saved = envelope(mid);
  for (const broken of [
    { ...saved, version: SAVE_VERSION - 1 },
    { ...saved, version: SAVE_VERSION + 1 },
    { ...saved, now: { ...saved.now, phase: 'lunch' } },
    { ...saved, now: { ...saved.now, night: {} } },
    { ...saved, now: null },
  ])
    expect(decode(JSON.stringify(broken))).toEqual({
      kind: 'morning',
      state: startOfDay(),
    });
});

test('그날 아침도 읽을 수 없는 저장은 버린다', () => {
  const saved = envelope(prepared());
  for (const text of [
    '',
    'null',
    '[]',
    '{}',
    encode(prepared()).slice(0, -10),
    JSON.stringify({ ...saved, morning: { ...saved.morning, money: '0' } }),
    JSON.stringify({ ...saved, morning: undefined }),
  ])
    expect(decode(text)).toEqual({ kind: 'lost' });
});

test('옛 버전의 아침에 모르는 필드가 있으면 버리고 읽는다', () => {
  const saved = envelope(prepared());
  const old = { version: 0, morning: { ...saved.morning, gone: 1 } };
  expect(decode(JSON.stringify(old))).toEqual({
    kind: 'morning',
    state: startOfDay(),
  });
});

test('손질 도중에 저장하면 그어 둔 데까지 남는다', () => {
  const half = run(
    newCampaign(SEED),
    buy({ negi: 1 }),
    startCut('negi'),
    ...NEGI.slice(1, 6),
  );
  expect(run(reload(half), ...NEGI.slice(6))).toEqual(
    run(half, ...NEGI.slice(6)),
  );
});

test('본 엔딩은 겹치지 않게 저장하고 모르는 값은 버린다', () => {
  expect(decodeEndings(encodeEndings(['shop', 'paid', 'shop']))).toEqual([
    'shop',
    'paid',
  ]);
  expect(decodeEndings('["unpaid","rich",3,null,"unpaid"]')).toEqual([
    'unpaid',
  ]);
  for (const text of ['', '{}', '"paid"'])
    expect(decodeEndings(text)).toEqual([]);
});

test('팔 것이 없어 바로 마감한 날도 저장된다', () => {
  reload(run(morning(4, 0), { kind: 'openShop' }));
});
