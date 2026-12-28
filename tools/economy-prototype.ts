// PROTOTYPE, 버릴 코드. 질문: 보통 실력이 빚을 아슬아슬하게 갚으려면 숫자가 얼마여야 하는가? (이슈 #15)
// 실행: bun tools/economy-prototype.ts
// 플레이어의 손 빠르기와 실수 폭은 어림이다. 사람을 재서 얻은 값이 아니다.

type Top = 'negi' | 'egg' | 'chashu';
type Broth = 'soy' | 'pork';
type Menu = 'soy' | 'negi' | 'tonkotsu' | 'chashu' | 'modum';
type Up = 'basket' | 'pot' | 'rack' | 'board' | 'fridge' | 'stove';
type Item = Exclude<Menu, 'soy'> | Up;
type Day = 'none' | 'rain' | 'cold' | 'fest' | 'gourmet' | 'sale';
type Kind = 'normal' | 'hurry' | 'gourmet';

export const TOPS: Top[] = ['negi', 'egg', 'chashu'];
export const MENU: Record<Menu, { broth: Broth; t: Record<Top, number> }> = {
  soy: { broth: 'soy', t: { negi: 1, egg: 1, chashu: 0 } },
  negi: { broth: 'soy', t: { negi: 2, egg: 1, chashu: 0 } },
  tonkotsu: { broth: 'pork', t: { negi: 1, egg: 0, chashu: 1 } },
  chashu: { broth: 'pork', t: { negi: 1, egg: 0, chashu: 2 } },
  modum: { broth: 'pork', t: { negi: 1, egg: 1, chashu: 1 } },
};
export const RECIPES: Item[] = ['negi', 'tonkotsu', 'chashu', 'modum'];
export const UPS: Item[] = ['basket', 'pot', 'rack', 'board', 'fridge', 'stove'];

export const P = {
  start: 30000,
  price: { soy: 8000, negi: 9500, tonkotsu: 11000, modum: 13000, chashu: 14000 } as Record<Menu, number>,
  extra: { negi: 500, egg: 1000, chashu: 2000 } as Record<Top, number>,
  tipBest: 1500, tipFast: 1000, tipBroth: 2000, brothLine: 70,
  // 한 묶음의 양과 도매상 값
  size: { noodle: 5, negi: 18, egg: 10, chashu: 12 },
  cost: { noodle: 4000, negi: 4000, egg: 5000, chashu: 13000, bone: 5000 },
  market: 1.25, floorPer: 3000, cold: 5, qShop: 75, qMarket: 95,
  pot: 10, refill: 40,
  boil: [0, 0.7, 0.8, 0.87, 0.93, 0.97, 1],
  prepLoss: 0.3,
  decay: { noodle: 25, negi: 20, egg: 10, chashu: 10, broth: 15 }, drop: 40,
  skillW: 0.6, best: 85, good: 65,
  patience: { normal: 45, hurry: 35, gourmet: 60 } as Record<Kind, number>, line: 30,
  base: [8, 10, 12, 15, 17], gour: [0.1, 0.15, 0.2, 0.25, 0.3], day1: 6,
  variety: 0, repStep: 30, repBest: 2, repGood: 1, repPoor: -2, repLeft: -4,
  due: [100000, 300000, 700000], deposit: 280000,
  item: { negi: 20000, tonkotsu: 60000, modum: 60000, chashu: 80000, basket: 20000, pot: 30000, rack: 30000, board: 20000, fridge: 20000, stove: 50000 } as Record<Item, number>,
  noodleTime: 10,
};

export function rng(seed: number) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const n = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  return { u, n, pick: <T,>(l: T[]): T => l[Math.floor(u() * l.length)] as T, shuffle: <T,>(l: T[]) => { const r = [...l]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [r[i], r[j]] = [r[j] as T, r[i] as T]; } return r; } };
}
type R = ReturnType<typeof rng>;
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

