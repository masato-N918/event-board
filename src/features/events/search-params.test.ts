import { describe, expect, it } from "vitest";
import { buildEventListUrl, parseEventSearch } from "@/features/events/search-params";

const none = { q: null, category: null, from: null, to: null, available: false };

describe("parseEventSearch", () => {
  it("すべての条件を読む", () => {
    expect(
      parseEventSearch({
        q: " 勉強 会 ",
        category: "study",
        from: "2027-01-10",
        to: "2027-01-10",
        available: "1",
        page: "2",
      }),
    ).toEqual({
      conditions: {
        q: "勉強 会",
        category: "study",
        from: "2027-01-10",
        to: "2027-01-10",
        available: true,
      },
      page: 2,
      errors: {},
    });
  });

  it.each([
    ["指定なし", {}],
    ["空の値", { q: "  ", category: "", from: "", to: "", page: "" }],
    ["誤った値", { category: "xxx", from: "2027-99-99", to: "2027-02-30", page: "abc" }],
    ["NUL 文字と、DB で扱えない年", { q: "a\0b", from: "0001-01-01", available: "true" }],
    ["同じ名前の繰り返し", { q: ["a", "b"], category: ["study"], page: ["2", "3"] }],
  ])("%sは、条件がないものとする", (_name, params) => {
    expect(parseEventSearch(params)).toEqual({ conditions: none, page: 1, errors: {} });
  });

  it.each(["0", "-1", "1.5", "01", "99999999999999999999"])("page=%s は1とする", (page) => {
    expect(parseEventSearch({ page }).page).toBe(1);
  });

  it("キーワードは100文字までで、超えるとエラーになる", () => {
    expect(parseEventSearch({ q: "🎉".repeat(100) }).errors).toEqual({});
    expect(parseEventSearch({ q: "あ".repeat(101) }).errors).toEqual({
      q: "キーワードは100文字以内で入力してください",
    });
  });

  it("「まで」が「から」より前ならエラーになる", () => {
    expect(parseEventSearch({ from: "2027-01-10", to: "2027-01-09" }).errors).toEqual({
      to: "開催日の「まで」は「から」以降にしてください",
    });
  });
});

describe("buildEventListUrl", () => {
  it("条件とページを URL に残し、読み直すと同じ条件になる", () => {
    const conditions = { ...none, q: "100% & 無料", category: "arts", available: true } as const;
    const url = buildEventListUrl(conditions, 3);
    const params = Object.fromEntries(new URL(url, "http://localhost").searchParams);
    expect(parseEventSearch(params)).toEqual({ conditions, page: 3, errors: {} });
  });

  it("指定のないものは省く", () => {
    expect(buildEventListUrl(none, 1)).toBe("/");
  });
});
