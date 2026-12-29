// 시제품: 버릴 코드다. 물음은 "마감 정산에서 무엇을 어떤 순서로 보여줘야 다음 날의 선택이 바뀌는가?" (이슈 #21)
// ?variant=A 장부 한 장(모두 펼쳐 스크롤), B 세 장 넘기기(돈, 손님, 내일), C 내일 먼저(오늘은 접고 살 것을 담는다)
// ?case= 로 날을 바꾼다. 숫자는 #15의 값으로 지어낸 하루이고 저장하지 않는다.
import * as THREE from 'three';
import { loadPocha } from './pocha';

const $ = (s) => document.querySelector(s);
const frame = $('#frame'), canvas = $('canvas'), ui = $('#ui'), bar = $('#bar');
const q = new URLSearchParams(location.search);
const real = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('real', real);
const NAMES = { A: '장부 한 장', B: '세 장 넘기기', C: '내일 먼저', D: '합친 안' };
let variant = q.get('variant') ?? 'D', size = real ? 'full' : (q.get('size') ?? 'tall'), key = q.get('case') ?? 'd4';

const TIERS = [['낯선 포차', 8], ['아는 포차', 10], ['동네 맛집', 12], ['소문난 포차', 15], ['골목 명물', 17]];
const PRICE = { 간장: 8000, 파: 9500, 돈코츠: 11000, 모둠: 13000, 차슈: 14000 };
const SHOP = [
  ['r1', '파 라멘', 20000, '9,500원에 팔아요. 간장 육수, 파 2, 달걀 1', 1],
  ['r2', '돈코츠 라멘', 60000, '11,000원에 팔아요. 돼지뼈 육수, 파 1, 차슈 1', 1],
  ['r3', '모둠 라멘', 60000, '13,000원에 팔아요. 돼지뼈 육수, 파, 달걀, 차슈 1씩', 1],
  ['r4', '차슈 라멘', 80000, '14,000원에 팔아요. 돼지뼈 육수, 파 1, 차슈 2', 1],
  ['u1', '건지개 하나 더', 20000, '면을 세 그릇까지 함께 삶아요'],
  ['u2', '큰 도마', 20000, '1칸에 두 묶음을 손질해요'],
  ['u3', '냉장고', 20000, '면과 손질한 토핑이 절반만 시들어요'],
  ['u4', '큰 솥', 30000, '한 솥에 20그릇. 뼈도 두 배로 들어요'],
  ['u5', '면 받침대', 30000, '남는 면 한 그릇을 20초 걸어 둬요'],
  ['u6', '난로', 50000, '앉은 손님이 10초 더 기다려요'],
];
const CASES = {
  d1: { name: '1일째 첫날', day: 1, before: 8000, sold: { 간장: 6 }, extra: 0, tips: { '최고 팁': 1500, '빠른 팁': 3000 }, rep: 0, why: [['최고', 1, 2], ['좋음', 4, 4], ['아쉬움', 1, -2]], missed: 0, waste: [], own: [], next: [4, 100000], sky: ['평범한 날', '손님은 8명쯤 와요.'], save: true },
  d4: { name: '4일째 갚는 날', day: 4, before: 92000, sold: { 간장: 4, 파: 3 }, extra: 1500, tips: { '최고 팁': 4500, '빠른 팁': 4000 }, due: 100000, rep: 25, why: [['최고', 2, 4], ['미식가 최고', 1, 4], ['좋음', 3, 3], ['아쉬움', 1, -2]], missed: 1, waste: ['면 2그릇분'], own: ['r1'], next: [8, 300000], sky: ['비', '손님이 2명 줄고, 진한 국물에 팁을 줘요.'] },
  d6: { name: '6일째 힘든 날', day: 6, before: 0, sold: { 간장: 4, 파: 1 }, extra: 0, tips: { '빠른 팁': 2000 }, credit: 21000, rep: 38, why: [['좋음', 3, 3], ['아쉬움', 2, -4], ['화나서 떠남', 3, -12]], missed: 2, waste: ['면 3그릇분', '손질한 파 6개분'], own: ['r1'], next: [8, 300000], sky: ['한파', '손님이 5초 덜 기다리고, 빠른 팁이 두 배예요.'] },
  d8: { name: '8일째 몫이 모자람', day: 8, before: 61000, sold: { 돈코츠: 5, 모둠: 4, 간장: 1 }, extra: 3000, tips: { '최고 팁': 6000, '빠른 팁': 5000, '국물 팁': 6000 }, due: 300000, rep: 68, why: [['최고', 4, 8], ['좋음', 5, 5], ['아쉬움', 1, -2]], missed: 0, waste: [], own: ['r1', 'r2', 'r3', 'u2'], next: [12, 700000], sky: ['축제', '손님이 4명 늘고, 급한 손님이 많아요.'], deposit: true },
  d9: { name: '9일째 돈이 넉넉한 날', day: 9, before: 210000, sold: { 차슈: 4, 모둠: 5, 돈코츠: 4 }, extra: 4000, tips: { '최고 팁': 10500, '빠른 팁': 8000 }, rep: 88, why: [['최고', 5, 10], ['미식가 최고', 2, 8], ['좋음', 5, 5], ['화나서 떠남', 1, -4]], missed: 1, waste: ['손질한 차슈 3개분'], own: ['r1', 'r2', 'r3', 'r4', 'u2'], next: [12, 700000], sky: ['할인', '차슈가 반값이에요.'], deposit: true },
  d12: { name: '12일째 마지막', day: 12, before: 800000, sold: { 차슈: 6, 모둠: 5, 돈코츠: 3 }, extra: 5000, tips: { '최고 팁': 12000, '빠른 팁': 9000 }, due: 700000, rep: 118, why: [['최고', 6, 12], ['미식가 최고', 2, 8], ['좋음', 6, 6]], missed: 2, waste: [], own: ['r1', 'r2', 'r3', 'r4', 'u2', 'u4', 'u6'], last: true, deposit: true },
};
const won = (n) => n.toLocaleString('ko-KR') + '원';
let S, bought, page, picked, pop, clock, results = {};
function start() {
  const c = CASES[key], food = Object.entries(c.sold).reduce((a, [k, n]) => a + PRICE[k] * n, 0), tip = Object.values(c.tips).reduce((a, b) => a + b, 0);
  const sales = food + c.extra + tip, credit = Math.min(c.credit ?? 0, c.before + sales), has = c.before + sales - credit, paid = Math.min(c.due ?? 0, has);
  const delta = Math.max(-30, Math.min(30, c.why.reduce((a, w) => a + w[2], 0))), rep = Math.max(0, Math.min(150, c.rep + delta)), tier = (r) => Math.min(4, Math.floor(r / 30));
  S = { ...c, food, tip, sales, credit, paid, short: (c.due ?? 0) - paid, left: has - paid, delta, repTo: rep, t0: tier(c.rep), t1: tier(rep) };
  S.reserve = TIERS[S.t1][1] * 3000; S.goal = c.next ? c.next[1] + S.short : 0;
  bought = new Set(); page = 0; picked = null; pop = null; clock = { t: performance.now(), taps: 0, end: 0 };
  draw(true);
}
const spent = () => SHOP.reduce((a, s) => a + (bought.has(s[0]) ? s[2] : 0), 0);
const money = () => S.left - spent();
const lack = (item) => Math.max(0, item[2] + S.reserve - money());
const gap = (m) => Math.max(0, S.goal - m);

