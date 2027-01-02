import { defineConfig, devices } from "@playwright/test";
import { E2E_DB_NAME, loadTestEnv } from "./tests/support/test-env";

// ここで決めた環境変数は、下で起動するサーバーにも引き継がれ、.env より優先される
loadTestEnv(E2E_DB_NAME);

// 開発用のサーバー（3000）とは別にする
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/support/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // 増やしすぎると1本ごとに時間がかかり、制限時間を超えやすくなる
  workers: 3,
  // やり直して通ると、不安定なテストに気づけない
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "ja-JP",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // 本番用のビルドは Cookie に Secure を付ける。HTTP の localhost でも保存する Chromium で確かめる
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: {
    command: `npm run build && npm run start -- --hostname localhost --port ${PORT}`,
    // globalSetup より先に起動するため、DB がなくても開ける画面で確かめる
    url: `${baseURL}/login`,
    // 開発用の DB につながったサーバーを、誤って使わない
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
