/** 値は DB の `event_category` と同じ。画面にはこの順で並べる。 */
export const EVENT_CATEGORIES = [
  "study",
  "social",
  "sports",
  "arts",
  "community",
  "other",
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  study: "勉強会",
  social: "交流会",
  sports: "スポーツ",
  arts: "音楽・アート",
  community: "地域・ボランティア",
  other: "その他",
};
