import { afterAll, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { TEST_DB_NAME } from "./support/test-env";

describe("DB への接続", () => {
  afterAll(() => getDb().$disconnect());

  it("テスト用の DB につながる", async () => {
    const rows = await getDb().$queryRaw<
      { name: string }[]
    >`SELECT current_database()::text AS name`;
    expect(rows).toEqual([{ name: TEST_DB_NAME }]);
  });

  it("本番と同じ PostgreSQL 18 を使っている", async () => {
    const rows = await getDb().$queryRaw<
      { version: number }[]
    >`SELECT current_setting('server_version_num')::int AS version`;
    expect(Math.floor((rows[0]?.version ?? 0) / 10000)).toBe(18);
  });

  it("何度呼んでも同じ接続を使い回す", () => {
    expect(getDb()).toBe(getDb());
  });
});
