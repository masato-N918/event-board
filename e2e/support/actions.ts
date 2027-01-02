import { randomUUID } from "node:crypto";
import { type BrowserContext, expect, type Page, test as base } from "@playwright/test";
import { toDateTimeInput } from "@/lib/date-time";

export const PASSWORD = "correct-password";

/** ほかのテストと重ならない文字列にする。同時に実行しても、互いのデータと間違えないため。 */
export const unique = (text: string) => `${text}-${randomUUID().slice(0, 8)}`;

const hoursLater = (hours: number) =>
  toDateTimeInput(new Date(Date.now() + hours * 60 * 60 * 1000));

export type Member = { page: Page; name: string; email: string };

type Fixtures = {
  /** 別のブラウザを開き、新しいユーザーとして登録する。 */
  joinAs: (label: string) => Promise<Member>;
};

export const test = base.extend<Fixtures>({
  joinAs: async ({ browser }, provide) => {
    const contexts: BrowserContext[] = [];
    await provide(async (label) => {
      const context = await browser.newContext();
      contexts.push(context);
      const page = await context.newPage();
      const name = unique(label);
      const email = `${randomUUID()}@example.com`;
      await page.goto("/signup");
      await page.getByLabel("表示名").fill(name);
      await page.getByLabel("メールアドレス").fill(email);
      await page.getByLabel("パスワード").fill(PASSWORD);
      await page.getByRole("button", { name: "登録する" }).click();
      await expect(page.getByRole("banner").getByText(name)).toBeVisible();
      return { page, name, email };
    });
    // 自分で開いたものは自動では閉じられず、次のテストまで残る
    await Promise.all(contexts.map((context) => context.close()));
  },
});

type EventOptions = {
  title?: string;
  description?: string;
  capacity?: number;
  image?: Buffer;
};

/** 画面からイベントを投稿し、詳細の URL を返す。 */
export async function postEvent(page: Page, options: EventOptions = {}) {
  const title = options.title ?? unique("もくもく会");
  await page.goto("/events/new");
  await page.getByLabel("タイトル").fill(title);
  await page.getByLabel("説明").fill(options.description ?? "静かに集中する会です。");
  await page.getByLabel("カテゴリ").selectOption({ label: "勉強会" });
  await page.getByLabel("開始日時").fill(hoursLater(48));
  await page.getByLabel("終了日時").fill(hoursLater(50));
  await page.getByLabel("場所").fill("さくら市民会館");
  await page.getByLabel("定員").fill(String(options.capacity ?? 10));
  await page.getByLabel("申込締切").fill(hoursLater(24));
  if (options.image) {
    await page
      .getByLabel("画像（任意）")
      .setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: options.image });
  }
  await page.getByRole("button", { name: "投稿する" }).click();
  await expect(page.getByRole("status")).toHaveText("イベントを投稿しました");
  return { title, url: new URL(page.url()).pathname };
}

export async function register(page: Page, eventUrl: string): Promise<void> {
  await page.goto(eventUrl);
  await page.getByRole("button", { name: "申し込む" }).click();
  await expect(page.getByRole("status")).toHaveText("申し込みました");
}

export async function postComment(page: Page, eventUrl: string, body: string): Promise<void> {
  await page.goto(eventUrl);
  await page.getByLabel("コメントを書く").fill(body);
  await page.getByRole("button", { name: "コメントする" }).click();
  await expect(page.getByRole("status")).toHaveText("コメントを投稿しました");
}
