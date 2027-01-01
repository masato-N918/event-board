import { existsSync } from "node:fs";

/** 開発用のデータを壊さないよう、.env の値に関係なく、テストでは必ずこの DB を使う。 */
export const TEST_DB_NAME = "event_board_test";

export function loadTestEnv(): void {
  if (existsSync(".env")) process.loadEnvFile(".env");
  process.env.DB_NAME = TEST_DB_NAME;
  // テストが本物の S3 につながらないようにする
  process.env.IMAGE_STORAGE = "local";
}
