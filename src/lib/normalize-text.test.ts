import { describe, expect, it } from "vitest";
import { normalizeText } from "@/lib/normalize-text";

describe("normalizeText", () => {
  it.each([
    ["前後の空白を除く", "  a b　", "a b"],
    ["CRLF を LF にする", "a\r\nb", "a\nb"],
    ["CR を LF にする", "a\rb", "a\nb"],
  ])("%s", (_name, text, expected) => {
    expect(normalizeText(text)).toBe(expected);
  });
});
