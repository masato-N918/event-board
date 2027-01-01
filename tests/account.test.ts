import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { authenticate, registerUser } from "@/server/account";
import { getDb } from "@/server/db";
import { verifyPassword } from "@/server/password";
import { deleteSession, findSessionUser } from "@/server/session";
import { resetDb } from "./support/reset-db";

// 動きは本物のまま、照合した回数だけを数える
vi.mock("@/server/password", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/password")>();
  return { ...original, verifyPassword: vi.fn(original.verifyPassword) };
});

const NOW = new Date("2027-01-10T03:00:00.000Z");
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const later = (ms: number) => new Date(NOW.getTime() + ms);

const EMAIL = "a@example.com";
const PASSWORD = "correct-password";
const WRONG = "wrong-password";

const signUp = (email = EMAIL) =>
  registerUser({ displayName: "佐藤 みなみ", email, password: PASSWORD }, NOW);
const logIn = (password: string, now = NOW, email = EMAIL) =>
  authenticate({ email, password }, now);

async function signUpToken(email = EMAIL): Promise<string> {
  const result = await signUp(email);
  if (!result.ok) throw new Error(`登録に失敗しました: ${result.code}`);
  return result.data.token;
}

async function fail(times: number, email = EMAIL, now = NOW) {
  const codes: string[] = [];
  for (let i = 0; i < times; i++) {
    const result = await logIn(WRONG, now, email);
    codes.push(result.ok ? "OK" : result.code);
  }
  return codes;
}

const findAttempt = (email = EMAIL) => getDb().loginAttempt.findUnique({ where: { email } });

beforeEach(async () => {
  await resetDb();
  vi.mocked(verifyPassword).mockClear();
});
afterAll(() => getDb().$disconnect());

describe("登録", () => {
  it("登録すると、そのままログインした状態になる", async () => {
    const token = await signUpToken();
    const user = await findSessionUser(token, NOW);
    expect(user).toEqual({ id: expect.any(String), displayName: "佐藤 みなみ" });
  });

  it("同じメールアドレスでは登録できず、ユーザーは増えない", async () => {
    await signUp();
    expect(await signUp()).toEqual({ ok: false, code: "EMAIL_TAKEN" });
    expect(await getDb().user.count()).toBe(1);
    expect(await getDb().session.count()).toBe(1);
  });

  it("大文字と小文字が違えば、別のアカウントになる", async () => {
    await signUp();
    expect((await signUp("A@example.com")).ok).toBe(true);
    expect(await getDb().user.count()).toBe(2);
  });

  it("同時に2件送っても、1件だけが成功する", async () => {
    const results = await Promise.all([signUp(), signUp()]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results).toContainEqual({ ok: false, code: "EMAIL_TAKEN" });
    expect(await getDb().user.count()).toBe(1);
  });

  it("パスワードと Cookie の値を、そのままの形で保存しない", async () => {
    const token = await signUpToken();
    const saved = JSON.stringify([await getDb().user.findMany(), await getDb().session.findMany()]);
    expect(saved).not.toContain(PASSWORD);
    expect(saved).not.toContain(token);
  });
});

