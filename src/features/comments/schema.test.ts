import { describe, expect, it } from "vitest";
import { commentSchema } from "@/features/comments/schema";

describe("commentSchema", () => {
  it("前後の空白を除き、改行を LF にそろえる", () => {
    expect(commentSchema.parse({ body: " 1行目\r\n2行目 \n" })).toEqual({ body: "1行目\n2行目" });
  });

  it.each(["あ".repeat(500), "😀".repeat(500), `${"あ".repeat(499)}\r\nい`.slice(1)])(
    "500文字までは受け付ける",
    (body) => {
      expect(commentSchema.safeParse({ body }).success).toBe(true);
    },
  );

  it.each(["", " 　\n", "あ".repeat(501), "a\0b", undefined, 1])("%j は誤りになる", (body) => {
    const result = commentSchema.safeParse({ body });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "コメントは1〜500文字で入力してください",
    ]);
  });
});
