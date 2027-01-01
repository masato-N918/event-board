import { type ErrorCode, UNEXPECTED_ERROR_MESSAGE } from "@/lib/action-result";

/** 文言は docs/02_features/F02_event.md の9章に合わせる。 */
export const CAPACITY_MESSAGE = "定員は、現在の申込数より少なくできません";

const MESSAGES: Partial<Record<ErrorCode, string>> = {
  NOT_FOUND: "イベントが見つかりません",
  FORBIDDEN: "この操作は主催者だけができます",
  EVENT_STARTED: "開始後のイベントは変更できません",
};

/** 項目に結び付かない失敗の文言。 */
export function getEventErrorMessage(code: ErrorCode): string {
  return MESSAGES[code] ?? UNEXPECTED_ERROR_MESSAGE;
}
