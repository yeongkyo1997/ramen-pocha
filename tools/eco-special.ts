import {many,SK,P} from './economy-prototype.ts';
const c=JSON.parse(await Bun.stdin.text())[0]; Object.assign(P,c.p); const K=(x:number)=>Math.round(x/1000)+'k';
const days=(e:any)=>Array.from({length:12},(_,i)=>i===6?e:'none') as any; const g=[[1,'tonkotsu'],[1,'chashu'],[1,'modum'],...(c.stove?[[1,'stove']]:[])] as any;
for(const k of ['avg','good'] as const){const o={skill:SK[k],buy:'never' as const,give:g}; const m=(x:any)=>many({...o,...x},400).money; const b=m({days:days('none')});
console.log(c.name,k,c.ev.map((e:any)=>e+' 무심 '+K(m({days:days(e),careless:true})-b)+' 평소 '+K(m({days:days(e)})-b)+' 대비 '+K(m({days:days(e),prepare:true})-b)).join(' | '))}
