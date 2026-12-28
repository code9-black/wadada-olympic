/** 위에서 내려다본 육상 트랙의 곡선 구간. 빈 자리를 채운다 */
export function drawTrack(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  // 화면의 실제 점 개수에 맞춰야 곡선이 계단처럼 깨지지 않는다
  const d = Math.min(3, Math.max(1, devicePixelRatio || 1));
  canvas.width = Math.round(w * d);
  canvas.height = Math.round(h * d);
  const g = canvas.getContext("2d")!;
  g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);

  // 곡선의 중심은 오른쪽 아래 바깥. 글자가 있는 왼쪽 위는 비워 둔다
  const low = h < w * 0.8;
  const phone = low && w < 600;
  const size = low ? h * 1.5 : Math.min(h * 0.75, w * 0.95);
  const cx = w + size * 0.12;
  const cy = h + size * 0.16;
  const inner = size * 0.36;
  const lane = size * 0.085;
  g.fillStyle = "#c93816";
  g.beginPath();
  g.arc(cx, cy, inner + lane * 6, 0, Math.PI * 2);
  g.arc(cx, cy, inner, 0, Math.PI * 2, true);
  g.fill();
  g.strokeStyle = phone ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.55)";
  g.lineWidth = Math.max(1.5, size * 0.003);
  for (let i = 0; i <= 6; i++) {
    g.beginPath();
    g.arc(cx, cy, inner + lane * i, 0, Math.PI * 2);
    g.stroke();
  }

  if (phone) return; // 폰에서는 글자와 겹치므로 레인만 옅게 둔다

  // 레인을 도는 선수들과 지나온 자취
  const runners: [number, number, string][] = [[0, 1.3, "#ffd84d"], [2, 1.2, "#ffffff"], [3, 1.36, "#15171c"], [5, 1.26, "#8fd3ff"]];
  g.lineCap = "round";
  for (const [n, turn, color] of runners) {
    const r = inner + lane * (n + 0.5);
    const a = Math.PI * turn;
    const from = a - 0.34;
    const trail = g.createLinearGradient(cx + Math.cos(from) * r, cy + Math.sin(from) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    trail.addColorStop(0, "rgba(255,255,255,0)");
    trail.addColorStop(1, "rgba(255,255,255,.5)");
    g.strokeStyle = trail;
    g.lineWidth = lane * 0.5;
    g.beginPath();
    g.arc(cx, cy, r, from, a);
    g.stroke();
    g.fillStyle = color;
    g.beginPath();
    g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, lane * 0.32, 0, Math.PI * 2);
    g.fill();
  }
}
