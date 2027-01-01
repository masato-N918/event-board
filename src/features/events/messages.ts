import { type ErrorCode, UNEXPECTED_ERROR_MESSAGE } from "@/lib/action-result";

/** 文言は docs/02_features/F02_event.md の9章に合わせる。 */
export const CAPACITY_MESSAGE = "定員は、現在の申込数より少なくできません";

/** 画像の欄に出す文言。docs/02_features/F04_event_image.md の9章に合わせる。 */
export const IMAGE_MESSAGES = {
  IMAGE_REQUIRED: "新しい画像を選んでください",
  IMAGE_TOO_LARGE: "画像は5MB以下にしてください",
  IMAGE_INVALID: "JPEG・PNG・WebP の画像を選んでください（大きすぎる画像は使えません）",
  IMAGE_UPLOAD_FAILED: "画像を保存できませんでした。時間をおいて、もう一度お試しください",
};

const MESSAGES: Partial<Record<ErrorCode, string>> = {
  NOT_FOUND: "イベントが見つかりません",
  FORBIDDEN: "この操作は主催者だけができます",
  EVENT_STARTED: "開始後のイベントは変更できません",
};

/** 項目に結び付かない失敗の文言。 */
export function getEventErrorMessage(code: ErrorCode): string {
  return MESSAGES[code] ?? UNEXPECTED_ERROR_MESSAGE;
}