export function schedule(r: R): Day[] {
  for (;;) {
    const s: Day[] = ['none', 'none', ...r.shuffle<Day>(['rain', 'rain', 'cold', 'fest', 'gourmet', 'sale', 'none', 'none', 'none', 'none'])];
    const run = s.some((d, i) => i > 1 && d !== 'none' && s[i - 1] !== 'none' && s[i - 2] !== 'none');
    const twin = s.some((d, i) => i > 0 && d !== 'none' && d === s[i - 1]);
    if (!run && !twin && s.indexOf('gourmet') >= 4 && s.indexOf('sale') <= 9) return s;
  }
}

export interface Opt {
  skill: number;
  buy: 'balanced' | 'greedy' | 'never';
  order?: Item[]; // 없으면 무작위 순서
  prepare?: boolean; // 특별한 날에 맞춰 준비하는가
  market?: 'spare' | 'never' | 'always';
  careless?: boolean; // 특별한 날에 육수를 마지막에 올리고 시장에 가지 않는다
  stockUp?: number; // 할인 날에 더 사 두는 묶음 수
  days?: Day[];
  only?: Menu[]; // 이 메뉴만 켠다
  give?: [number, Item][]; // 며칠째 정산에 공짜로 준다. 항목 하나의 값어치를 재는 용도
}

interface Lot { n: number; q: number }
const add = (l: Lot, n: number, q: number) => { l.q = l.n + n > 0 ? (l.q * l.n + q * n) / (l.n + n) : q; l.n += n; };

