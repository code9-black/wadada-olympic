// 오목 혼자하기: node omok-solo.mjs <폭> <높이> <이름> [단계 0~2] [touch] [끝까지 둘지: play]. 결과는 /tmp/e2e/omok_<이름>_*.png
import { createRequire } from 'module'; const { chromium } = createRequire('/opt/node-tools/')('playwright'); const [,,w,h,tag,st='0',touch='',go='']=process.argv, sleep=ms=>new Promise(r=>setTimeout(r,ms)), U=process.env.U??'http://127.0.0.1:8099/';
const b=await chromium.launch({args:['--no-proxy-server']}),c=await b.newContext({viewport:{width:+w,height:+h},hasTouch:touch==='touch',deviceScaleFactor:touch==='touch'?2:1});await c.addInitScript(st=>{localStorage['wadada.v2']??=JSON.stringify({nick:'별이',look:{hair:1,col:2,acc:0},sound:false,sport:'omok',ev:{omok:{best:{touch:null,key:null},recent:[],badges:[],stage:+st}}})},st);
const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));const cdp=await c.newCDPSession(p);await p.goto(U);await sleep(700);const snap=k=>p.screenshot({path:`/tmp/e2e/omok_${tag}_${k}.png`});
await p.keyboard.press('Enter');await sleep(700);await snap('sports');await p.keyboard.press('Enter');await sleep(700);await snap('pick');await p.keyboard.press('Enter');await sleep(900);await snap('intro');await sleep(1500);
if(+st===2)await sleep(1800);
if(touch==='touch'){const x=+w*.52,y=+h*.45,t=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});await t('touchStart',x,y);for(let i=1;i<9;i++){await t('touchMove',x+i*3,y+i*2);await sleep(30)}await sleep(150);await snap('loupe');await t('touchEnd');await sleep(200);await snap('ghost')}
else {await p.keyboard.press('ArrowUp');await sleep(300);await snap('ghost')}
await p.keyboard.press('Enter');await sleep(60);await snap('drop');await sleep(2500);await snap('two');
if(go){for(let i=0;i<120;i++){await p.keyboard.press(['ArrowRight','ArrowDown','ArrowRight','ArrowUp','ArrowLeft'][go==='line'?0:i%5]);await sleep(40);await p.keyboard.press('Space');await sleep(i===8?200:1750);if(i===8)await snap('mid');const over=await p.evaluate(()=>window.__over);if(i%4==3)await snap('run');if(i>+go)break}await snap('end');}
console.log(tag,'errors',errs.length,errs.slice(0,3));await b.close();