/* ---------- 같이 쓰는 조각은 줄과 막대뿐이다. 배치는 안마다 따로 짠다 ---------- */
const row = (a, b, cls = '') => '<div class="row ' + cls + '"><span>' + a + '</span><span class="num">' + b + '</span></div>';
const repBar = () => '<div class="row"><b id="tier">' + TIERS[S.t0][0] + '</b><span class="' + (S.delta < 0 ? 'minus' : 'plus') + '">' + (S.delta < 0 ? '내려갔어요' : '올랐어요') + '</span></div><div class="bar"><i id="fill" style="width:' + pct(S.rep) + '%"></i></div><p id="tierNote" style="min-height:21px;font-size:14px"></p>';
const pct = (r) => r >= 150 ? 100 : ((r % 30) / 30) * 100;
const why = () => S.why.map(([k, n, d]) => row(k + ' ' + n + '명', d < 0 ? '▼'.repeat(Math.min(3, Math.ceil(-d / 4))) : '▲'.repeat(Math.min(3, Math.ceil(d / 4))), 'sub')).join('');
const goText = () => S.last ? '마무리' : '다음 날로';
const dueNote = () => !S.due ? '' : S.short ? '<div class="note"><b>' + won(S.short) + ' 모자라요.</b> 다음 갚는 날 몫에 더해요.</div>' : '<div class="note"><b>제때 갚았어요!</b>' + (S.last ? ' 빚이 0원이 됐어요.' : ' 포차에 초롱이 늘고 손님이 한 명 더 와요.') + '</div>';
const goalNote = () => S.last ? '' : S.next[0] + '일째에 ' + won(S.goal) + '을 갚아요. ' + (gap(money()) ? '<b>' + won(gap(money())) + ' 더 모아야 해요.</b>' : '<b>다 모았어요.</b>');
const saveNote = () => S.save ? '<div class="note">자동으로 저장돼요. 오래 열지 않으면 브라우저가 지울 수 있어요.</div>' : '';
const deposit = () => S.deposit ? row('가게 보증금', S.last ? (S.left >= 280000 && !S.short ? '모았어요!' : '못 모았어요') : won(280000)) : '';