export function campaign(seed: number, o: Opt) {
  const r = rng(seed), days = o.days ?? schedule(rng(seed ^ 0x5bd1e995));
  const s0 = clamp(o.skill + r.n() * 0.08, 0.02, 1);
  const order = o.order ?? r.shuffle([...RECIPES, ...UPS]);
  let money = P.start, credit = 0, owed = 0, rep = 0, deco = 0, dueIdx = 0, profitAvg = 25000;
  const own = new Set<Item>(), raw = { negi: { n: 0, q: 0 }, egg: { n: 0, q: 0 }, chashu: { n: 0, q: 0 } } as Record<Top, Lot>;
  const cut = { negi: { n: 0, q: 0 }, egg: { n: 0, q: 0 }, chashu: { n: 0, q: 0 } } as Record<Top, Lot>;
  const noodle: Lot = { n: 0, q: 0 }, bone: Lot = { n: 0, q: 0 }, broth = { soy: { n: 0, q: 0 }, pork: { n: 0, q: 0 } } as Record<Broth, Lot>;
  let fresh = new Set<Menu>();
  const log: { day: number; ev: Day; N: number; served: number; best: number; good: number; poor: number; left: number; missed: number; sales: number; tips: number; cost: number; money: number; rep: number; owed: number; bought: Item[]; wasted: number; unsold: number; market: boolean; credit: number }[] = [];
  const onTime: boolean[] = [];

  for (let d = 0; d < 12; d++) {
    const ev = days[d] as Day, s = clamp(s0 + d * 0.008), lvl = Math.min(4, Math.floor(rep / P.repStep));
    let N = d === 0 ? P.day1 : (P.base[lvl] as number) + deco;
    N += P.variety * (o.only ? 0 : own.size && RECIPES.filter((x) => own.has(x)).length);
    if (ev === 'rain') N = Math.max(6, N - 2);
    if (ev === 'fest') N += 4;
    let menu = (['soy', ...RECIPES.filter((x) => own.has(x))] as Menu[]);
    if (o.only?.every((m) => menu.includes(m))) menu = o.only;
    if (o.prepare && ev === 'cold' && menu.length > 2) {
      const pork = menu.filter((m) => MENU[m].broth === 'pork'); menu = pork.length >= 2 ? pork : menu.slice(0, 2);
    }
    const wt = (m: Menu) => (fresh.has(m) ? 2 : 1);
    const tot = menu.reduce((n, m) => n + wt(m), 0), share = (f: (m: Menu) => number) => menu.reduce((n, m) => n + (wt(m) / tot) * f(m), 0);
    const need = (t: Top) => Math.ceil(N * share((m) => MENU[m].t[t]) * 1.1);
    const bs = [...new Set(menu.map((m) => MENU[m].broth))];
    const cap = P.pot * (own.has('pot') ? 2 : 1), bonePer = own.has('pot') ? 2 : 1, mult = own.has('board') ? 2 : 1;
    // 할 일 짜기
    const potNeed = (b: Broth) => N * share((m) => (MENU[m].broth === b ? 1 : 0));
    const light = bs.filter((b) => broth[b].n < Math.min(cap, potNeed(b)) * 0.75 || (o.prepare && ev === 'rain' && broth[b].q < P.brothLine));
    const spareBones = bs.reduce((n, b) => n + (potNeed(b) > cap * 0.9 ? bonePer : 0), 0) + (ev === 'fest' ? bonePer : 0);
    const tasks: Top[] = [];
    for (let k = 0; k < 3; k++) for (const t of TOPS) if (need(t) - cut[t].n - tasks.filter((x) => x === t).length * P.size[t] * mult > (k === 0 ? 0 : 1)) tasks.push(t);
    const amount = (t: Top) => Math.min(tasks.filter((x) => x === t).length * mult, Math.max(0, Math.ceil((need(t) - cut[t].n) / P.size[t])));
    let slots = 6 - light.length;
    const wantMarket = o.market === 'always' || (o.prepare && (ev === 'gourmet')) || (o.market !== 'never' && tasks.length < slots);
    let useMarket = false, spent = 0;
    const list = (mk: number) => {
      const c = { noodle: Math.max(0, Math.ceil((N * 1.1 - noodle.n) / P.size.noodle)), bone: Math.max(0, light.length * bonePer + spareBones - bone.n), negi: 0, egg: 0, chashu: 0 };
      for (const t of TOPS) c[t] = Math.max(0, amount(t) - Math.floor(raw[t].n / P.size[t]));
      const unit = (k: keyof typeof c) => Math.round((P.cost[k] * mk * (ev === 'sale' && k === saleTop ? 0.5 : 1)) / 100) * 100;
      return { c, unit, sum: (Object.keys(c) as (keyof typeof c)[]).reduce((n, k) => n + c[k] * unit(k), 0) };
    };
    const saleTop = r.pick(TOPS.filter((t) => menu.some((m) => MENU[m].t[t])));
    const lazy = !!o.careless && ev !== 'none';
    if (wantMarket && !lazy && money >= list(P.market).sum + 5000) { useMarket = true; slots--; }
    tasks.length = Math.min(tasks.length, slots);
    if (ev === 'sale' && o.stockUp) for (let k = 0; k < o.stockUp; k++) if (money > 60000) { add(raw[saleTop], P.size[saleTop], P.qShop); money -= P.cost[saleTop] / 2; spent += P.cost[saleTop] / 2; }
    const L = list(useMarket ? P.market : 1), q = useMarket ? P.qMarket : P.qShop;
    for (const k of ['bone', 'noodle', 'negi', 'egg', 'chashu'] as const) for (let i = 0; i < L.c[k]; i++) {
      const lot = k === 'noodle' ? noodle : k === 'bone' ? bone : raw[k], amt = k === 'bone' ? 1 : P.size[k], u = L.unit(k);
      if (money >= u) money -= u;
      else if (k !== 'chashu' && (k === 'bone' || lot.n < 6)) { credit += u - money; money = 0; }
      else continue;
      spent += u; add(lot, amt, q);
    }
    let slot = (useMarket ? 1 : 0) + (lazy ? tasks.length : 0);
    for (const b of light) { if (bone.n < bonePer) continue; bone.n -= bonePer; broth[b] = { n: cap, q: bone.q * (P.boil[6 - slot] as number) }; slot++; }
    for (const t of tasks) { const n = Math.min(raw[t].n, P.size[t] * Math.min(mult, Math.max(1, Math.ceil((need(t) - cut[t].n) / P.size[t])))); if (!n) continue; raw[t].n -= n; add(cut[t], n, clamp(raw[t].q - (100 - clamp(55 + 45 * s + r.n() * 6, 0, 100)) * P.prepLoss, 0, 100)); }

    const res = night(r, s, d, ev, N, lvl, menu, wt, own, noodle, bone, broth, cut, cap, bonePer);
    money += res.sales + res.tips;
    rep = clamp(rep + clamp(res.rep, -P.repStep, P.repStep), 0, P.repStep * 5);
    if (credit) { const p = Math.min(credit, money); credit -= p; money -= p; }
    profitAvg = profitAvg * 0.5 + (res.sales + res.tips - spent) * 0.5;
    if ((d + 1) % 4 === 0) {
      owed += P.due[dueIdx++] as number; const p = Math.min(owed, money); money -= p; owed -= p; onTime.push(owed === 0);
      if (owed === 0 && d < 11) deco = dueIdx;
    }
    // 사기
    const bought: Item[] = []; fresh = new Set();
    if (d < 11 && o.buy !== 'never') {
      const left = 4 - ((d + 1) % 4), due = owed + (P.due[dueIdx] ?? 0);
      const reserve = o.buy === 'greedy' ? 0 : Math.max(0, due - 0.85 * left * profitAvg);
      for (const it of order) {
        if (own.has(it) || (d >= 8 && o.buy === 'balanced')) continue;
        if (money - P.item[it] >= Math.max(o.buy === 'greedy' ? 14000 : 2800 * (P.base[Math.min(4, Math.floor(rep / P.repStep))] as number), P.floorPer * (P.base[Math.min(4, Math.floor(rep / P.repStep))] as number)) + reserve) { money -= P.item[it]; own.add(it); bought.push(it); if (RECIPES.includes(it)) fresh.add(it as Menu); }
        else if (o.order) break;
      }
    }
    for (const [g, it] of o.give ?? []) if (g === d + 1 && !own.has(it)) { own.add(it); if (RECIPES.includes(it)) fresh.add(it as Menu); }
    let wasted = 0;
    const age = (l: Lot, k: number) => { if (!l.n) return; l.q -= k; if (l.q < P.drop) { wasted += l.n; l.n = 0; } };
    const f = own.has('fridge') ? 0.5 : 1, unsold = noodle.n;
    age(noodle, P.decay.noodle * f); for (const t of TOPS) age(cut[t], P.decay[t] * f); age(broth.soy, P.decay.broth); age(broth.pork, P.decay.broth);
    log.push({ day: d + 1, ev, N, ...res, cost: spent, money, rep, owed, bought, wasted, unsold, market: useMarket, credit });
  }
  const total = P.due.reduce((a, b) => a + b, 0);
  return { log, money, owed, paid: 1 - owed / total, end: owed > 0 ? 'fail' : money >= P.deposit ? 'shop' : 'paid', items: own.size, own, onTime, rep, skill: s0 };
}

