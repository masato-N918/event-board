import "server-only";
import { getDb } from "@/server/db";

const TIMEOUT_MS = 5000;

/**
 * 起動時に、DB への接続と Prisma の準備を済ませる。最初に開いた人を待たせないため。
 * DB が一時的に使えなくてもサーバーは起動させたいので、失敗や時間切れでも例外にしない。
 */
export async function warmUp(): Promise<void> {
  const query = getDb().event.findFirst({ select: { id: true } });
  const timeout = new Promise((_resolve, reject) => {
    setTimeout(reject, TIMEOUT_MS).unref();
  });
  try {
    await Promise.race([query, timeout]);
  } catch {
    // 接続先が含まれることがあるため、エラーの中身は出さない
    console.warn("起動時に DB を準備できませんでした。最初のアクセスでつなぎ直します");
  }
}
