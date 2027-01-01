import { parsePage } from "@/lib/pagination";

export const MY_PAGE_TABS = ["hosted", "registered", "favorites"] as const;
export const MY_PAGE_PERIODS = ["upcoming", "ended"] as const;

export type MyPageTab = (typeof MY_PAGE_TABS)[number];
export type MyPagePeriod = (typeof MY_PAGE_PERIODS)[number];
export type MyPageSearch = { tab: MyPageTab; period: MyPagePeriod; page: number };

/** URL は手で書き換えられるため、誤った値は、エラーにせず既定の値とする。 */
export function parseMyPageSearch(
  params: Record<string, string | string[] | undefined>,
): MyPageSearch {
  return {
    tab: MY_PAGE_TABS.find((tab) => tab === params.tab) ?? "hosted",
    period: MY_PAGE_PERIODS.find((period) => period === params.period) ?? "upcoming",
    page: parsePage(params.page),
  };
}

/** 既定の値は URL に書かない。 */
export function buildMyPageUrl({ tab, period, page }: MyPageSearch): string {
  const params = new URLSearchParams();
  if (tab !== "hosted") params.set("tab", tab);
  if (period !== "upcoming") params.set("period", period);
  if (page > 1) params.set("page", String(page));
  return params.size > 0 ? `/mypage?${params}` : "/mypage";
}
