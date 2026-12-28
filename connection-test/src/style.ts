const FONT = `Wadada,system-ui,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif`;

export const CSS = `
:root{--ink:#15171c;--soft:#5c5f68;--ground:#fbfaf8;--fill:#efedea;--line:#e0ddd8;--track:#d8411d;--good:#0f7048;--care:#8a5200;--bad:#b3201a}
*{box-sizing:border-box;min-width:0}
html{-webkit-text-size-adjust:100%;height:100%}
body{margin:0;min-height:100%;background:var(--ground);color:var(--ink);font:17px/1.6 ${FONT};-webkit-font-smoothing:antialiased;word-break:keep-all;overflow-wrap:anywhere;touch-action:manipulation}
.page{display:grid;grid-template-columns:minmax(330px,42%) minmax(0,1fr);min-height:100vh}
p,h1,h2,ul{margin:0;padding:0}
h1{font-size:clamp(32px,4vw,54px);line-height:1.2;font-weight:700;letter-spacing:-.025em}
h2{font-size:22px;line-height:1.35;font-weight:700;letter-spacing:-.015em}
aside{background:var(--track);color:#fff}
.stick{position:sticky;top:0;min-height:100vh;overflow:hidden}
.stick>canvas{position:absolute;left:0;top:0;width:100%;height:100%}
.side{position:relative;padding:clamp(24px,3.4vw,52px);display:flex;flex-direction:column;gap:clamp(28px,7vh,80px)}
.name{font-weight:700;font-size:18px}
.lead{margin-top:16px;font-size:18px;max-width:25em}
main{padding:clamp(28px,5vw,72px) clamp(20px,5vw,76px);display:grid;gap:44px;align-content:start;max-width:920px}
.state{font-size:clamp(22px,2.4vw,28px);line-height:1.4;font-weight:700;letter-spacing:-.015em}
.checks{list-style:none;margin-top:18px;display:flex;flex-wrap:wrap;gap:8px 22px;color:var(--soft);font-size:16px}
.checks li{display:flex;align-items:center;gap:8px}
.mark{flex:none;width:20px;height:20px;border-radius:50%;background:var(--line);display:grid;place-items:center;color:#fff;font-weight:700;font-size:12px;line-height:1}
.mark.good{background:var(--good)}.mark.care{background:var(--care)}.mark.bad{background:var(--bad)}
.good{color:var(--good)}.care{color:var(--care)}.bad{color:var(--bad)}
.mark.good,.mark.care,.mark.bad{color:#fff}
.gap{margin-top:14px}.gap2{margin-top:24px}
.error{margin-top:12px;color:var(--bad);font-weight:700}.error:empty{display:none}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.note{color:var(--soft);font-size:16px;margin-top:12px}
input{width:100%;min-height:58px;font:inherit;font-size:18px;padding:10px 18px;border:0;border-radius:14px;background:var(--fill);color:var(--ink)}
input::placeholder{color:#8b8780}
input.code{width:172px;font-size:28px;font-weight:700;letter-spacing:.16em}
button{font:inherit;font-size:18px;font-weight:700;min-height:58px;padding:12px 24px;border:0;border-radius:14px;background:var(--fill);color:var(--ink);cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;transition:background-color .15s}
button.main{background:var(--ink);color:#fff}
button.big{font-size:20px;min-height:68px}
button.wide{width:100%;max-width:460px}
button:active:not(:disabled){transform:scale(.98)}
button:disabled{opacity:.4;cursor:default}
button:focus-visible,input:focus-visible{outline:3px solid #1267b4;outline-offset:3px}
@media(hover:hover){button:hover:not(:disabled):not([aria-pressed=true]){background:#e3e0db}button.main:hover:not(:disabled){background:#33363e}}
.pick{display:inline-flex;flex-wrap:wrap;gap:4px;padding:5px;border-radius:16px;background:var(--fill)}
.pick button{min-height:48px;padding:8px 20px;border-radius:12px;font-weight:400;font-size:17px}
.pick button[aria-pressed=true]{background:#fff;font-weight:700;box-shadow:0 1px 4px rgba(21,23,28,.18)}
.number{font-size:clamp(76px,9.5vw,136px);line-height:1;font-weight:700;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.invite{display:flex;flex-direction:column;gap:26px;align-items:flex-start}
.invite canvas{max-width:none;width:min(230px,60vw);height:auto;border-radius:18px;display:block}
.lanes{list-style:none;margin:22px 0;border-radius:20px;overflow:hidden;background:var(--track)}
.lanes li{display:grid;grid-template-columns:clamp(104px,25%,160px) minmax(0,1fr);align-items:center;height:68px;color:#fff;border-top:2px solid rgba(255,255,255,.55);transition:background-color .25s}
.lanes li:first-child{border-top:0}
.lanes .hit{background:#a92c0d}
.who{padding-left:20px;font-weight:700;line-height:1.3}
.who small{display:block;font-size:14px;font-weight:400}
.run{position:relative;height:44px;margin-right:16px}
.run i{position:absolute;left:0;top:0;width:44px;height:44px;border-radius:22px;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.45));transition:width .12s linear}
.run b{position:absolute;right:0;top:0;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-size:18px;font-style:normal}
.hit b{animation:hop .45s ease-in-out 2}
@keyframes hop{50%{transform:translateY(-11px) scale(1.08)}}
.acts{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))}
.verdicts{margin:20px 0 26px;display:grid;gap:22px 36px;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))}
.verdicts strong{display:block;font-size:26px;line-height:1.35;letter-spacing:-.015em}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:13px 8px;border-top:1px solid var(--line);white-space:nowrap}
thead th{border-top:0;font-size:15px;font-weight:400;color:var(--soft);vertical-align:bottom}
th:first-child,td:first-child{text-align:left;padding-left:0}
th:last-child,td:last-child{padding-right:0}
textarea{width:100%;height:150px;margin-top:10px;font:inherit;font-size:15px;padding:14px;border:0;border-radius:14px;background:var(--fill);color:var(--ink)}
@media(max-width:820px){
.page{display:block;min-height:0}
.stick{position:relative;min-height:0}
.side{padding:22px 20px 30px;gap:26px}
main{padding:30px 20px 48px;gap:38px}
.lead{font-size:17px;margin-top:10px}
.invite{flex-direction:row;align-items:center;justify-content:space-between;gap:20px}
.invite>*{flex:0 1 auto}.invite>:last-child{flex:none}
.invite canvas{width:132px;border-radius:12px}
.number{font-size:62px}
.invite .lead{font-size:16px;line-height:1.5}
.guest .invite canvas{display:none}
}
@media(max-width:600px){table{font-size:15px}thead th{font-size:14px;white-space:normal}th,td{padding:11px 5px}.pick{display:flex}.pick button{flex:1 1 auto;padding:8px 10px}}
@media(prefers-reduced-motion:reduce){.hit b{animation:none}.run i{transition:none}}
`;
