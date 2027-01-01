// 比べるためだけの仮のオリジン。実際には通信しない
const BASE = "http://app.invalid";

/**
 * ログイン後の戻り先を確かめ、アプリの中の URL だけを返す。それ以外は `/` にする。
 * 偽のサイトへ移すリンクに、ログイン画面を悪用されないようにするため。
 */
export function getSafeNextPath(value: unknown): string {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value)) return "/";
  if (!URL.canParse(value, BASE)) return "/";
  const url = new URL(value, BASE);
  // 「/.//evil.example」は、解釈すると「//evil.example」（別のサイト）になる
  if (url.origin !== BASE || url.pathname.startsWith("//")) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

/** ログイン・登録画面の URL を、戻り先を付けて作る。 */
export function buildAuthUrl(screen: "/login" | "/signup", next: string): string {
  return next === "/" ? screen : `${screen}?next=${encodeURIComponent(next)}`;
}
