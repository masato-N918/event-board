import { z } from "zod";
import { requiredText } from "@/lib/required-text";

export const COMMENT_MAX = 500;

export const commentSchema = z.object({
  body: requiredText(COMMENT_MAX, "コメントは1〜500文字で入力してください"),
});
