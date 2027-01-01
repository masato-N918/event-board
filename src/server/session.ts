import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "@/server/db";

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const TOKEN_BYTES = 32;

/** ブラウザに渡す値。`token` は DB に保存しないため、あとから取り出せない。 */
export type NewSession = { token: string; expiresAt: Date };

export type CurrentUser = { id: string; displayName: string };

// 元の値が十分に長い乱数なので、パスワードと違って速いハッシュでよい
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** 新しいセッションの値を作る。DB への保存は、ほかの更新とまとめられるよう呼び出し側で行う。 */
export function generateSession(now: Date) {
  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);
  const session: NewSession = { token, expiresAt };
  return { session, row: { tokenHash: hashToken(token), expiresAt, createdAt: now } };
}

export async function findSessionUser(token: string, now: Date): Promise<CurrentUser | null> {
  const session = await getDb().session.findUnique({
    where: { tokenHash: hashToken(token), expiresAt: { gt: now } },
    select: { user: { select: { id: true, displayName: true } } },
  });
  return session?.user ?? null;
}

/** すでに消えていても失敗にしない。 */
export async function deleteSession(token: string): Promise<void> {
  await getDb().session.deleteMany({ where: { tokenHash: hashToken(token) } });
}
