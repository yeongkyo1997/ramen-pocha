// 시제품: 버리는 코드. 소리와 음악 티켓(#25)에 답하려고 만들었다.
const COUNT={"noodle-in":2,"shake":3,"noodle-bowl":2,"topping-pa":3,"topping-egg":2,"topping-chashu":2,"serve":3,"trash":2,"chop-good":4,"chop-bad":3,"slice-good":3,"slice-bad":2,"egg-tap":3,"egg-peel":4,"egg-bad":2,"bones":2,"coin":3,"tap":2,"page":3,"stamp":2,"seat":2,"slurp":2,"huff":2,"drum-table":2,"lantern-on":2,"lantern-off":2,"shutter":2,"L-boil":1,"L-pour":1,"L-alley-day":1,"L-alley-night":1,"L-rain":1,"L-wind":1,"L-festival":1};
const MUSIC=['day','night','night-quiet','closing','festival'];
const st={phase:'밤 영업',day:'평범한 날',night:'비트 있는 로파이',src:'생성한 소리',judge:'재질 + 짧은 음',music:'켬',sfx:'켬'};
const OPT={phase:['낮 준비','밤 영업','마감 정산'],day:['평범한 날','비','한파','축제'],night:['비트 있는 로파이','조용한 로파이','골목 소리만'],src:['생성한 소리','코드로 합성'],judge:['재질만','재질 + 짧은 음'],music:['켬','끔'],sfx:['켬','끔']};
const NAME={phase:'때',day:'날',night:'밤 음악',src:'효과음',judge:'잘함/못함',music:'음악',sfx:'효과음 켜기'};
const $=s=>document.querySelector(s);let ac,mBus,sBus,aBus,buf={},loops={},turn={};
const sw=$('#sw');for(const k in OPT){const r=document.createElement('div');r.className='row';r.innerHTML='<b>'+NAME[k]+'</b>';for(const o of OPT[k]){const b=document.createElement('button');b.textContent=o;b.onclick=()=>{st[k]=o;draw()};b.dataset.k=k;b.dataset.o=o;r.append(b)}sw.append(r)}
function draw(){document.querySelectorAll('[data-k]').forEach(b=>b.classList.toggle('on',st[b.dataset.k]===b.dataset.o));if(ac)mix()}
draw();
async function load(n,u){try{const r=await fetch(u);if(!r.ok)throw 0;buf[n]=await ac.decodeAudioData(await r.arrayBuffer())}catch{console.warn('없음',u)}}
$('#start button').onclick=async e=>{e.target.textContent='불러오는 중';ac=new (window.AudioContext||webkitAudioContext)();await ac.resume();
 const lim=ac.createDynamicsCompressor();lim.connect(ac.destination);const bus=()=>{const g=ac.createGain();g.connect(lim);return g};mBus=bus();sBus=bus();aBus=bus();
 const j=[];for(const n in COUNT)for(let i=0;i<COUNT[n];i++)j.push(load(n+'_'+i,'gen/'+n+'_'+i+'.mp3'));for(const m of MUSIC)j.push(load('M-'+m,'music/'+m+'.mp3'));await Promise.all(j);
 for(const n of Object.keys(buf).filter(x=>/^(M|L)-/.test(x))){const s=ac.createBufferSource();s.buffer=buf[n];s.loop=true;const g=ac.createGain();g.gain.value=0;s.connect(g);g.connect(n[0]==='M'?mBus:aBus);s.start();loops[n.replace(/_0$/,'')]=g}
 $('#start').remove();mix()};
function want(){const w={},night=st.phase==='밤 영업',fest=st.day==='축제';
 if(st.phase==='낮 준비')w['M-day']=.5;if(st.phase==='마감 정산')w['M-closing']=.5;
 if(night&&st.night!=='골목 소리만')w['M-'+(st.night==='조용한 로파이'?'night-quiet':fest?'festival':'night')]=.45;
 w[st.phase==='낮 준비'?'L-alley-day':'L-alley-night']=st.day==='비'?.15:.5;
 if(st.day==='비')w['L-rain']=.6;if(st.day==='한파')w['L-wind']=.5;if(fest)w['L-festival']=.5;if(night)w['L-boil']=.18;return w}
