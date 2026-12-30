import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 使っているフレームワークを、応答ヘッダーでわざわざ知らせない
  poweredByHeader: false,
  // 開発ルールは CLAUDE.md にまとめるため、AGENTS.md を自動で作らせない
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
