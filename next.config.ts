import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 使っているフレームワークを、応答ヘッダーでわざわざ知らせない
  poweredByHeader: false,
  // 開発ルールは CLAUDE.md にまとめるため、AGENTS.md を自動で作らせない
  agentRules: false,
  // 既定では、開発中に Server Action の引数（パスワードを含む）がターミナルに出る
  logging: { serverFunctions: false },
  experimental: { agentUpgrade: false },
};

export default nextConfig;