interface Bowl { menu: Menu; kind: Kind; pat: number; max: number; t: Record<Top, number>; put: Record<Top, number>; extra: number; cook: number | null; nq: number; fill: number | null; bq: number; tq: number; eat: number; since: number }

function night(r: R, s: number, d: number, ev: Day, N: number, lvl: number, menu: Menu[], wt: (m: Menu) => number, own: Set<Item>, noodle: Lot, bone: Lot, broth: Record<Broth, Lot>, cut: Record<Top, Lot>, cap: number, bonePer: number) {
  const len = d === 0 ? 180 : 240, gap = 2.7 - 2.3 * s;
  const w = [1, 1, 2.2, 2.2, 1, 0.8].slice(0, d === 0 ? 5 : 6), W = w.reduce((a, b) => a + b, 0);
  const at = Array.from({ length: N }, (_, i) => { let x = ((i + r.u() * 0.9) / N) * W; for (let h = 0; h < w.length; h++) { const v = w[h] as number; if (x < v) return Math.min(len - 1, ((h + x / v) * 40)); x -= v; } return len - 1; });
  const seats: (Bowl | null)[] = [null, null, null], line: { kind: Kind; t: number }[] = [];
  const baskets: { t: number; q: number; aim: number; seat: number }[] = [];
  let rack: { t: number; cook: number; q: number } | null = null;
  const heat: Record<Broth, number> = { soy: 0, pork: 0 };
  let busy = 0, act: (() => void) | null = null, close = false;
  const out = { served: 0, best: 0, good: 0, poor: 0, left: 0, missed: 0, sales: 0, tips: 0, rep: 0 };
  const maxB = own.has('basket') ? 3 : 2;
  const can = (m: Menu) => noodle.n > 0 && (broth[MENU[m].broth].n > 0 || heat[MENU[m].broth] > 0 || bone.n >= bonePer) && TOPS.every((t) => cut[t].n >= MENU[m].t[t]);
  const kind = (): Kind => { const g = d < 3 ? 0 : ev === 'gourmet' ? 0.5 : (P.gour[lvl] as number), h = d < 1 ? 0 : ev === 'fest' ? 0.4 : 0.2, x = r.u(); return x < g ? 'gourmet' : x < g + h ? 'hurry' : 'normal'; };
  const sit = (k: Kind, i: number) => {
    const m = menu.filter(can); if (!m.length) { close = true; out.missed++; return; }
    let x = r.u() * m.reduce((n, a) => n + wt(a), 0), pick = m[0] as Menu; for (const a of m) { x -= wt(a); if (x <= 0) { pick = a; break; } }
    const t = { ...MENU[pick].t }; let extra = 0; const y = r.u();
    if (y < 0.1 && pick !== 'negi') t.negi = 0;
    else if (y < 0.25) { const c = TOPS.filter((q) => menu.some((a) => MENU[a].t[q]) && cut[q].n > t[q] + 1); if (c.length) { const q = r.pick(c); t[q]++; extra = P.extra[q]; } }
    const max = P.patience[k] + (own.has('stove') ? 10 : 0) - (ev === 'cold' ? P.cold : 0);
    const old = seats[i];
    seats[i] = { menu: pick, kind: k, pat: max, max, t, put: { negi: 0, egg: 0, chashu: 0 }, extra, cook: null, nq: 0, fill: null, bq: 0, tq: 0, eat: 0, since: 0 }; void old;
  };
  const cookScore = (t: number) => { const k = t / P.noodleTime; return k < 1 ? clamp(1 - (1 - k) / 0.5) : clamp(1 - (k - 1.35) / 0.7); };
  let next = 0; const dt = 0.1;
  for (let t = 0; t < len + 90; t += dt) {
    if (t >= len) close = true;
    if (close) { out.missed += line.length + (N - next); next = N; line.length = 0; if (seats.every((x) => !x)) break; }
    while (next < N && (at[next] as number) <= t) { next++; if (line.length < 2) line.push({ kind: kind(), t: P.line }); else out.missed++; }
    for (const p of line) p.t -= dt;
    while (line[0] && line[0].t <= 0) { line.shift(); out.missed++; }
    for (let i = 0; i < 3; i++) {
      const b = seats[i];
      if (!b) { const p = line.shift(); if (p) sit(p.kind, i); continue; }
      if (b.eat > 0) { b.eat -= dt; if (b.eat <= 0) seats[i] = null; continue; }
      b.pat -= dt; b.since += dt;
      if (b.pat <= 0) { out.left++; out.rep += P.repLeft * (b.kind === 'gourmet' ? 2 : 1); seats[i] = null; }
    }
    for (const b of baskets) b.t += dt;
    if (rack) rack.t += dt;
    for (const k of ['soy', 'pork'] as Broth[]) {
      if (heat[k] > 0) { heat[k] -= dt; if (heat[k] <= 0) broth[k] = { n: cap, q: bone.q * (P.boil[1] as number) }; }
      else if (broth[k].n <= 0 && bone.n >= bonePer && menu.some((m) => MENU[m].broth === k)) { bone.n -= bonePer; heat[k] = P.refill + gap; }
    }
    if (busy > 0) { busy -= dt; if (busy <= 0) { const a = act; act = null; a?.(); } continue; }
    // 손이 비었다: 급한 것부터 하나를 고른다
    const go = (time: number, f: () => void) => { busy = gap * (0.7 + r.u() * 0.6) + time; act = f; };
    const ready = baskets.filter((b) => b.t + gap + 0.5 >= b.aim).sort((a, b) => b.t - a.t)[0];
    const live = seats.map((b, i) => ({ b, i })).filter((x): x is { b: Bowl; i: number } => !!x.b && x.b.eat <= 0).sort((a, b) => a.b.pat - b.b.pat);
    if (ready) {
      const target = live.find((x) => x.b.cook === null);
      if (target || (own.has('rack') && !rack)) { go(1, () => { baskets.splice(baskets.indexOf(ready), 1); const drain = clamp(1 - Math.abs(r.n()) * 0.4 * (1 - s)), c = (cookScore(ready.t) * 30 + drain * 10) / 40; const b = target && seats[target.i]; if (b && b === target.b && b.cook === null) { b.cook = c; b.nq = ready.q; } else if (own.has('rack') && !rack) rack = { t: 0, cook: c, q: ready.q }; }); continue; }
      if (ready.t > P.noodleTime * 2) { baskets.splice(baskets.indexOf(ready), 1); }
    }
    const done = live.find((x) => x.b.cook !== null && x.b.fill !== null && TOPS.every((k) => x.b.put[k] >= x.b.t[k] || cut[k].n <= 0));
    if (done) {
      go(0.3, () => {
        const b = done.b; if (seats[done.i] !== b) return;
        const miss = TOPS.reduce((n, k) => n + Math.abs(b.put[k] - b.t[k]), 0) + (r.u() < 0.1 * (1 - s) ? 1 : 0);
        const cnt = TOPS.reduce((n, k) => n + b.put[k], 0), tq = cnt ? b.tq / cnt : 70, a = P.skillW, m = (q: number) => (1 - a) * (q / 100);
        const score = 40 * (a * (b.cook as number) + m(b.nq)) + 30 * (a * (b.fill as number) + m(b.bq)) + 30 * (a * clamp(1 - miss * 0.5) + m(tq));
        const g = score >= P.best ? 2 : score >= P.good ? 1 : 0, dbl = b.kind === 'gourmet' ? 2 : 1;
        out.served++; out.sales += P.price[b.menu] + b.extra;
        if (g === 2) { out.best++; out.tips += P.tipBest * dbl; out.rep += P.repBest * dbl; } else if (g === 1) { out.good++; out.rep += P.repGood * dbl; } else { out.poor++; out.rep += P.repPoor * dbl; }
        if (g > 0 && b.pat > b.max / 2) out.tips += P.tipFast * (b.kind === 'hurry' ? (ev === 'cold' ? 3 : 2) : ev === 'cold' ? 2 : 1);
        if (g > 0 && ev === 'rain' && b.bq >= P.brothLine) out.tips += P.tipBroth;
        b.eat = 5;
      }); continue;
    }
    const topTodo = live.find((x) => x.b.cook !== null && TOPS.some((k) => x.b.put[k] < x.b.t[k] && cut[k].n > 0));
    const noNoodle = live.filter((x) => x.b.cook === null);
    if (rack && noNoodle[0]) { const rk = rack, x = noNoodle[0]; go(0.2, () => { if (seats[x.i] === x.b) { x.b.cook = rk.cook * (rk.t > 20 ? 0.6 : 1); x.b.nq = rk.q; rack = null; } }); continue; }
    if (baskets.length < maxB && noNoodle.length > baskets.length && noodle.n > 0) { go(0.2, () => { if (noodle.n <= 0) return; noodle.n--; baskets.push({ t: 0, q: noodle.q, aim: P.noodleTime * 1.17 + r.n() * (3.1 - 2.9 * s), seat: 0 }); }); continue; }
    const brothTodo = live.find((x) => x.b.fill === null && broth[MENU[x.b.menu].broth].n > 0);
    if (brothTodo) { go(1.6, () => { const x = brothTodo; if (seats[x.i] !== x.b) return; const l = broth[MENU[x.b.menu].broth]; if (l.n <= 0) return; l.n--; x.b.bq = l.q; x.b.fill = clamp(1 - Math.max(0, Math.abs(r.n()) * (0.4 - 0.36 * s) - 0.08) / 0.4); }); continue; }
    if (topTodo) { const x = topTodo, k = TOPS.find((q) => x.b.put[q] < x.b.t[q] && cut[q].n > 0) as Top; busy = 0.35 + gap * 0.35; act = () => { if (seats[x.i] !== x.b || cut[k].n <= 0) return; cut[k].n--; x.b.put[k]++; x.b.tq += cut[k].q; }; continue; }
    // 할 일이 없으면 다음 손님의 면을 미리 삶는다. 받침대가 없으면 줄이 있을 때만
    if (!close && baskets.length < maxB && noodle.n > 2 && baskets.length < noNoodle.length + 1 && (own.has('rack') ? !rack : line.length > 0)) { go(0.2, () => { if (noodle.n <= 0) return; noodle.n--; baskets.push({ t: 0, q: noodle.q, aim: P.noodleTime * 1.17 + r.n() * (3.1 - 2.9 * s), seat: 0 }); }); continue; }
    // 손님이 돌아가 버린 자리에 새 면을 미리 넣지는 않는다
    if (noNoodle.length && noodle.n <= 0 && !baskets.length && !rack) { const x = noNoodle[0]; if (x) { seats[x.i] = null; out.missed++; } }
  }
  return out;
}

