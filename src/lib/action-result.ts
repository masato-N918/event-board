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
  | "OWN_EVENT"
  | "ALREADY_REGISTERED"
  | "NOT_REGISTERED"
  | "REGISTRATION_CLOSED"
  | "EVENT_FULL";

/** 想定内の失敗は、例外ではなくこの形で返す。 */
export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; code: ErrorCode; fieldErrors?: Record<string, string[]> };
