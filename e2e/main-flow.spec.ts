import { expect } from "@playwright/test";
import sharp from "sharp";
import { postComment, postEvent, register, test } from "./support/actions";

test("投稿から、検索・申込・コメント・満員・取り消しまでの流れ", async ({ joinAs }) => {
  const organizer = await joinAs("主催者");
  const first = await joinAs("参加者");
  const second = await joinAs("次の人");

  const image = await sharp({
    create: { width: 320, height: 180, channels: 3, background: "#c23a1c" },
  })
    .jpeg()
    .toBuffer();
  const { title, url } = await postEvent(organizer.page, { capacity: 1, image });

  await test.step("投稿した画像が表示される", async () => {
    const picture = organizer.page.getByRole("img", { name: `${title}の画像` });
    // 要素があっても、ファイルを読み込めていないことがある
    await expect
      .poll(() => picture.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBe(320);
  });

  await test.step("別のユーザーが検索で見つけて、申し込む", async () => {
    await first.page.goto("/");
    await first.page.getByLabel("キーワード").fill(title);
    await first.page.getByRole("button", { name: "検索" }).click();
    await expect(first.page.getByText("1件のイベント")).toBeVisible();
    await first.page.getByRole("link", { name: title }).click();
    await first.page.getByRole("button", { name: "申し込む" }).click();
    await expect(first.page.getByRole("status")).toHaveText("申し込みました");
    await expect(first.page.getByText("申込済みです")).toBeVisible();
    await expect(first.page.getByText("1 / 1人")).toBeVisible();
  });

  await test.step("コメントすると、件数と一覧に反映される", async () => {
    await postComment(first.page, url, "はじめて参加します");
    await expect(first.page.getByRole("heading", { name: "コメント（1件）" })).toBeVisible();
    const comment = first.page.getByRole("listitem").filter({ hasText: "はじめて参加します" });
    await expect(comment).toContainText(first.name);
  });

  await test.step("満員なら、ほかの人は申し込めない", async () => {
    await second.page.goto(url);
    await expect(second.page.getByText("満員です")).toBeVisible();
    await expect(second.page.getByRole("button", { name: "申し込む" })).toHaveCount(0);
  });

  await test.step("取り消すと、ほかの人が申し込める", async () => {
    await first.page.getByRole("button", { name: "申込を取り消す" }).click();
    const dialog = first.page.getByRole("dialog", { name: "申込を取り消しますか？" });
    await dialog.getByRole("button", { name: "申込を取り消す" }).click();
    await expect(first.page.getByRole("status")).toHaveText("申込を取り消しました");
    await register(second.page, url);
  });

  await test.step("主催者の参加者一覧に、いま申し込んでいる人だけが出る", async () => {
    await organizer.page.goto(url);
    await organizer.page.getByRole("link", { name: "参加者を見る" }).click();
    await expect(organizer.page.getByRole("cell", { name: second.name })).toBeVisible();
    await expect(organizer.page.getByRole("cell", { name: first.name })).toHaveCount(0);
  });
});
