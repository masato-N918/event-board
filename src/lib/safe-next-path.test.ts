import { describe, expect, it } from "vitest";
import { buildAuthUrl, getSafeNextPath } from "@/lib/safe-next-path";

describe("getSafeNextPath", () => {
  it.each(["/", "/mypage", "/events/new", "/?q=a&page=2", "/events/1#comments"])(
    "アプリの中の %s はそのまま使う",
    (path) => {
      expect(getSafeNextPath(path)).toBe(path);
    },
  );

  it.each([
    ["別のサイト", "https://evil.example"],
    ["// で始まる", "//evil.example"],
    ["/\\ で始まる", "/\\evil.example"],
    ["タブを挟んだ //", "/\t/evil.example"],
    ["改行を挟んだ //", "/\n/evil.example"],
    ["解釈すると // になる", "/.//evil.example"],
    ["解釈すると // になる（..）", "/a/..//evil.example"],
    ["スクリプト", "javascript:alert(1)"],
    ["/ で始まらない", "mypage"],
    ["空", ""],
    ["指定なし", undefined],
    ["複数の指定", ["/mypage", "/"]],
  ])("%sなら / にする", (_name, value) => {
    expect(getSafeNextPath(value)).toBe("/");
  });
});

describe("buildAuthUrl", () => {
  it("戻り先を引き継ぐ", () => {
    expect(buildAuthUrl("/login", "/?q=a&page=2")).toBe("/login?next=%2F%3Fq%3Da%26page%3D2");
  });

  it("戻り先が一覧なら省く", () => {
    expect(buildAuthUrl("/signup", "/")).toBe("/signup");
  });
});