function mix(){const w=want(),t=ac.currentTime;for(const n in loops)if(n!=='L-pour')loops[n].gain.setTargetAtTime(w[n]||0,t,.4);
 mBus.gain.setTargetAtTime(st.music==='켬'?1:0,t,.1);sBus.gain.setTargetAtTime(st.sfx==='켬'?1:0,t,.05);aBus.gain.setTargetAtTime(st.sfx==='켬'?1:0,t,.1);
 $('#state').textContent='지금 나는 소리: '+Object.keys(w).filter(n=>loops[n]&&(n[0]==='M'?st.music:st.sfx)==='켬').join(', ')}
// ---- 합성
const noise=(()=>{let b;return()=>{if(!b){b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}return b}})();
function N(f,q,dur,v,at=0,type='bandpass',f2){const t=ac.currentTime+at,s=ac.createBufferSource();s.buffer=noise();const b=ac.createBiquadFilter();b.type=type;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+dur);b.Q.value=q;const g=ac.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(b).connect(g).connect(sBus);s.start(t,Math.random());s.stop(t+dur)}
function T(f,dur,v,at=0,type='sine',f2){const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(sBus);o.start(t);o.stop(t+dur)}
const plop=(f,at=0)=>{T(f,.12,.4,at,'sine',f*2.2);N(1200,1,.1,.2,at)};
const SY={'noodle-in':()=>{plop(180);plop(260,.07);N(900,.7,.5,.3,.05)},shake:()=>{N(3500,1,.12,.5);for(let i=0;i<5;i++)T(1400+Math.random()*900,.05,.08,.08+i*.04)},'noodle-bowl':()=>{N(700,1,.15,.5);T(150,.1,.3)},
'topping-pa':()=>{for(let i=0;i<5;i++)N(5000,2,.04,.25,i*.03)},'topping-egg':()=>plop(240),'topping-chashu':()=>{N(600,1,.12,.6);T(120,.1,.3)},serve:()=>{T(170,.12,.7,0,'triangle');T(1900,.25,.12);N(900,1,.05,.4)},trash:()=>{N(1500,.5,.6,.5,0,'bandpass',400);plop(160,.1)},
'chop-good':()=>{N(4000,1,.03,.7);T(320,.06,.6,0,'triangle',180)},'chop-bad':()=>{N(500,1,.1,.5);T(110,.14,.6,0,'triangle',70)},'slice-good':()=>N(2500,1.5,.35,.45,0,'bandpass',5000),'slice-bad':()=>{for(let i=0;i<4;i++)N(1100,2,.09,.5,i*.11)},
'egg-tap':()=>{T(900,.04,.4,0,'triangle');N(4500,2,.04,.4)},'egg-peel':()=>{for(let i=0;i<4;i++)N(4200,4,.025,.4,i*.045+Math.random()*.02)},'egg-bad':()=>N(500,2,.25,.6,0,'bandpass',250),bones:()=>{T(210,.2,.5,0,'triangle');T(160,.25,.5,.1,'triangle');N(900,.7,.5,.4,.12)},
coin:()=>{T(2100,.25,.2);T(2800,.3,.2,.06);T(3300,.25,.12,.12)},tap:()=>T(620,.05,.35,0,'triangle',480),page:()=>N(3000,.7,.28,.35,0,'bandpass',6000),stamp:()=>{T(110,.15,.8);N(500,1,.07,.5)},seat:()=>N(700,5,.25,.4,0,'bandpass',950),slurp:()=>N(500,5,.5,.6,0,'bandpass',2600),huff:()=>N(900,1,.22,.5,0,'bandpass',450),
'drum-table':()=>{for(let i=0;i<4;i++)T(230,.06,.4,i*.09,'triangle')},'lantern-on':()=>{N(3000,2,.02,.5);T(120,.6,.12,.03)},'lantern-off':()=>N(2200,2,.025,.5),shutter:()=>{for(let i=0;i<22;i++)N(1800+i*40,3,.06,.35,i*.07)}};
function play(n,v=1){if(!ac)return;if(st.src==='코드로 합성')return SY[n]&&SY[n]();const c=COUNT[n],i=turn[n]=((turn[n]??-1)+1)%c,b=buf[n+'_'+i];if(!b)return;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.playbackRate.value=.97+Math.random()*.06;g.gain.value=v;s.connect(g).connect(sBus);s.start()}
function chime(ok){if(st.judge==='재질만')return;if(ok){T(784,.18,.16,.05,'triangle');T(1175,.3,.16,.13,'triangle')}else{T(247,.16,.22,.05,'triangle');T(196,.26,.22,.15,'triangle')}}
let sayT;function say(x,ok){const e=$('#say');e.textContent=x;e.className=ok?'good':'bad';clearTimeout(sayT);sayT=setTimeout(()=>e.textContent='',1300)}
function judged(x,ok){say(x,ok);chime(ok)}
document.querySelectorAll('[data-p]').forEach(b=>b.onpointerdown=()=>play(b.dataset.p));
document.querySelectorAll('[data-j]').forEach(b=>b.onpointerdown=()=>prep(...b.dataset.j.split(',')));
function prep(k,ok){ok=+ok;play({chop:['chop-bad','chop-good'],slice:['slice-bad','slice-good'],egg:['egg-bad','egg-peel']}[k][ok]);if(k!=='chop')judged(ok?'깔끔해요!':'앗, 삐뚤어요',ok);else if(!ok)judged('두께가 달라요',0)}
$('#chop5').onpointerdown=()=>{for(let i=0;i<5;i++)setTimeout(()=>{play('chop-good');if(i===4)judged('고르게 썰었어요!',1)},i*230)};
$('#tip').onpointerdown=()=>{play('coin');setTimeout(()=>play('coin'),160);chime(1)};
// ---- 한 그릇 (눈금은 늘 보인다)
let cook=null,hold=null,bowl={};
$('#noodle').onpointerdown=()=>{cook=performance.now();play('noodle-in');$('#shake').disabled=false};
const holdOn=(id,k)=>{const b=$(id);b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);hold={k,t:performance.now(),v:0,last:0};if(k==='pour'){if(st.src==='코드로 합성')hold.syn=1;else loops['L-pour']?.gain.setTargetAtTime(.9,ac.currentTime,.03)}};b.onpointerup=b.onpointercancel=()=>{if(hold?.k===k)release()}};
holdOn('#shake','shake');holdOn('#pour','pour');
function release(){const h=hold;hold=null;if(h.k==='pour'){loops['L-pour']?.gain.setTargetAtTime(0,ac.currentTime,.05);const ok=h.v>=.7&&h.v<=.84;if(h.v>.84)play('trash',.5);judged(h.v<.7?'육수가 모자라요':ok?'딱 좋아요!':'넘쳤어요',ok)}
 else{const w=h.v>=.45&&h.v<=.75,c=(performance.now()-cook)/10000*.66,n=c>=.66&&c<=.86;play('noodle-bowl');judged(!n?(c<.66?'덜 익었어요':'면이 불었어요'):w?'탱글탱글!':h.v<.45?'물이 많아요':'면이 식었어요',n&&w);cook=null;$('#shake').disabled=true}}
$('#serve').onpointerdown=()=>{play('serve');setTimeout(()=>{play('slurp');say('최고예요!',1);chime(1)},450);setTimeout(()=>play('coin'),1500)};
$('#dump').onpointerdown=()=>play('trash');
requestAnimationFrame(function f(now){if(cook)$('#gn').style.width=Math.min(100,(now-cook)/10000*66)+'%';else $('#gn').style.width=0;
 if(hold){hold.v=Math.min(1,(now-hold.t)/(hold.k==='pour'?2000:2270));$(hold.k==='pour'?'#gp':'#gs').style.width=hold.v*100+'%';if(hold.k==='shake'&&now-hold.last>330){hold.last=now;play('shake',1-hold.v*.7)}if(hold.syn&&now-hold.last>90){hold.last=now;N(500+hold.v*1400,2,.2,.35)}}
 requestAnimationFrame(f)});
