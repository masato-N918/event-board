import { describe, expect, it } from "vitest";
import { buildMyPageUrl, parseMyPageSearch } from "@/features/mypage/search-params";

const defaults = { tab: "hosted", period: "upcoming", page: 1 };

describe("parseMyPageSearch", () => {
  it("すべての条件を読む", () => {
    expect(parseMyPageSearch({ tab: "favorites", period: "ended", page: "2" })).toEqual({
      tab: "favorites",
      period: "ended",
      page: 2,
    });
  });

  it.each([
    {},
    { tab: "", period: "", page: "" },
    { tab: "toString", period: "past", page: "0" },
    { tab: ["favorites"], period: ["ended"], page: ["2"] },
  ])("%o は既定の値になる", (params) => {
    expect(parseMyPageSearch(params)).toEqual(defaults);
  });
});

describe("buildMyPageUrl", () => {
  it.each([
    ["/mypage", {}],
    ["/mypage?tab=favorites", { tab: "favorites" }],
    [
      "/mypage?tab=registered&period=ended&page=3",
      { tab: "registered", period: "ended", page: "3" },
    ],
  ])("%s を作り、読み直しても同じ条件になる", (url, params) => {
    const search = parseMyPageSearch(params);
    expect(buildMyPageUrl(search)).toBe(url);
    const query = new URL(url, "http://app.invalid").searchParams;
    expect(parseMyPageSearch(Object.fromEntries(query))).toEqual(search);
  });
});