describe("ログイン", () => {
  beforeEach(async () => {
    await signUp();
  });

  it("正しいパスワードで成功する", async () => {
    const result = await logIn(PASSWORD);
    expect(result).toEqual({
      ok: true,
      data: { token: expect.any(String), expiresAt: later(30 * DAY) },
    });
    expect(await findAttempt()).toBeNull();
  });

  it("誤ったパスワードと、登録のないメールアドレスで、同じ結果になる", async () => {
    const wrongPassword = await logIn(WRONG);
    const unknownEmail = await logIn(PASSWORD, NOW, "unknown@example.com");
    expect(wrongPassword).toEqual({ ok: false, code: "INVALID_CREDENTIALS" });
    expect(unknownEmail).toEqual(wrongPassword);
    // 応答時間に差が出ないよう、どちらも照合の計算をする
    expect(verifyPassword).toHaveBeenCalledTimes(2);
  });

  it("大文字と小文字が違うメールアドレスではログインできない", async () => {
    expect(await logIn(PASSWORD, NOW, "A@example.com")).toEqual({
      ok: false,
      code: "INVALID_CREDENTIALS",
    });
  });

  it("4回失敗しても、正しければ成功し、回数が0に戻る", async () => {
    await fail(4);
    expect((await logIn(PASSWORD)).ok).toBe(true);
    expect(await findAttempt()).toBeNull();
  });

  it.each([
    ["登録済み", EMAIL],
    ["登録のない", "unknown@example.com"],
  ])("%sメールアドレスで、5回目の失敗から LOGIN_LOCKED になる", async (_name, email) => {
    expect(await fail(6, email)).toEqual([
      ...Array<string>(4).fill("INVALID_CREDENTIALS"),
      "LOGIN_LOCKED",
      "LOGIN_LOCKED",
    ]);
    expect(verifyPassword).toHaveBeenCalledTimes(5);
  });

  it("15分たつ直前までは正しいパスワードでも入れず、期間も延びない", async () => {
    await fail(5);
    expect(await logIn(PASSWORD, later(15 * MINUTE - 1000))).toEqual({
      ok: false,
      code: "LOGIN_LOCKED",
    });
    expect((await logIn(PASSWORD, later(15 * MINUTE))).ok).toBe(true);
  });

  it("15分たつと、失敗の回数を1から数え直す", async () => {
    await fail(4);
    expect(await fail(1, EMAIL, later(15 * MINUTE))).toEqual(["INVALID_CREDENTIALS"]);
    expect(await findAttempt()).toMatchObject({ failedCount: 1, lastFailedAt: later(15 * MINUTE) });
  });

  it("15分たった行は、ほかの人がログインを試みたときに消える", async () => {
    await fail(1, "old@example.com");
    await fail(1, "recent@example.com", later(1000));
    await logIn(PASSWORD, later(15 * MINUTE));
    expect(await findAttempt("old@example.com")).toBeNull();
    expect(await findAttempt("recent@example.com")).not.toBeNull();
  });

  it("誤ったパスワードを同時に10回送っても、照合は5回までしか行わない", async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => logIn(WRONG)));
    expect(verifyPassword).toHaveBeenCalledTimes(5);
    const locked = results.filter((result) => !result.ok && result.code === "LOGIN_LOCKED");
    expect(locked).toHaveLength(6);
  });
});

describe("セッション", () => {
  it("別の端末で5回失敗しても、ログイン中の端末はそのまま使える", async () => {
    const token = await signUpToken();
    await fail(5);
    expect(await findSessionUser(token, NOW)).not.toBeNull();
  });

  it("ログアウトした端末だけが使えなくなる", async () => {
    const first = await signUpToken();
    const second = await logIn(PASSWORD);
    if (!second.ok) throw new Error("ログインに失敗しました");

    await deleteSession(first);
    expect(await findSessionUser(first, NOW)).toBeNull();
    expect(await findSessionUser(second.data.token, NOW)).not.toBeNull();
    await expect(deleteSession(first)).resolves.toBeUndefined();
  });

  it("ちょうど30日で期限が切れる", async () => {
    const token = await signUpToken();
    expect(await findSessionUser(token, later(30 * DAY - 1))).not.toBeNull();
    expect(await findSessionUser(token, later(30 * DAY))).toBeNull();
  });

  it("でたらめな値では、未ログインとして扱う", async () => {
    await signUp();
    expect(await findSessionUser("invalid", NOW)).toBeNull();
  });

  it("次にログインしたときに、自分の期限切れのセッションだけを消す", async () => {
    await signUp();
    await signUp("other@example.com");
    await logIn(PASSWORD, later(30 * DAY));
    const sessions = await getDb().session.findMany({ select: { user: true, expiresAt: true } });
    expect(sessions.map((s) => [s.user.email, s.expiresAt]).sort()).toEqual([
      [EMAIL, later(60 * DAY)],
      ["other@example.com", later(30 * DAY)],
    ]);
  });
});

describe("DB の制約", () => {
  it.each([
    ["表示名が空", { displayName: "", email: EMAIL }],
    ["表示名が31文字", { displayName: "🎉".repeat(31), email: EMAIL }],
    ["メールアドレスが空", { displayName: "a", email: "" }],
    ["メールアドレスが255文字", { displayName: "a", email: "a".repeat(255) }],
  ])("%sのユーザーは保存できない", async (_name, data) => {
    await expect(getDb().user.create({ data: { ...data, passwordHash: "x" } })).rejects.toThrow();
  });

  it("絵文字30文字の表示名は保存できる", async () => {
    const data = { displayName: "🎉".repeat(30), email: EMAIL, passwordHash: "x" };
    await expect(getDb().user.create({ data })).resolves.toBeDefined();
  });

  it.each([0, 6])("失敗の回数を%dにはできない", async (failedCount) => {
    await expect(
      getDb().loginAttempt.create({ data: { email: EMAIL, failedCount, lastFailedAt: NOW } }),
    ).rejects.toThrow();
  });
});
