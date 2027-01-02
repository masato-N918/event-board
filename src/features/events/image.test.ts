import { describe, expect, it } from "vitest";
import { isSelectedFile } from "./image";

describe("isSelectedFile", () => {
  it.each([
    ["画像", new File(["x"], "a.png"), true],
    ["中身が空のファイル", new File([], "a.png"), true],
    ["選ばなかったときに送られるファイル", new File([], ""), false],
    ["文字列", "a.png", false],
    ["値なし", null, false],
  ])("%s", (_name, value, expected) => {
    expect(isSelectedFile(value)).toBe(expected);
  });
});
