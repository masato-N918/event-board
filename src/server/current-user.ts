import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { buildAuthUrl } from "@/lib/safe-next-path";
import {
  type CurrentUser,
  deleteSession,
  findSessionUser,
  type NewSession,
} from "@/server/session";

const SESSION_COOKIE = "session";

/** ログイン中のユーザー。`cache` で、1回の表示の中では何度呼んでも DB への問い合わせを1回にする。 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? findSessionUser(token, new Date()) : null;
});

/**
 * ログインが必要な画面の先頭で呼ぶ。未ログインならログイン画面へ移し、ログイン後に `path` へ戻す。
 * レイアウトは画面を移っても実行されないことがあるため、必ず各画面で呼ぶ。
 */
export async function requireUser(path: string): Promise<CurrentUser> {
  return (await getCurrentUser()) ?? redirect(buildAuthUrl("/login", path));
}

export async function setSessionCookie({ token, expiresAt }: NewSession): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    // 開発環境は HTTP なので、付けると Cookie が保存されないブラウザがある
    secure: process.env.NODE_ENV !== "development",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** DB のセッションと Cookie の両方を消す。 */
export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  store.delete(SESSION_COOKIE);
}
