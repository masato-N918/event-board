import { existsSync } from "node:fs";

/** 開発用のデータを壊さないよう、.env の値に関係なく、テストでは必ずこれらの DB を使う。 */
export const TEST_DB_NAME = "event_board_test";
export const E2E_DB_NAME = "event_board_e2e";

type TestDbName = typeof TEST_DB_NAME | typeof E2E_DB_NAME;

export function loadTestEnv(dbName: TestDbName): void {
  if (existsSync(".env")) process.loadEnvFile(".env");
  process.env.DB_NAME = dbName;
  // テストが本物の S3 につながらないようにする
  process.env.IMAGE_STORAGE = "local";
}
