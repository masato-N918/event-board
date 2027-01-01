import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 使っているフレームワークを、応答ヘッダーでわざわざ知らせない
  poweredByHeader: false,
  // 開発ルールは CLAUDE.md にまとめるため、AGENTS.md を自動で作らせない
  agentRules: false,
  // 既定では、開発中に Server Action の引数（パスワードを含む）がターミナルに出る
  logging: { serverFunctions: false },
  experimental: {
    agentUpgrade: false,
    // 既定の 1MB では、5MB までの画像を受け取れない。画像以外の入力の分も含める
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
