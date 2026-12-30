/** サーバーの起動時に1回だけ呼ばれる。設定の不足に、最初のアクセスより前に気づけるようにする。 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getEnv } = await import("@/server/env");
    try {
      getEnv();
    } catch (error) {
      // 例外を投げるだけでは Next.js が終了せず、500 を返し続けるため、ここで止める
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  }
}
