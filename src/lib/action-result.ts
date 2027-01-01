/** エラーコードの一覧は docs/05_coding_rules.md の5章にある。使う機能を作る段階で追加する。 */
export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "EMAIL_TAKEN"
  | "INVALID_CREDENTIALS"
  | "LOGIN_LOCKED"
  | "EVENT_STARTED"
  | "CAPACITY_BELOW_COUNT"
  | "IMAGE_REQUIRED"
  | "IMAGE_TOO_LARGE"
  | "IMAGE_INVALID"
  | "IMAGE_UPLOAD_FAILED"
  | "OWN_EVENT"
  | "ALREADY_REGISTERED"
  | "NOT_REGISTERED"
  | "REGISTRATION_CLOSED"
  | "EVENT_FULL";

/** 想定外のエラーなど、決まった文言のない失敗に使う。 */
export const UNEXPECTED_ERROR_MESSAGE = "問題が発生しました。時間をおいて、もう一度お試しください";

/** 想定内の失敗は、例外ではなくこの形で返す。 */
export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; code: ErrorCode; fieldErrors?: Record<string, string[]> };
