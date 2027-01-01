import { describe, expect, it } from "vitest";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "@/server/password";

describe("hashPassword / verifyPassword", () => {
  it("正しいパスワードだけが一致する", async () => {
    const stored = await hashPassword("パスワード🔑 ");
    expect(await verifyPassword("パスワード🔑 ", stored)).toBe(true);
    expect(await verifyPassword("パスワード🔑", stored)).toBe(false);
  });

  it("元の値を含まず、同じパスワードでも毎回違う値になる", async () => {
    const [first, second] = await Promise.all([hashPassword("password"), hashPassword("password")]);
    expect(first).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(first).not.toContain("password");
    expect(first).not.toBe(second);
  });

  // Argon2 の参照実装のテストにある値。設定が今と違うハッシュも照合できることを兼ねて確かめる
  it("ほかの実装が作ったハッシュを照合できる", async () => {
    const stored =
      "$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc";
    expect(await verifyPassword("password", stored)).toBe(true);
    expect(await verifyPassword("differentpassword", stored)).toBe(false);
  });

  it("ダミーのハッシュは照合できる形で、一致しない", async () => {
    expect(await verifyPassword("password", DUMMY_PASSWORD_HASH)).toBe(false);
  });

  it("壊れた値は、内容を出さずに例外にする", async () => {
    await expect(verifyPassword("password", "broken-value")).rejects.toThrow(
      /^保存されたパスワードのハッシュの形式が正しくありません$/,
    );
  });
});
