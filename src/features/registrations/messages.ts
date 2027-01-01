import { type ErrorCode, UNEXPECTED_ERROR_MESSAGE } from "@/lib/action-result";

/** 文言は docs/02_features/F05_registration.md の9章に合わせる。 */
const MESSAGES: Partial<Record<ErrorCode, string>> = {
  NOT_FOUND: "イベントが見つかりません",
  OWN_EVENT: "自分が主催するイベントには申し込めません",
  ALREADY_REGISTERED: "すでに申し込んでいます",
  REGISTRATION_CLOSED: "申込の受付は終了しました",
  EVENT_FULL: "満員のため申し込めませんでした",
  NOT_REGISTERED: "このイベントには申し込んでいません",
  EVENT_STARTED: "開始後は取り消せません",
};

export function getRegistrationErrorMessage(code: ErrorCode): string {
  return MESSAGES[code] ?? UNEXPECTED_ERROR_MESSAGE;
}
