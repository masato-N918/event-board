import { execFileSync } from "node:child_process";
import { Client } from "pg";

/** 環境変数の値で DB につなぐ。先に `loadTestEnv` を呼んでおく。 */
export function createClient(database = process.env.DB_NAME): Client {
  return new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database,
  });
}

/** テスト用の DB がなければ作り、マイグレーションを適用する。 */
export async function prepareDatabase(): Promise<void> {
  const client = createClient("postgres");
  try {
    await client.connect();
  } catch (cause) {
    throw new Error(
      "テスト用の DB に接続できません。docker compose up -d --wait で起動してください",
      { cause },
    );
  }
  try {
    const name = process.env.DB_NAME ?? "";
    const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (rowCount === 0) await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
  } finally {
    await client.end();
  }

  execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    stdio: ["ignore", "ignore", "inherit"],
  });
}
