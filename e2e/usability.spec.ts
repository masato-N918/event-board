import { expect, type Locator, type Page } from "@playwright/test";
import { PASSWORD, postEvent, unique, test } from "./support/actions";

const FAVORITES_URL = "/mypage?tab=favorites";

async function addFavorite(page: Page, eventUrl: string): Promise<void> {
  await page.goto(eventUrl);
  const button = page.getByRole("button", { name: "お気に入り" });
  // 結果を待たずに見た目が変わるため、サーバーの応答まで待つ
  const saved = page.waitForResponse((response) => response.request().method() === "POST");
  await button.click();
  await saved;
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** `Tab` だけで移動する。たどり着けなければ失敗する。 */
async function tabTo(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

test("未ログインで開いた画面に、ログインしたあとで戻る", async ({ joinAs }) => {
  const { page, email } = await joinAs("利用者");
  await page.getByRole("button", { name: "ログアウト" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "ログイン" })).toBeVisible();

  await page.goto(FAVORITES_URL);
  await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
  await page.getByLabel("メールアドレス").fill(email);
  await page.getByLabel("パスワード").fill(PASSWORD);
  await page.getByRole("button", { name: "ログイン" }).click();

  await expect(page).toHaveURL(FAVORITES_URL);
  await expect(page.getByText("お気に入りのイベントはありません")).toBeVisible();
});

test("お気に入りは、再読み込みしても残り、マイページに出る", async ({ joinAs }) => {
  const organizer = await joinAs("主催者");
  const { page } = await joinAs("利用者");
  const { title, url } = await postEvent(organizer.page);
  await addFavorite(page, url);

  await page.reload();
  await expect(page.getByRole("button", { name: "お気に入り" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.goto(FAVORITES_URL);
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});

test("開催中止のイベントは、詳細を開けず、お気に入りから外せる", async ({ joinAs }) => {
  const organizer = await joinAs("主催者");
  const { page } = await joinAs("利用者");
  const { title, url } = await postEvent(organizer.page);
  await addFavorite(page, url);

  await organizer.page.getByRole("button", { name: "削除" }).click();
  await organizer.page
    .getByRole("dialog", { name: "このイベントを削除しますか？" })
    .getByRole("button", { name: "削除する" })
    .click();
  await expect(organizer.page.getByRole("status")).toHaveText("イベントを削除しました");

  await page.goto(FAVORITES_URL);
  const card = page.getByRole("article").filter({ hasText: title });
  await expect(card.getByText("開催中止")).toBeVisible();
  await expect(card.getByRole("link")).toHaveCount(0);
  await card.getByRole("button", { name: "お気に入りから外す" }).click();
  await expect(page.getByRole("status")).toHaveText("お気に入りから外しました");
  await expect(card).toHaveCount(0);
});

test("入力に誤りがあると、最初の誤りの欄へ移り、入力した内容が残る", async ({ joinAs }) => {
  const { page } = await joinAs("主催者");
  await page.goto("/events/new");
  await page.getByLabel("タイトル").fill("もくもく会");
  await page.getByLabel("定員").fill("0");
  await page.getByRole("button", { name: "投稿する" }).click();

  await expect(page.getByLabel("説明")).toBeFocused();
  await expect(page.getByLabel("説明")).toHaveAccessibleDescription(
    "説明は1〜2,000文字で入力してください",
  );
  await expect(page.getByText("定員は1〜1,000の整数で入力してください")).toBeVisible();
  await expect(page.getByLabel("タイトル")).toHaveValue("もくもく会");
  await expect(page.getByLabel("定員")).toHaveValue("0");
});

test("キーボードだけで、申し込みと、取り消しの確認ができる", async ({ joinAs }) => {
  const organizer = await joinAs("主催者");
  const { page } = await joinAs("参加者");
  const { url } = await postEvent(organizer.page);
  await page.goto(url);
  await tabTo(page, page.getByRole("button", { name: "申し込む" }));
  await page.keyboard.press("Enter");
  await expect(page.getByText("申込済みです")).toBeVisible();

  const open = page.getByRole("button", { name: "申込を取り消す" });
  const dialog = page.getByRole("dialog", { name: "申込を取り消しますか？" });
  await tabTo(page, open);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.getByText("申込済みです")).toBeVisible();
});

test("幅 360px でも横にスクロールせず、メニューを開ける", async ({ joinAs }) => {
  const { page } = await joinAs("主催者");
  // 途中で改行できない、上限いっぱいの長さの文字列
  const title = unique("W".repeat(51));
  const { url } = await postEvent(page, { title });

  await page.setViewportSize({ width: 360, height: 740 });
  const list = `/?q=${encodeURIComponent(title)}`;
  for (const path of [list, url, `${url}/edit`, `${url}/attendees`, "/events/new", "/mypage"]) {
    await page.goto(path);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, `${path} の幅`).toBeLessThanOrEqual(360);
  }

  const link = page.getByRole("banner").getByRole("link", { name: "マイページ" });
  await expect(link).toBeHidden();
  await page.getByRole("button", { name: "メニュー" }).click();
  await expect(link).toBeVisible();
});