const views = {
  A: () => {
    const item = (s) => { const own = S.own.includes(s[0]) || bought.has(s[0]), l = lack(s); return '<div class="item"><div><b>' + s[1] + '</b><small>' + s[3] + '</small></div><button class="buy num" data-buy="' + s[0] + '"' + (own || l ? ' disabled' : '') + '>' + (own ? '샀어요' : won(s[2])) + '</button></div>'; };
    return '<div class="head">' + S.day + '일째 마감 정산</div><div class="sheet A"><div class="body"><h2 style="font-size:20px">오늘 장부</h2>'
      + Object.entries(S.sold).map(([k, n]) => row(k + ' 라멘 ' + n + '그릇', won(PRICE[k] * n))).join('') + (S.extra ? row('토핑 추가', won(S.extra)) : '') + Object.entries(S.tips).map(([k, n]) => row(k, won(n))).join('')
      + row('매출', '+' + won(S.sales), 'sum') + row('영업 전에 있던 돈', won(S.before)) + (S.credit ? row('외상 갚기', '-' + won(S.credit), 'minus') : '') + (S.due ? row('빚 갚기', '-' + won(S.paid), 'minus') : '') + row('남은 돈', won(S.left), 'sum') + dueNote() + deposit()
      + '<h3>평판</h3>' + repBar() + why() + row('놓친 손님', S.missed + '명') + (S.waste.length ? row('버린 재료', S.waste.join(', ')) : '')
      + (S.last ? '' : '<h3>내일은 ' + S.sky[0] + '</h3><p>' + S.sky[1] + '</p><h3>레시피와 업그레이드</h3><p style="font-size:14px">' + goalNote() + '<br>내일 재료값 ' + won(S.reserve) + '은 남겨야 살 수 있어요.</p>' + SHOP.map(item).join(''))
      + saveNote() + '<p style="text-align:center"><button class="link" data-restart>오늘을 처음부터</button></p></div><div class="foot">' + (S.last ? '' : row('지금 가진 돈', '<b>' + won(money()) + '</b>')) + '<button class="go" data-go>' + goText() + '</button></div></div>';
  },
  B: () => {
    const pages = [
      () => '<p>오늘 번 돈</p><p class="big num">' + won(S.sales) + '</p>' + row('라멘 ' + Object.values(S.sold).reduce((a, b) => a + b, 0) + '그릇', won(S.food + S.extra)) + row('팁', won(S.tip)) + row('영업 전에 있던 돈', won(S.before)) + (S.credit ? row('외상 갚기', '-' + won(S.credit), 'minus') : '') + (S.due ? row('빚 갚기', '-' + won(S.paid), 'minus') : '') + row('남은 돈', won(S.left), 'sum') + dueNote() + deposit(),
      () => '<p>오늘의 평판</p><div style="font-size:20px">' + repBar() + '</div>' + why() + (S.missed ? '<div class="note">자리가 없어 손님 <b>' + S.missed + '명</b>을 놓쳤어요.</div>' : '') + (S.waste.length ? '<div class="note">시들어서 버렸어요: <b>' + S.waste.join(', ') + '</b></div>' : '') + (S.last ? '' : saveNote()),
      () => {
        const s = SHOP.find((x) => x[0] === picked), l = s ? lack(s) : 0;
        return '<div class="note" style="margin-top:0"><b>내일은 ' + S.sky[0] + '.</b> ' + S.sky[1] + '</div>' + row('가진 돈', '<b>' + won(money()) + '</b>') + '<p style="font-size:13px;margin-bottom:6px">' + goalNote() + '</p>'
          + (s ? '<div class="detail"><b>' + s[1] + '</b><p style="font-size:14px">' + s[3] + '</p>' + row('사고 남는 돈', won(money() - s[2])) + (gap(money() - s[2]) ? row(S.next[0] + '일째까지 모을 돈', won(gap(money() - s[2]))) : '') + '<button class="buy" style="width:100%" data-buy="' + s[0] + '"' + (l ? ' disabled' : '') + '>' + (l ? '내일 재료값 ' + won(S.reserve) + '을 남겨야 해요' : won(s[2]) + '에 사기') + '</button></div>' : '')
          + '<div class="grid">' + SHOP.map((x) => { const own = S.own.includes(x[0]) || bought.has(x[0]); return '<button class="tile num ' + (own ? 'own' : lack(x) ? 'no' : '') + (picked === x[0] ? ' on' : '') + '" data-pick="' + x[0] + '"' + (own ? ' disabled' : '') + '><b>' + x[1] + '</b><span>' + (own ? '샀어요' : won(x[2])) + '</span></button>'; }).join('') + '</div>';
      },
    ].slice(0, S.last ? 2 : 3);
    const end = page === pages.length - 1;
    return '<div class="head">' + S.day + '일째 마감 정산</div><div class="restart"><button data-restart>오늘을 처음부터</button></div><div class="sheet B"><div class="body">' + pages[page]() + '</div><div class="foot"><div class="dots">' + pages.map((_, i) => '<i class="' + (i === page ? 'on' : '') + '"></i>').join('') + '</div><div class="feet">' + (page ? '<button class="back" data-page="-1">이전</button>' : '') + '<button class="go" ' + (end ? 'data-go' : 'data-page="1"') + '>' + (end ? goText() : ['평판 보기', '내일 준비'][page]) + '</button></div></div></div>';
  },
  // 고른 것: B의 세 장 + C의 담기. 12일째는 두 장이고 돈만 보여준다.
  D: () => {
    const fold = (label, sum, items) => '<details><summary class="row"><span>' + label + ' <small>▾</small></span><span class="num">' + sum + '</span></summary>' + items.map(([a, b]) => row(a, won(b), 'sub')).join('') + '</details>';
    const pages = [
      () => '<p>오늘 번 돈</p><p class="big num">' + won(S.sales) + '</p><div class="steps">' + fold('라멘 ' + Object.values(S.sold).reduce((a, b) => a + b, 0) + '그릇', won(S.food + S.extra), [...Object.entries(S.sold).map(([k, n]) => [k + ' 라멘 ' + n + '그릇', PRICE[k] * n]), ...(S.extra ? [['토핑 추가', S.extra]] : [])]) + fold('팁', won(S.tip), Object.entries(S.tips)) + row('영업 전에 있던 돈', won(S.before)) + (S.credit ? row('외상 갚기', '-' + won(S.credit), 'minus') : '') + (S.due ? row('빚 갚기', '-' + won(S.paid), 'minus') : '') + row('남은 돈', won(S.left), 'sum') + (S.last ? '' : dueNote() + (S.day === 8 ? '<div class="note"><b>새 목표: 가게 보증금 280,000원.</b> 12일째에 빚을 다 갚고 이만큼 남기면 골목에 작은 가게를 얻어요.</div>' : '')) + '</div>',
      () => '<p>오늘의 평판</p><div style="font-size:20px">' + repBar() + '</div>' + why() + (S.missed ? '<div class="note">자리가 없어 손님 <b>' + S.missed + '명</b>을 놓쳤어요.</div>' : '') + (S.waste.length && !S.last ? '<div class="note">시들어서 버렸어요: <b>' + S.waste.join(', ') + '</b></div>' : '') + saveNote(),
      () => {
        const s = SHOP.find((x) => x[0] === picked);
        return '<div class="note" style="margin-top:0"><b>내일은 ' + S.sky[0] + '.</b> ' + S.sky[1] + '</div><p style="font-size:14px;min-height:40px;margin-bottom:6px">' + (s ? '<b>' + s[1] + '</b> ' + s[3] + (!bought.has(s[0]) && lack(s) ? ' <b class="minus">' + won(lack(s)) + ' 모자라요</b>' : '') : '내일부터 쓸 것을 고르세요. 내일 재료값 ' + won(S.reserve) + '은 남겨 둬요.') + '</p><div class="grid">'
          + SHOP.map((x) => { const own = S.own.includes(x[0]), on = bought.has(x[0]); return '<button class="tile num ' + (own ? 'own' : !on && lack(x) ? 'no' : '') + (on ? ' on' : '') + '" data-toggle="' + x[0] + '"' + (own ? ' disabled' : '') + '><b>' + (on ? '✓ ' : '') + x[1] + '</b><span>' + (own ? '샀어요' : won(x[2])) + '</span></button>'; }).join('') + '</div>';
      },
    ].slice(0, S.last ? 2 : 3);
    const end = page === pages.length - 1;
    return '<div class="head">' + S.day + '일째 마감 정산</div><div class="restart"><button data-restart>오늘을 처음부터</button></div><div class="sheet B D"><div class="body">' + pages[page]() + '</div><div class="foot">' + (page === 2 ? '<div class="row" style="padding:0"><span>' + (bought.size ? '사고 남는 돈' : '가진 돈') + '</span><b class="num" style="font-size:18px">' + won(money()) + '</b></div><p style="font-size:13px;margin-bottom:6px">' + goalNote() + '</p>' : '<div class="dots">' + pages.map((_, i) => '<i class="' + (i === page ? 'on' : '') + '"></i>').join('') + '</div>') + '<div class="feet">' + (page ? '<button class="back" data-page="-1">이전</button>' : '') + '<button class="go" ' + (end ? 'data-go' : 'data-page="1"') + '>' + (end ? (bought.size ? bought.size + '개 사고 ' : '') + goText() : ['평판 보기', '내일 준비'][page]) + '</button></div></div></div>';
  },
  C: () => {
    const tile = (x) => { const own = S.own.includes(x[0]), on = bought.has(x[0]); return '<button class="tile num ' + (own ? 'own' : !on && lack(x) ? 'no' : '') + (on ? ' on' : '') + '" data-toggle="' + x[0] + '"' + (own ? ' disabled' : '') + '><b>' + (on ? '✓ ' : '') + x[1] + '</b><span>' + (own ? '샀어요' : won(x[2])) + '</span></button>'; };
    const s = SHOP.find((x) => x[0] === picked);
    const pops = { money: () => '<h2 style="font-size:18px">오늘 번 돈</h2>' + Object.entries(S.sold).map(([k, n]) => row(k + ' 라멘 ' + n + '그릇', won(PRICE[k] * n))).join('') + (S.extra ? row('토핑 추가', won(S.extra)) : '') + Object.entries(S.tips).map(([k, n]) => row(k, won(n))).join('') + (S.credit ? row('외상 갚기', '-' + won(S.credit), 'minus') : '') + (S.due ? row('빚 갚기', '-' + won(S.paid), 'minus') : '') + row('남은 돈', won(S.left), 'sum'), rep: () => '<h2 style="font-size:18px">평판</h2>' + repBar() + why(), etc: () => '<h2 style="font-size:18px">놓치고 버린 것</h2>' + row('놓친 손님', S.missed + '명') + row('버린 재료', S.waste.join(', ') || '없음') };
    return '<div class="head">' + S.day + '일째 마감 정산</div><div class="restart"><button data-restart>오늘을 처음부터</button></div><div class="sheet C"><div class="body"><div class="chips"><button class="chip" data-pop="money">번 돈<b class="num">' + S.sales.toLocaleString('ko-KR') + '</b></button><button class="chip" data-pop="rep">평판 ' + (S.delta < 0 ? '▼' : '▲') + '<b>' + TIERS[S.t1][0] + '</b></button><button class="chip" data-pop="etc">놓친 손님<b>' + S.missed + '명</b></button></div>' + dueNote()
      + (S.last ? row('남은 돈', won(S.left), 'sum') + deposit() : '<div class="sky">내일은<b>' + S.sky[0] + '</b><br>' + S.sky[1] + '</div><h3>내일부터 쓸 것을 고르세요</h3><p style="font-size:13px;min-height:36px">' + (s ? '<b>' + s[1] + '</b> ' + s[3] + (!bought.has(s[0]) && lack(s) ? ' <b class="minus">' + won(lack(s)) + ' 모자라요</b>' : '') : '누르면 담고, 다시 누르면 빼요. 내일 재료값 ' + won(S.reserve) + '은 남겨요.') + '</p><div class="grid">' + SHOP.map(tile).join('') + '</div>')
      + saveNote() + '</div><div class="foot">' + (S.last ? '' : '<div class="money"><span>사고 남는 돈<br>' + goalNote() + '</span><b class="num">' + won(money()) + '</b></div>') + '<button class="go" data-go>' + (bought.size ? bought.size + '개 사고 ' : '') + goText() + '</button></div></div>' + (pop ? '<div class="pop" data-pop=""><div>' + pops[pop]() + '<button class="go" data-pop="" style="margin-top:12px">닫기</button></div></div>' : '');
  },
};

