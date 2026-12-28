import {many,SK,P,RECIPES,UPS} from './economy-prototype.ts';
const cfgs=JSON.parse(await Bun.stdin.text()); const base=structuredClone(P);
for(const c of cfgs){Object.assign(P,structuredClone(base)); for(const [k,v] of Object.entries(c.p??{})) (P as any)[k]= v&&typeof v==='object'&&!Array.isArray(v)?{...(P as any)[k],...(v as any)}:v;
console.log('## '+c.name);
for(const [k,skill] of Object.entries(SK)){const pre=(c.pre??[]).map((x:any)=>[1,x]); const g=(gv:any[])=>many({skill,buy:'never',give:[...pre,...gv]},150).money; const b=g([]);
 console.log(k,'base',Math.round(b/1000),...[2,5].map(d=>'| '+d+'일째: '+[...RECIPES,...UPS].filter(x=>!(c.pre??[]).includes(x)).map(it=>it+' '+Math.round((g([[d,it]])-b)/1000)).join(' ')));}}
