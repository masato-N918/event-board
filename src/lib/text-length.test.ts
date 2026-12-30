import { describe, expect, it } from "vitest";
import { countCharacters } from "@/lib/text-length";

describe("countCharacters", () => {
  it.each([
    ["空文字", "", 0],
    ["日本語", "もくもく会", 5],
    ["絵文字は1文字", "🎉", 1],
    ["サロゲートペアの漢字は1文字", "𠮷野家", 3],
    ["結合した絵文字は構成する数だけ数える", "👨‍👩‍👧", 5],
    ["改行も1文字", "a\nb", 3],
  ])("%s", (_name, text, expected) => {
    expect(countCharacters(text)).toBe(expected);
  });
});
