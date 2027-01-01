export const PAGE_SIZE = 20;

/** URL の `page` を読む。形式の誤った値は1ページ目とする。 */
export function parsePage(value: unknown): number {
  // 桁を限るのは、大きすぎる数で DB の範囲を超えないようにするため
  return typeof value === "string" && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
}

export function countPages(total: number): number {
  return Math.ceil(total / PAGE_SIZE);
}
