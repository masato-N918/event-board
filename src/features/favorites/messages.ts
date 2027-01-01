import { type ErrorCode, UNEXPECTED_ERROR_MESSAGE } from "@/lib/action-result";

/** 文言は docs/02_features/F06_favorite.md の9章に合わせる。 */
export function getFavoriteErrorMessage(code: ErrorCode): string {
  return code === "NOT_FOUND" ? "イベントが見つかりません" : UNEXPECTED_ERROR_MESSAGE;
}