let anim = 0;
async function moveRep() {
  const id = ++anim, wait = (ms) => new Promise((r) => setTimeout(r, ms)), f = $('#fill'); if (!f) return;
  const to = (w, ms) => { f.style.transition = 'width ' + ms + 'ms ease-out'; f.style.width = w + '%'; };
  const up = S.t1 > S.t0; await wait(350); if (id !== anim) return;
  if (S.t1 !== S.t0) { to(up ? 100 : 0, 600); await wait(650); if (id !== anim) return; f.style.transition = 'none'; f.style.width = (up ? 0 : 100) + '%'; $('#tier').textContent = TIERS[S.t1][0]; await wait(30); if (id !== anim) return; }
  to(pct(S.repTo), 600);
  const n = $('#tierNote'); if (n) n.innerHTML = S.last ? '' : S.t1 !== S.t0 ? '<b>' + (up ? '한 단계 올랐어요.' : '한 단계 내려갔어요.') + '</b> 내일부터 손님이 ' + (up ? '더' : '덜') + ' 와요.' : S.t1 < 4 ? '막대가 차면 ' + TIERS[S.t1 + 1][0] + '이 돼요.' : '';
}
function draw(fresh) {
  const old = $('.body')?.scrollTop ?? 0;
  ui.innerHTML = views[variant](); $('.body').scrollTop = fresh ? 0 : old;
  if (fresh) moveRep(); else { const f = $('#fill'); if (f) { f.style.width = pct(S.repTo) + '%'; $('#tier').textContent = TIERS[S.t1][0]; } }
  aim(); drawBar();
}
ui.addEventListener('click', (e) => {
  $('.steps')?.classList.add('skip');
  const b = e.target.closest('button, .pop'); if (!b || b.disabled) return;
  if (b.classList.contains('pop') && e.target !== b) return;
  const d = b.dataset; clock.taps++;
  if ('go' in d) { clock.end = performance.now(); results[variant + ' ' + S.day + '일째'] = ((clock.end - clock.t) / 1000).toFixed(0) + '초, ' + clock.taps + '번'; ui.innerHTML = '<div class="pop"><div><h2 style="font-size:18px">' + (S.last ? '엔딩이 시작돼요' : S.day + 1 + '일째 낮 준비로 넘어가요') + '</h2><p style="margin:8px 0">[시제품] 걸린 시간과 누른 횟수</p>' + Object.entries(results).map(([k, v]) => row(k, v)).join('') + '<button class="go" data-again style="margin-top:12px">이 날을 다시 보기</button></div></div>'; drawBar(); return; }
  if ('again' in d) return start();
  if ('restart' in d) { alert('[시제품] 확인한 뒤 그날 아침으로 돌아가요.'); return; }
  if (d.page) { page += +d.page; picked = null; return draw(true); }
  if ('pop' in d) { pop = d.pop || null; return draw(pop === 'rep'); }
  if (d.pick) { picked = picked === d.pick ? null : d.pick; draw(); if (picked) $('.body').scrollTop = 0; return; }
  if (d.buy) { bought.add(d.buy); picked = null; return draw(); }
  if (d.toggle) { picked = d.toggle; const s = SHOP.find((x) => x[0] === d.toggle); if (bought.has(d.toggle)) bought.delete(d.toggle); else if (!lack(s)) bought.add(d.toggle); return draw(); }
});

