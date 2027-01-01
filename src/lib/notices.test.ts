import { describe, expect, it } from "vitest";
import { getNotice, withNotice } from "@/lib/notices";

describe("getNotice", () => {
  it("決まった値なら文言を返す", () => {
    expect(getNotice("created")).toBe("イベントを投稿しました");
    expect(withNotice("/mypage", "deleted")).toBe("/mypage?notice=deleted");
  });

  it.each([undefined, "", "自由な文章", "toString", ["created"]])(
    "%s なら何も出さない",
    (value) => {
      expect(getNotice(value)).toBeNull();
    },
  );
});
