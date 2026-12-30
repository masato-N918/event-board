import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// CI や本番では .env を置かず、環境変数で直接渡す
if (existsSync(".env")) process.loadEnvFile(".env");

/** 環境変数がそろっていなければ undefined を返す。generate や validate は DB なしで動かすため。 */
function buildDatabaseUrl(): string | undefined {
  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_SSL } = process.env;
  if (!DB_HOST || !DB_PORT || !DB_NAME || !DB_USER || !DB_PASSWORD) return undefined;

  const url = new URL(`postgresql://${DB_HOST}:${DB_PORT}/${DB_NAME}`);
  url.username = encodeURIComponent(DB_USER);
  url.password = encodeURIComponent(DB_PASSWORD);
  // 「disable」と明示されたとき以外は、証明書まで検証する
  if (DB_SSL === "disable") {
    url.searchParams.set("sslmode", "disable");
  } else {
    url.searchParams.set("sslmode", "require");
    url.searchParams.set("sslaccept", "strict");
  }
  return url.href;
}

const url = buildDatabaseUrl();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  ...(url ? { datasource: { url } } : {}),
});
