import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { logIn, logOut, signUp } from "@/features/account/actions";
import { getCurrentUser, requireUser } from "@/server/current-user";
import { getDb } from "@/server/db";
import { resetDb } from "./support/reset-db";

type CookieOptions = Record<string, unknown>;
const jar = vi.hoisted(() => new Map<string, { value: string; options: CookieOptions }>());

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => jar.get(name),
    set: (name: string, value: string, options: CookieOptions) => jar.set(name, { value, options }),
    delete: (name: string) => jar.delete(name),
  }),
}));
// 本物と同じく、例外で処理を止める
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`移動: ${url}`);
  },
}));

const valid = { displayName: "佐藤 みなみ", email: "a@example.com", password: "correct-password" };

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

const signUpTo = (next: string) => signUp(form({ ...valid, next }));

beforeEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  jar.clear();
  await resetDb();
});
afterAll(() => getDb().$disconnect());

describe("signUp", () => {
  it("登録するとログインした状態になり、元の画面へ移る", async () => {
    await expect(signUpTo("/events/new")).rejects.toThrow("移動: /events/new");
    // ほかの人に見せないメールアドレスを含まない
    expect(await getCurrentUser()).toEqual({
      id: expect.any(String),
      displayName: valid.displayName,
    });
  });

  it("入力の誤りは項目ごとに返し、何も保存しない", async () => {
    expect(await signUp(form({ ...valid, password: "1234567" }))).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
      fieldErrors: { password: ["パスワードは8〜128文字で入力してください"] },
    });
    expect(await getDb().user.count()).toBe(0);
    expect(jar.size).toBe(0);
  });

  it("項目がなくても、例外にせず入力の誤りにする", async () => {
    expect(await signUp(new FormData())).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
  });
});

describe("Cookie", () => {
  it.each([
    ["production", true],
    ["development", false],
  ])("%s では Secure が %s になる", async (nodeEnv, secure) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    await expect(signUpTo("/")).rejects.toThrow("移動: /");
    const options = jar.get("session")?.options;
    expect(options).toEqual({
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      expires: expect.any(Date),
    });
  });
});

describe("logIn", () => {
  beforeEach(async () => {
    await expect(signUpTo("/")).rejects.toThrow("移動: /");
    jar.clear();
  });

  it.each([
    ["/mypage", "/mypage"],
    ["https://evil.example", "/"],
    ["//evil.example", "/"],
  ])("戻り先が %s なら %s へ移る", async (next, expected) => {
    await expect(logIn(form({ ...valid, next }))).rejects.toThrow(
      new RegExp(`^移動: ${expected}$`),
    );
    expect(await getCurrentUser()).not.toBeNull();
  });

  it("失敗したら Cookie を付けない", async () => {
    expect(await logIn(form({ ...valid, password: "wrong" }))).toEqual({
      ok: false,
      code: "INVALID_CREDENTIALS",
    });
    expect(jar.size).toBe(0);
  });

  it("空の入力は同じ文言の失敗にし、回数に数えない", async () => {
    expect(await logIn(form({ ...valid, password: "" }))).toEqual({
      ok: false,
      code: "INVALID_CREDENTIALS",
    });
    expect(await getDb().loginAttempt.count()).toBe(0);
  });
});

describe("ログインの確認", () => {
  it("未ログインなら、戻り先を付けてログイン画面へ移す", async () => {
    await expect(requireUser("/events/new")).rejects.toThrow("移動: /login?next=%2Fevents%2Fnew");
  });

  it("ログアウトすると、前の Cookie を使っても未ログインになる", async () => {
    await expect(signUpTo("/")).rejects.toThrow("移動: /");
    const before = jar.get("session");
    await expect(logOut()).rejects.toThrow("移動: /");
    expect(jar.size).toBe(0);

    if (before) jar.set("session", before);
    await expect(requireUser("/mypage")).rejects.toThrow("移動: /login?next=%2Fmypage");
  });

  it("未ログインでログアウトしても失敗しない", async () => {
    await expect(logOut()).rejects.toThrow("移動: /");
  });

  it("30日が過ぎると、ログイン画面へ移す", async () => {
    await expect(signUpTo("/")).rejects.toThrow("移動: /");
    await expect(requireUser("/mypage")).resolves.toBeDefined();
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 30 * 24 * 60 * 60 * 1000 });
    await expect(requireUser("/mypage")).rejects.toThrow("移動: /login?next=%2Fmypage");
  });
});
