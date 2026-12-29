// 잠깐 멈춤 버튼 시험: 종목마다 멈춤 → 그대로인지 → 계속하기 → 이어지는지 → 나가기. node stop.mjs
import { createRequire } from 'module'; const { chromium } = createRequire('/opt/node-tools/')('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms)),b=await chromium.launch({args:['--no-proxy-server']});let bad=0;const ok=(n,v)=>{if(!v)bad++;console.log(v?'통과':'실패',n)};
const vp=[[1280,800],[390,780],[780,360]],ids=['run','swim','archery','bar','jump','javelin','fence','tkd','omok'],jobs=ids.map((s,i)=>[s,vp[i%3]]).concat([['run',vp[1]],['run',vp[2]]]);
const run=async()=>{for(let j;j=jobs.shift();){const [s,[w,h]]=j,n=s+' '+w,c=await b.newContext({viewport:{width:w,height:h},hasTouch:true}),errs=[];await c.addInitScript(s=>{localStorage['wadada.v2']??=JSON.stringify({nick:'별이',look:{hair:1,col:2,acc:0},sound:false,sport:s,ev:{}})},s);const p=await c.newPage();p.on('pageerror',e=>errs.push(String(e)));const shot=async k=>{const f=`/tmp/e2e/stop_${s}_${w}_${k}.png`;return (await p.screenshot({path:f})).toString('base64')};
await p.goto('http://127.0.0.1:8099/');await sleep(700);for(let i=0;i<3;i++){await p.keyboard.press('Enter');await sleep(500)}await sleep(2600);
const z=1,px=Math.min(28,Math.max(18,w*.026)),x=w-32,y=8+px+12+28+(h>w?12:0),mw=Math.min(400,w-28),mx=(w-mw)/2,my=(h-186)/2,bw=(mw-46)/2,go=[mx+28+bw*1.5,my+137],out=[mx+18+bw/2,my+137];
await shot('a');if(s==='omok'){ok(n+' 오류 없음',!errs.length);await c.close();continue}
await p.touchscreen.tap(x,y);await sleep(500);const s1=await shot('b');await sleep(900);const s2=await shot('b');ok(n+' 멈춘 동안 화면이 그대로',s1===s2);
await p.touchscreen.tap(w*.1,h*.9);await sleep(200);ok(n+' 바깥을 눌러도 그대로',await shot('b')===s1);
await p.touchscreen.tap(...go);await sleep(400);await shot('c');await sleep(1900);const s3=await shot('d');await sleep(500);ok(n+' 계속하면 다시 움직임',s3!==await shot('d')&&s3!==s1);
await p.keyboard.press('Escape');await sleep(400);const q=await shot('e');await sleep(500);const same=q===await shot('e');await p.touchscreen.tap(...out);await sleep(900);await shot('f');ok(n+' Esc로 멈추고 나가기, 오류 없음',same&&!errs.length);if(errs.length)console.log(errs);await c.close()}};
await Promise.all([run(),run(),run(),run()]);console.log('실패',bad);await b.close();
