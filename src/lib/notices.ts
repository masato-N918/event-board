/** 操作に成功したあと、移った先の画面に出す文言（docs/03_screens.md の3章）。 */
const NOTICES = {
  created: "イベントを投稿しました",
  updated: "イベントを保存しました",
  deleted: "イベントを削除しました",
  registered: "申し込みました",
  unregistered: "申込を取り消しました",
  commented: "コメントを投稿しました",
  uncommented: "コメントを削除しました",
  unfavorited: "お気に入りから外しました",
};

export type NoticeKey = keyof typeof NOTICES;

/** URL の `notice` から文言を選ぶ。URL は誰でも作れるため、決まった文言だけを返す。 */
export function getNotice(value: unknown): string | null {
  return typeof value === "string" && Object.hasOwn(NOTICES, value)
    ? NOTICES[value as NoticeKey]
    : null;
}

export function withNotice(path: string, key: NoticeKey): string {
  return `${path}${path.includes("?") ? "&" : "?"}notice=${key}`;
}
