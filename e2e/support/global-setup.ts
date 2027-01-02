import { rm } from "node:fs/promises";
import path from "node:path";
import { createClient, prepareDatabase } from "../../tests/support/prepare-database";
import { E2E_DB_NAME } from "../../tests/support/test-env";

/** E2E 用の DB を用意し、前回のデータを消す。終わったあとに中身を調べられるよう、始める前に消す。 */
export default async function globalSetup(): Promise<void> {
  await prepareDatabase();

  const client = createClient();
  await client.connect();
  try {
    const { rows: names } = await client.query<{ name: string }>(
      "SELECT current_database() AS name",
    );
    if (names[0]?.name !== E2E_DB_NAME) throw new Error("E2E 用ではない DB は空にできません");

    // 画像のフォルダは開発用と共通なので、前回の E2E で保存したものだけを消す
    const { rows } = await client.query<{ image_key: string }>(
      "SELECT image_key FROM events WHERE image_key IS NOT NULL",
    );
    for (const row of rows) await rm(path.join(".data/images", row.image_key), { force: true });
    // ほかのテーブルは users を参照しているため、一緒に空になる
    await client.query("TRUNCATE users, login_attempts CASCADE");
  } finally {
    await client.end();
  }
}
