import {many} from './economy-prototype.ts';
const days=(e:any)=>Array.from({length:12},(_,i)=>i===6?e:'none') as any, g=[[1,'tonkotsu'],[1,'chashu'],[1,'modum'],[1,'negi']] as any;
for(const s of [.2,.5,.8]) for(const e of ['none','fest']){const m=many({skill:s,buy:'never',give:g,days:days(e)},400,500001);const a=(k:string)=>(m.rs.reduce((x,c)=>x+(c.log[6] as any)[k],0)/400).toFixed(1);console.log(s,e,'손님',a('N'),'판 그릇',a('served'),'놓침',a('missed'),'남은 면',a('unsold'),'버린 재료',a('wasted'))}
