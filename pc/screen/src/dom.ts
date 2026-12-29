import font from '../../../game/src/jua-lite.woff2';

type Child = Node | string | null | false;
/** 화면 요소를 코드로 만든다. 글은 항상 글자로만 들어간다 */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((c): c is Node | string => c !== null && c !== false)); return e;
}
const CSS = `
@font-face{font-family:Jua;src:url(${font}) format("woff2")}
:root{--ink:#162a5c;--soft:#54658f;--blue:#1d3f97;--coral:#ff5a4c;--sun:#ffd23f;--sky:#d9ecff;--good:#0c7a4e;--care:#9a5a00}
*{box-sizing:border-box;min-width:0}
body{margin:0;min-height:100vh;background:var(--sky);color:var(--ink);font:18px/1.55 "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all;overflow-wrap:anywhere}
h1,h2,p,ol{margin:0;padding:0}h1,h2,button,.big,.addr{font-family:Jua,"Malgun Gothic",sans-serif;font-weight:400}
button{border:0;cursor:pointer;color:inherit;font-size:19px;line-height:1.25;border-radius:18px;padding:14px 20px;background:#e6effb;text-align:left}
button:hover{filter:brightness(.97)}button:active{transform:translateY(2px)}button:focus-visible{outline:4px solid var(--sun);outline-offset:2px}
.desk{display:grid;grid-template-columns:minmax(330px,40%) minmax(0,1fr);min-height:100vh}
.left{background:var(--blue);color:#fff;padding:36px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center}
.left h2{font-size:clamp(26px,2.6vw,38px);line-height:1.25}
.qr{background:#fff;border-radius:28px;padding:16px;width:min(100%,46vh,400px)}.qr canvas{display:block;width:100%;image-rendering:pixelated}
.addr{font-size:clamp(20px,1.9vw,28px);color:var(--sun);user-select:all}
.left .other{background:rgba(255,255,255,.14);font-size:16px;padding:10px 16px}
.right{padding:clamp(24px,4vw,56px);display:grid;gap:26px;align-content:center;max-width:860px}
.right h1{font-size:clamp(30px,3.2vw,46px);line-height:1.2}
.state{background:#fff;border-radius:26px;padding:24px 28px}.big{font-size:clamp(24px,2.3vw,32px);line-height:1.3}
.good{color:var(--good)}.care{color:var(--care)}.sub{color:var(--soft);margin-top:6px}
.go{display:flex;flex-wrap:wrap;gap:12px}.go button{flex:1 1 220px;font-size:23px;padding:20px 24px;border-radius:22px}.go small{display:block;font-size:16px;margin-top:4px;opacity:.9}
.main{background:#d93a2d;color:#fff}
details{background:rgba(255,255,255,.6);border-radius:22px;padding:18px 24px}summary{cursor:pointer;font-family:Jua,"Malgun Gothic",sans-serif;font-size:21px}
ol{padding-left:24px;margin-top:12px;display:grid;gap:12px}ol button{font-size:17px;padding:9px 16px;margin-top:6px;background:#fff}
.foot{font-size:15px;color:var(--soft)}.foot button{font-size:15px;padding:4px 10px;border-radius:10px;background:none;text-decoration:underline}
.pad{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center;padding:24px;background:var(--blue);color:#fff}
.pad.ok{background:var(--good)}.pad .face{font:400 clamp(90px,26vmin,190px)/1 Jua,sans-serif;color:var(--sun)}.pad h1{font-size:clamp(30px,8vmin,60px);line-height:1.25}.pad p{font-size:clamp(18px,4.4vmin,28px)}
@media(max-width:800px){.desk{grid-template-columns:1fr}.right{align-content:start}}`;
export function dress() { document.documentElement.lang = 'ko'; document.head.append(el('style', { textContent: CSS })); }
