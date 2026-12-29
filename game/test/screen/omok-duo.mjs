// 오목 함께하기: node omok-duo.mjs <이름> <화면 수> <계획> . 계획: reload(둘째가 새로 고침) close(셋째가 창을 닫음) watch(방장이 구경) quit(둘째가 그만하기) off(둘째의 인터넷이 끊겼다 돌아옴). PUBLIC_PROBE=1로 만든 판이 필요하다
import { createRequire } from 'module'; const { chromium } = createRequire('/opt/node-tools/')('playwright'); const [,,tag,cnt,plan='']=process.argv,N=+cnt,U=process.env.U??'http://127.0.0.1:8099/',sleep=ms=>new Promise(r=>setTimeout(r,ms)),has=s=>plan.includes(s);
const VP=[[1280,720],[780,360],[390,780],[1180,820],[1366,768],[820,1180],[390,780],[780,360],[1366,768],[1180,820]],names=['선생님','별이','하늘','콩이','달님','바다','구름','토리','초코','보리'];
const b=await chromium.launch({args:['--proxy-server='+process.env.HTTPS_PROXY,'--proxy-bypass-list=127.0.0.1']}),P=[];
const mk=async(i,hash='')=>{const [width,height]=VP[i],c=await b.newContext({viewport:{width,height}});await c.addInitScript(([n,l])=>{localStorage['wadada.v1']??=JSON.stringify({nick:n,look:l,sound:false})},[names[i],{hair:i%6,col:i%6,acc:i%7}]);const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(String(e)));await p.goto((i&&process.env.U2||U)+hash);await sleep(400);P[i]=p;return p};
const snap=k=>Promise.all(P.map((p,i)=>p&&p.screenshot({path:`/tmp/e2e/${tag}_${k}${i}.png`}).catch(()=>{}))),state=()=>Promise.all(P.map(p=>p.evaluate(()=>window.__omok?.()).catch(()=>null)));
const A=await mk(0);await A.mouse.click(180,540);await sleep(700);await A.mouse.click(300,400);for(let n=0;n<60&&!A.url().includes('room=');n++)await sleep(250);const hash='#'+A.url().split('#')[1];await sleep(600);
await A.mouse.click(895,48);await sleep(600);{const W=860.2,H=483.9,cols=5,cw=Math.min((W-40-72)/5,330),y0=H*.24,ch=(H-y0-24-18)/2,x0=(W-cw*5-72)/2;await A.mouse.click((x0+3*(cw+18)+cw/2)*1.488,(y0+ch+18+ch/2)*1.488)}await sleep(600);
if(process.env.RENJU){await A.mouse.click(895,118);await sleep(500)}
await Promise.all(names.slice(1,N).map(async(_,k)=>{const p=await mk(k+1,hash);await p.keyboard.press('Enter')}));await sleep(+(process.env.JOIN??6000));if(has('watch'))await A.mouse.click(545,665);await sleep(600);await snap('L');await A.keyboard.press('Enter');
const t0=Date.now(),sec=()=>(Date.now()-t0)/1000;let on=true;const bot=async(p)=>{while(on){await p.evaluate(()=>window.__omokPlay?.()).catch(()=>{});await sleep(600+Math.random()*500)}};P.forEach((p,i)=>{if(!(i===0&&has('watch')))bot(p)});await sleep(5000);await snap('I');
const until=async s=>sleep(Math.max(0,s*1000-(Date.now()-t0)));await until(14);await snap('a');
if(has('reload')){await P[1].reload();await sleep(500);await P[1].keyboard.press('Enter');await sleep(3500);await snap('r');console.log(tag,'새로 고침 뒤',JSON.stringify(await state()))}
if(has('off')){await P[1].context().setOffline(true);await sleep(9000);await snap('o');await P[1].context().setOffline(false)}
if(has('quit')){await P[1].keyboard.press('Escape');await sleep(300);await snap('q');await P[1].evaluate(()=>window.__omokQuit?.())}
if(has('close')){await P[2].context().close();P.splice(2,1);await sleep(9000);await snap('w')}
await until(+(process.env.SECS??45));on=false;await sleep(1500);const s=await state();s.forEach((x,i)=>console.log(tag,i,sec().toFixed(0)+'초',JSON.stringify(x)));await snap('E');await A.keyboard.press('Enter');await sleep(7500);await snap('F');console.log(tag,'다시 시작',JSON.stringify((await state()).map(x=>x?.n)));
console.log(tag,'errors',P.map(p=>p.errs.length).join(' '),P.flatMap(p=>p.errs)[0]??'');await b.close();
