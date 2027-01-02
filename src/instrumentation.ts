/** サーバーの起動時に1回だけ呼ばれる。終わるまで、アクセスは処理されない。 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getEnv } = await import("@/server/env");
    try {
      // 設定の不足に、最初のアクセスより前に気づけるようにする
      getEnv();
    } catch (error) {
      // 例外を投げるだけでは Next.js が終了せず、500 を返し続けるため、ここで止める
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
    if (process.env.NODE_ENV === "production") {
      const { warmUp } = await import("@/server/warm-up");
      await warmUp();
    }
  }
}
