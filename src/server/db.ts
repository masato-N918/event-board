import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "@/server/env";

function createClient(): PrismaClient {
  const env = getEnv();
  const adapter = new PrismaPg({
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    // Prisma は日時をタイムゾーンなしで送る。DB の既定が UTC でなくても、ずれないようにする
    options: "-c TimeZone=UTC",
    ssl: env.DB_SSL === "verify-full" ? { rejectUnauthorized: true } : false,
  });
  return new PrismaClient({ adapter });
}

// 開発中はファイルを保存するたびに読み込み直される。接続が増え続けないよう globalThis に置く
const store = globalThis as typeof globalThis & { prismaClient?: PrismaClient };

export function getDb(): PrismaClient {
  store.prismaClient ??= createClient();
  return store.prismaClient;
}
