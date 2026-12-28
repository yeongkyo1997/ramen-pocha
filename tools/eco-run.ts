import {many,SK,P} from './economy-prototype.ts';
const cfgs=JSON.parse(await Bun.stdin.text()); const base=structuredClone(P);
for (const c of cfgs){ Object.assign(P,structuredClone(base)); for(const [k,v] of Object.entries(c.p??{})) (P as any)[k]= v&&typeof v==='object'&&!Array.isArray(v)?{...(P as any)[k],...(v as any)}:v;
 console.log('## '+c.name);
 for (const [k,skill] of Object.entries(SK)) { if(c.only&&!c.only.includes(k))continue; const m=many({skill,buy:'balanced',...(c.o??{})},c.n??300); const r=(x:number)=>Math.round(x*100)/100;
 console.log(k.padEnd(4),'clear',r(m.clear),'shop',r(m.shop),'paid',r(m.paid),'items',r(m.items),'net',Math.round(m.money/1000),'['+Math.round(m.p10/1000)+','+Math.round(m.p90/1000)+']','in',Math.round((m.sales+m.tips)/1000),'tips',Math.round(m.tips/1000),'cost',Math.round(m.cost/1000),'N',r(m.N),'best%',r(m.best/m.served),'poor%',r(m.poor/m.served),'left',r(m.left),'miss',r(m.missed),'ot',m.ot.map(r).join('/'),'credit',r(m.credit));
 if(c.days) for(const g of ['N','served','rep','money','cost','missed']) console.log('   ',g.padEnd(7),Array.from({length:12},(_,d)=>{const v=m.rs.reduce((a,x)=>a+(x.log[d] as any)[g],0)/m.rs.length; return g==='money'||g==='cost'?Math.round(v/1000)+'k':Math.round(v*10)/10}).join(' '));
 }}
