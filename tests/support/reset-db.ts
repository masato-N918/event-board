import { getDb } from "@/server/db";
import { TEST_DB_NAME } from "./test-env";

/** すべてのテーブルを空にする。テストどうしが影響しないよう、各テストの前に呼ぶ。 */
export async function resetDb(): Promise<void> {
  const db = getDb();
  const rows = await db.$queryRaw<{ name: string }[]>`SELECT current_database()::text AS name`;
  if (rows[0]?.name !== TEST_DB_NAME) throw new Error("テスト用ではない DB は空にできません");
  await db.$executeRaw`
    TRUNCATE users, sessions, login_attempts, events,
      event_registrations, event_favorites, event_likes, comments`;
}
