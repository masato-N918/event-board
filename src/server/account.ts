import "server-only";
import type { LogInInput, SignUpInput } from "@/features/account/schema";
import { Prisma } from "@/generated/prisma/client";
import type { ActionResult } from "@/lib/action-result";
import { getDb } from "@/server/db";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "@/server/password";
import { generateSession, type NewSession } from "@/server/session";

const MAX_FAILURES = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

/** ユーザーを作り、そのままログインした状態にする。 */
export async function registerUser(
  input: SignUpInput,
  now: Date,
): Promise<ActionResult<NewSession>> {
  const passwordHash = await hashPassword(input.password);
  const { session, row } = generateSession(now);
  try {
    await getDb().user.create({
      data: {
        displayName: input.displayName,
        email: input.email,
        passwordHash,
        sessions: { create: row },
      },
      select: { id: true },
    });
  } catch (error) {
    // 事前に検索しても同時の登録は防げないため、一意制約の結果で判断する
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, code: "EMAIL_TAKEN" };
    }
    throw error;
  }
  return { ok: true, data: session };
}

export async function authenticate(
  input: LogInInput,
  now: Date,
): Promise<ActionResult<NewSession>> {
  const db = getDb();
  const failedCount = await countAttempt(input.email, now);
  if (failedCount === null) return { ok: false, code: "LOGIN_LOCKED" };

  const user = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true, passwordHash: true },
  });
  const isMatch = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !isMatch) {
    return {
      ok: false,
      code: failedCount >= MAX_FAILURES ? "LOGIN_LOCKED" : "INVALID_CREDENTIALS",
    };
  }

  const { session, row } = generateSession(now);
  await db.$transaction([
    db.loginAttempt.deleteMany({ where: { email: input.email } }),
    db.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: now } } }),
    db.session.create({ data: { ...row, userId: user.id } }),
  ]);
  return { ok: true, data: session };
}

/**
 * 照合の前に失敗の回数を1増やし、増やした後の回数を返す。ログインできない期間なら `null`。
 * 先に増やすのは、同時に大量に送られても決めた回数しか試せないようにするため。
 */
async function countAttempt(email: string, now: Date): Promise<number | null> {
  const db = getDb();
  const resetAt = new Date(now.getTime() - LOCK_DURATION_MS);

  // 同時に実行されても互いに待ち続けないよう、ほかの処理が使っている行は飛ばす
  await db.$executeRaw`
    DELETE FROM login_attempts WHERE email IN (
      SELECT email FROM login_attempts
      WHERE last_failed_at <= ${resetAt}::timestamptz
      FOR UPDATE SKIP LOCKED
    )`;

  const rows = await db.$queryRaw<{ failed_count: number }[]>`
    INSERT INTO login_attempts (email, failed_count, last_failed_at)
    VALUES (${email}, 1, ${now}::timestamptz)
    ON CONFLICT (email) DO UPDATE SET
      failed_count = CASE
        WHEN login_attempts.last_failed_at <= ${resetAt}::timestamptz THEN 1
        ELSE login_attempts.failed_count + 1
      END,
      last_failed_at = ${now}::timestamptz
    WHERE login_attempts.failed_count < ${MAX_FAILURES}
       OR login_attempts.last_failed_at <= ${resetAt}::timestamptz
    RETURNING failed_count`;
  return rows[0]?.failed_count ?? null;
}