/* ---------- 정면 시점. 화면에 가리지 않는 곳에 포차를 맞춘다 ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0c14);
const pocha = await loadPocha();
const ground = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 1 })); ground.rotation.x = -Math.PI / 2;
scene.add(new THREE.HemisphereLight(0xffe9d2, 0x5a5468, 0.6), ground, pocha.root);
function aim() {
  const W = frame.clientWidth, H = frame.clientHeight, tall = H > W, top = { A: 0.24, B: 0.4, C: 0.12, D: 0.4 }[variant] - ('BD'.includes(variant) && page === 2 ? 0.28 : 0);
  frame.classList.toggle('tall', tall); frame.classList.toggle('wide', !tall); frame.style.setProperty('--top', top * 100 + '%');
  const w = tall ? W : W * 0.42, h = tall ? H * top : H, cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 60);
  const d = Math.max(1.35, 1.35 / (w / h)) / Math.tan(Math.PI / 12); cam.position.set(-0.32 * d, 1.1 + 0.2 * d, 0.93 * d); cam.lookAt(0, 1.05, 0);
  cam.setViewOffset(w, h, 0, 0, W, H); cam.updateProjectionMatrix();
  pocha.setGlow(S.due && !S.short ? 0.8 : 0.35);
  renderer.setSize(W, H, false); renderer.render(scene, cam);
}

function drawBar() {
  const b = (label, on, f, cls = '') => { const n = document.createElement('button'); n.textContent = label; n.className = cls + (on ? ' on' : ''); n.onclick = f; return n; };
  const label = document.createElement('span'); label.textContent = variant + ' ' + NAMES[variant];
  const sel = document.createElement('select'); for (const [k, c] of Object.entries(CASES)) sel.add(new Option(c.name, k, false, k === key)); sel.onchange = () => { key = sel.value; save(); start(); };
  bar.replaceChildren(b('←', false, () => flip(-1)), label, b('→', false, () => flip(1)), sel, b('다시', false, start), ...[['full', '꽉 찬 화면'], ['tall', '폰 세로'], ['wide', '폰 가로']].map(([k, t]) => b(t, size === k, () => { size = k; save(); layout(); }, 'pc')));
}
const save = () => { q.set('variant', variant); q.set('case', key); q.set('size', size); history.replaceState(null, '', '?' + q); };
function flip(n) { variant = 'ABCD'[('ABCD'.indexOf(variant) + n + 4) % 4]; save(); start(); }
function layout() { const p = { full: null, tall: [390, 664], wide: [750, 342] }[size]; frame.classList.toggle('phone', !!p); frame.style.width = p ? p[0] + 'px' : ''; frame.style.height = p ? p[1] + 'px' : ''; aim(); drawBar(); }
addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') flip(-1); if (e.key === 'ArrowRight') flip(1); });
addEventListener('resize', layout);
start(); layout();
document.title = '[시제품] 준비됨';
