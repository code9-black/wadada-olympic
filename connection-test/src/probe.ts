export type Https = "ok" | "blocked" | "rules" | "address" | "error";

export interface Probe {
  internet: boolean;
  https: Https;
  socket: boolean;
}

async function fetchWithin(url: string, ms: number): Promise<Response> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ms);
  try {
    return await fetch(url, { cache: "no-store", signal: stop.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** 이 페이지를 다시 받아 본다. 되면 인터넷은 살아 있는 것이다. */
export async function probeInternet(): Promise<boolean> {
  try {
    await fetchWithin(location.href.split("#")[0], 8000);
    return true;
  } catch {
    return false;
  }
}

export async function probeHttps(db: string): Promise<Https> {
  const url = new URL(db);
  url.pathname = "/conntest/0000/start.json";
  try {
    const { status } = await fetchWithin(url.href, 10000);
    if (status === 200) return "ok";
    if (status === 401 || status === 403) return "rules";
    if (status === 404) return "address";
    return "error";
  } catch {
    return "blocked";
  }
}

/** Firebase 서버의 첫 인사가 실시간 통로(WebSocket)로 오는지 본다. */
export function probeSocket(db: string): Promise<boolean> {
  const url = new URL(db);
  const ns = url.searchParams.get("ns") ?? url.hostname.split(".")[0];
  const scheme = url.protocol === "https:" ? "wss" : "ws";
  return new Promise((resolve) => {
    let socket: WebSocket;
    const finish = (ok: boolean) => {
      clearTimeout(timer);
      socket?.close();
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), 10000);
    try {
      socket = new WebSocket(`${scheme}://${url.host}/.ws?v=5&ns=${ns}`);
      socket.onmessage = () => finish(true);
      socket.onerror = () => finish(false);
      socket.onclose = () => finish(false);
    } catch {
      finish(false);
    }
  });
}
