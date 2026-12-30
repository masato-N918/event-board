import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { loadTestEnv, TEST_DB_NAME } from "./test-env";

/** テスト用の DB がなければ作り、マイグレーションを適用する。 */
export default async function globalSetup(): Promise<void> {
  loadTestEnv();

  const client = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: "postgres",
  });
  try {
    await client.connect();
  } catch (cause) {
    throw new Error(
      "テスト用の DB に接続できません。docker compose up -d --wait で起動してください",
      {
        cause,
      },
    );
  }
  try {
    const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      TEST_DB_NAME,
    ]);
    if (rowCount === 0) await client.query(`CREATE DATABASE ${TEST_DB_NAME}`);
  } finally {
    await client.end();
  }

  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    stdio: ["ignore", "ignore", "inherit"],
  });
}
