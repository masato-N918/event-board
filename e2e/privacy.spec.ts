import { expect, type Page } from "@playwright/test";
import { postComment, postEvent, register, unique, test } from "./support/actions";

/** サーバーが送った HTML を返す。画面に見えなくても、部品に渡したデータはここに含まれる。 */
async function openAndRead(page: Page, url: string): Promise<{ status: number; html: string }> {
  const response = await page.goto(url);
  if (!response) throw new Error(`応答がありません: ${url}`);
  return { status: response.status(), html: await response.text() };
}

test("説明とコメントの HTML は、文字のまま表示して実行しない", async ({ joinAs }) => {
  const { page } = await joinAs("主催者");
  const script = `<script>document.title = "実行された"</script>`;
  const image = `<img src="x" onerror="document.title = '実行された'">`;
  const { title, url } = await postEvent(page, { description: script });
  await postComment(page, url, image);

  // 画面の中の移動と、サーバーが作った HTML では、描画のしかたが違う
  await page.reload();
  await expect(page.getByText(script, { exact: true })).toBeVisible();
  await expect(page.getByText(image, { exact: true })).toBeVisible();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  await expect(page).toHaveTitle(`${title} | つどいば`);
});

test("参加者一覧は、主催者以外には見つからない画面になる", async ({ joinAs }) => {
  const organizer = await joinAs("主催者");
  const attendee = await joinAs("参加者");
  const other = await joinAs("別の人");
  const { url } = await postEvent(organizer.page);
  await register(attendee.page, url);

  const { status, html } = await openAndRead(other.page, `${url}/attendees`);
  expect(status).toBe(404);
  expect(html).not.toContain(attendee.name);
  await expect(other.page.getByRole("heading", { name: "ページが見つかりません" })).toBeVisible();
});

test("ほかの人のメールアドレスを、画面に送らない", async ({ joinAs }) => {
  const organizer = await joinAs("主催者");
  const attendee = await joinAs("参加者");
  const other = await joinAs("別の人");
  const { title, url } = await postEvent(organizer.page);
  await register(attendee.page, url);
  await postComment(attendee.page, url, "よろしくお願いします");

  const list = await openAndRead(other.page, `/?q=${encodeURIComponent(title)}`);
  const detail = await openAndRead(other.page, url);
  const attendees = await openAndRead(organizer.page, `${url}/attendees`);
  // 空の応答で通らないよう、見えるはずのものがあることも確かめる
  expect(list.html).toContain(url);
  expect(detail.html).toContain(organizer.name);
  expect(detail.html).toContain(attendee.name);
  expect(attendees.html).toContain(attendee.name);

  for (const { html } of [list, detail]) {
    expect(html).not.toContain(organizer.email);
    expect(html).not.toContain(attendee.email);
  }
  expect(attendees.html).not.toContain(attendee.email);
});

test("未ログインの人には、コメントの件数だけを送る", async ({ joinAs, page }) => {
  const organizer = await joinAs("主催者");
  const author = await joinAs("書いた人");
  const { title, url } = await postEvent(organizer.page);
  const body = unique("質問です");
  await postComment(author.page, url, body);

  const { html } = await openAndRead(page, url);
  expect(html).toContain(title);
  expect(html).not.toContain(body);
  expect(html).not.toContain(author.name);
  await expect(page.getByRole("heading", { name: "コメント（1件）" })).toBeVisible();
  await expect(page.getByRole("link", { name: "ログインしてコメントを見る" })).toBeVisible();
});
