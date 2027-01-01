import { type ErrorCode, UNEXPECTED_ERROR_MESSAGE } from "@/lib/action-result";

/** 文言は docs/02_features/F07_comment_like.md の9章に合わせる。 */
export function getCreateCommentErrorMessage(code: ErrorCode): string {
  return code === "NOT_FOUND" ? "イベントが見つかりません" : UNEXPECTED_ERROR_MESSAGE;
}

export function getDeleteCommentErrorMessage(code: ErrorCode): string {
  if (code === "NOT_FOUND") return "コメントが見つかりません";
  if (code === "FORBIDDEN") return "自分のコメントだけ削除できます";
  return UNEXPECTED_ERROR_MESSAGE;
}
