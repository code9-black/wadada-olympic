import { chromium } from 'playwright';
const play=(p,gap)=>{let on=true,s=0;(async()=>{while(on){await p.keyboard.press(s++%2?'ArrowRight':'ArrowLeft').catch(()=>{on=false});await sleep(gap*(.92+Math.random()*.16))}})();return()=>{on=false}},sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOCAL=process.argv[2]==='local';
const LIVE=false,U=process.argv[3];
const VP=[[1280,720],[390,780],[780,360],[1180,820],[1366,768],[820,1180],[390,780],[780,360],[1366,768],[1180,820]], names=['선생님반','별이','하늘','콩이','달님','바다','구름','토리','초코','보리'];
const args=LIVE?['--proxy-server='+process.env.HTTPS_PROXY,'--proxy-bypass-list=127.0.0.1']:[], bs=await Promise.all([0,1].map(()=>chromium.launch({args}))), P=[];
if(LOCAL){const k={};names.forEach((n,i)=>k[i+1]={n,l:'0'+i%6+'01110',ok:true,c:i+1});0}
const mk=async(i,hash='')=>{const [width,height]=VP[i],c=await bs[i%2].newContext({viewport:{width,height}});await c.addInitScript(([n,l])=>{localStorage['wadada.v1']??=JSON.stringify({nick:n,look:l,sound:false});let n2=0;const f=()=>{n2++;requestAnimationFrame(f)};requestAnimationFrame(f);window.__f=()=>n2},[names[i],{hair:i%6,col:i%6,acc:i%7}]);
 if(LOCAL)await c.addInitScript(i=>{localStorage['wadada.class']??=JSON.stringify({code:'44445555',kid:{id:String(i+1),at:i+1},keys:{},board:null,wait:[]})},i);const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(String(e)));await p.goto(U+hash);await sleep(4000);P[i]=p;return p};
const A=await mk(0);await A.screenshot({path:'shots/T0.png'});await A.mouse.click(180,540);await sleep(900);await A.screenshot({path:'shots/T1.png'});await A.mouse.click(300,400);
for(let n=0;n<60&&!A.url().includes('room=');n++)await sleep(250);const hash='#'+A.url().split('#')[1];console.log(hash);if(!hash.includes('room')){await A.screenshot({path:'shots/ten_fail.png'});process.exit(1)}
await Promise.all(names.slice(1).map(async(_,k)=>{const p=await mk(k+1,hash);await p.keyboard.press('Enter');if(LOCAL){await sleep(700);await p.keyboard.press('Enter')}}));await sleep(3500);
await Promise.all(P.map((p,i)=>p.screenshot({path:`shots/L${i}.png`})));
const M=async()=>{const j=await (await fetch('http://127.0.0.1:8099/pc/state')).json();return [j.sent,j.puts,j.playing]};const m0=await M();
for(const round of [1]){
 const f0=await Promise.all(P.map(p=>p.evaluate(()=>__f())));const t0=Date.now();
 await A.keyboard.press('Enter');await sleep(6100);const st=P.map((p,i)=>play(p,215+i*8));await sleep(4000);
 if(round===1)await Promise.all(P.map((p,i)=>p.screenshot({path:`shots/R${i}.png`})));
 await sleep(22000);st.forEach(f=>f());const f1=await Promise.all(P.map(p=>p.evaluate(()=>__f())));console.log('fps',f1.map((f,i)=>Math.round((f-f0[i])/((Date.now()-t0)/1000))).join(' '));
 await sleep(800);await Promise.all(P.map((p,i)=>p.screenshot({path:`shots/E${round}_${i}.png`})));
}
const m1=await M();console.log('bytes',m1[0]-m0[0],'writes',m1[1]-m0[1],'conns',m1[2]);
console.log('errors',P.map(p=>p.errs.length).join(''));await Promise.all(bs.map(b=>b.close()));
