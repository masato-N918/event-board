import { describe, expect, it } from "vitest";
import { z } from "zod";
import { logInSchema, signUpSchema } from "@/features/account/schema";

const valid = { displayName: "佐藤 みなみ", email: "a@example.com", password: "password" };

function signUpErrors(input: Record<string, unknown>) {
  const result = signUpSchema.safeParse({ ...valid, ...input });
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

describe("signUpSchema", () => {
  it("表示名とメールアドレスの前後の空白を除き、パスワードの空白は残す", () => {
    expect(
      signUpSchema.parse({
        displayName: " みなみ ",
        email: " A@Example.com ",
        password: " 234567 ",
      }),
    ).toEqual({ displayName: "みなみ", email: "A@Example.com", password: " 234567 " });
  });

  it.each([
    ["1文字", "あ"],
    ["絵文字30文字", "🎉".repeat(30)],
  ])("表示名が%sなら使える", (_name, displayName) => {
    expect(signUpErrors({ displayName })).toEqual({});
  });

  it.each([
    ["空白だけ", "  "],
    ["31文字", "あ".repeat(31)],
    ["NUL 文字を含む", "a\0b"],
    ["文字列でない", null],
  ])("表示名が%sならエラーになる", (_name, displayName) => {
    expect(signUpErrors({ displayName })).toEqual({
      displayName: ["表示名は1〜30文字で入力してください"],
    });
  });

  it.each([
    ["空", ""],
    ["@ がない", "example.com"],
    ["NUL 文字を含む", "a\0@example.com"],
    ["255文字", `a@${"b".repeat(61)}.${"c".repeat(61)}.${"d".repeat(61)}.${"e".repeat(63)}.com`],
    ["文字列でない", undefined],
  ])("メールアドレスが%sならエラーになる", (_name, email) => {
    expect(signUpErrors({ email })).toEqual({
      email: ["メールアドレスの形式で入力してください"],
    });
  });

  it.each([8, 128])("パスワードが%d文字なら使える", (length) => {
    expect(signUpErrors({ password: "a".repeat(length) })).toEqual({});
  });

  it.each([7, 129])("パスワードが%d文字ならエラーになる", (length) => {
    expect(signUpErrors({ password: "a".repeat(length) })).toEqual({
      password: ["パスワードは8〜128文字で入力してください"],
    });
  });
});

describe("logInSchema", () => {
  it("形式は調べず、空でなければ通す", () => {
    expect(logInSchema.parse({ email: " abc ", password: " " })).toEqual({
      email: "abc",
      password: " ",
    });
  });

  it.each([
    ["メールアドレスが空", { email: " ", password: "password" }],
    ["メールアドレスが255文字", { email: "a".repeat(255), password: "password" }],
    ["メールアドレスに NUL 文字", { email: "a\0", password: "password" }],
    ["パスワードが空", { email: "a@example.com", password: "" }],
    ["パスワードが129文字", { email: "a@example.com", password: "a".repeat(129) }],
  ])("%sなら失敗する", (_name, input) => {
    expect(logInSchema.safeParse(input).success).toBe(false);
  });
});
