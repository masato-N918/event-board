import { parseDateTimeInput } from "@/lib/date-time";
import { EVENT_CATEGORIES, type EventCategory } from "@/lib/event-category";
import { normalizeText } from "@/lib/normalize-text";
import { parsePage } from "@/lib/pagination";
import { countCharacters } from "@/lib/text-length";

const KEYWORD_MAX = 100;

/** 一覧の条件。指定のないものは `null`。 */
export type EventConditions = {
  q: string | null;
  category: EventCategory | null;
  /** 日本時間の日付（`YYYY-MM-DD`）。当日を含む */
  from: string | null;
  to: string | null;
  available: boolean;
};

export type EventSearch = {
  conditions: EventConditions;
  page: number;
  /** 空でなければ、検索せずに0件とする */
  errors: { q?: string; to?: string };
};

type RawParams = Record<string, string | string[] | undefined>;

function parseKeyword(value: unknown): string | null {
  // NUL 文字は DB に渡せず、含むイベントもないため、形式の誤りとして扱う
  if (typeof value !== "string" || value.includes("\0")) return null;
  return normalizeText(value) || null;
}

function parseDate(value: unknown): string | null {
  return typeof value === "string" && /^[1-9]/.test(value) && parseDateTimeInput(`${value}T00:00`)
    ? value
    : null;
}

/** URL は手で書き換えられるため、形式の誤った値は、エラーにせず指定がないものとする。 */
export function parseEventSearch(params: RawParams): EventSearch {
  const conditions: EventConditions = {
    q: parseKeyword(params.q),
    category: EVENT_CATEGORIES.find((category) => category === params.category) ?? null,
    from: parseDate(params.from),
    to: parseDate(params.to),
    available: params.available === "1",
  };
  const { q, from, to } = conditions;
  const errors: EventSearch["errors"] = {};
  if (q && countCharacters(q) > KEYWORD_MAX) {
    errors.q = `キーワードは${KEYWORD_MAX}文字以内で入力してください`;
  }
  // 桁数のそろった日付なので、文字列のまま前後を比べられる
  if (from && to && to < from) {
    errors.to = "開催日の「まで」は「から」以降にしてください";
  }
  return { conditions, page: parsePage(params.page), errors };
}

/** 条件を残したまま、ページだけを変えた URL を作る。 */
export function buildEventListUrl(conditions: EventConditions, page: number): string {
  const params = new URLSearchParams();
  for (const name of ["q", "category", "from", "to"] as const) {
    const value = conditions[name];
    if (value) params.set(name, value);
  }
  if (conditions.available) params.set("available", "1");
  if (page > 1) params.set("page", String(page));
  return params.size > 0 ? `/?${params}` : "/";
}