export function many(o: Opt, n = 400, base = 1) {
  const rs = Array.from({ length: n }, (_, i) => campaign(base + i * 7919, o));
  const avg = (f: (x: (typeof rs)[number]) => number) => rs.reduce((a, x) => a + f(x), 0) / n;
  const q = (f: (x: (typeof rs)[number]) => number, p: number) => rs.map(f).sort((a, b) => a - b)[Math.floor(p * n)] as number;
  const L = (f: (l: (typeof rs)[number]['log'][number]) => number) => avg((x) => x.log.reduce((a, l) => a + f(l), 0));
  return { rs, fail: avg((x) => +(x.end === 'fail')), clear: avg((x) => +(x.end !== 'fail')), shop: avg((x) => +(x.end === 'shop')), paid: avg((x) => x.paid), items: avg((x) => x.items), money: avg((x) => x.money - x.owed), p10: q((x) => x.money - x.owed, 0.1), p90: q((x) => x.money - x.owed, 0.9), rep: avg((x) => x.rep), sales: L((l) => l.sales), tips: L((l) => l.tips), cost: L((l) => l.cost), served: L((l) => l.served), best: L((l) => l.best), good: L((l) => l.good), poor: L((l) => l.poor), left: L((l) => l.left), missed: L((l) => l.missed), N: L((l) => l.N), ot: [0, 1, 2].map((i) => avg((x) => +(x.onTime[i] ?? false))), credit: avg((x) => +x.log.some((l) => l.credit > 0)) };
}
export const SK = { poor: 0.2, avg: 0.5, good: 0.8 };
