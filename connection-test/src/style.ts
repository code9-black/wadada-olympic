export const CSS = `
:root{--track:#c4472b;--dark:#8f2e1a;--line:#fff;--ink:#1c1a19;--soft:#5d5551;--paper:#fff;--sun:#ffd23f;--good:#17734a;--care:#8a5a00;--bad:#b3201a}
*{box-sizing:border-box;min-width:0}
html{-webkit-text-size-adjust:100%}
body{margin:0;min-height:100%;background:var(--paper);color:var(--ink);font:17px/1.5 system-ui,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;word-break:keep-all;overflow-wrap:anywhere;touch-action:manipulation}
header{background:var(--track);color:#fff;padding:22px max(16px,5vw) 20px}
h1{margin:0;font-size:clamp(28px,5vw,40px);line-height:1.15;font-weight:800}
header p{margin:6px 0 0}
main{padding:24px max(16px,5vw) 56px;max-width:900px;margin:0 auto}
h2{font-size:22px;line-height:1.25;margin:32px 0 10px}
main>h2:first-child{margin-top:0}
p{margin:8px 0}
label{display:block;font-weight:700;margin:14px 0 6px}
input{width:100%;min-height:52px;font:inherit;font-size:18px;padding:10px 14px;border:2px solid var(--ink);border-radius:10px;background:#fff;color:var(--ink)}
input.code{max-width:190px;font-size:28px;font-weight:800;letter-spacing:.18em}
button{font:inherit;font-weight:800;min-height:52px;padding:10px 20px;border-radius:10px;border:2px solid var(--ink);background:#fff;color:var(--ink);cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation}
button.main{background:var(--sun)}
button.big{font-size:22px;min-height:72px;width:100%}
button[aria-pressed=true]{background:var(--ink);color:#fff}
button:disabled{opacity:.45;cursor:default}
button:focus-visible,input:focus-visible{outline:4px solid #2a6fdb;outline-offset:2px}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:10px;margin:14px 0}
ul{list-style:none;margin:0;padding:0}
.checks li{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid #d8d2ce}
.checks b{flex:none}
.good{color:var(--good)}.care{color:var(--care)}.bad{color:var(--bad)}
.say{font-size:20px;font-weight:700;margin:18px 0}
.invite{display:flex;flex-wrap:wrap;gap:12px 28px;align-items:center}
.invite canvas{width:190px;height:190px;image-rendering:pixelated}
.number{font-size:64px;line-height:1;font-weight:800;letter-spacing:.06em}
.track{background:var(--track);color:#fff;border-radius:10px;overflow:hidden;margin:12px 0}
.track li{position:relative;height:54px;border-top:2px solid var(--line);display:flex;align-items:center;padding:0 12px;font-weight:700}
.track li:first-child{border-top:0}
.track li>span{position:relative;z-index:1}
.track i{position:absolute;left:0;top:0;bottom:0;width:100%;background:var(--dark);transform:scaleX(0);transform-origin:left}
.track li.hit{background:var(--sun);color:var(--ink)}
.track li.hit i{opacity:0}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:10px 6px;border-bottom:1px solid #d8d2ce}
th:first-child,td:first-child{text-align:left}
td{white-space:nowrap}
th{font-size:15px;color:var(--soft)}
@media(max-width:600px){table{font-size:15px}th{font-size:14px}th,td{padding:10px 4px}}
.note{color:var(--soft);font-size:15px}
textarea{width:100%;height:150px;font:inherit;font-size:15px;padding:10px;border:2px solid var(--ink);border-radius:10px}
`;
