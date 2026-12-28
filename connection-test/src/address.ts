import { DATABASE_URL } from "./config";

/** 붙여 넣은 글(주소만, 또는 firebaseConfig 전체)에서 데이터베이스 주소를 찾는다. */
export function findDatabaseUrl(text: string): string | null {
  const local = text.match(/^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/?\?ns=[a-z0-9-]+$/);
  if (local) return local[0];
  const found = text.match(/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebasedatabase\.app|firebaseio\.com)/i);
  return found ? `https://${found[0].toLowerCase()}` : null;
}

export interface Entry {
  db: string | null;
  room: string | null;
}

export function readEntry(): Entry {
  const params = new URLSearchParams(location.hash.slice(1));
  const room = params.get("room");
  return {
    db: findDatabaseUrl(params.get("db") ?? "") ?? findDatabaseUrl(DATABASE_URL),
    room: room && /^\d{4}$/.test(room) ? room : null,
  };
}

/** 다른 기기가 바로 같은 방으로 들어오는 주소 */
export function inviteLink(db: string, room: string): string {
  const params = new URLSearchParams();
  if (db !== findDatabaseUrl(DATABASE_URL)) params.set("db", db);
  params.set("room", room);
  return `${location.href.split("#")[0]}#${params}`;
}
