# event-board

勉強会や交流会などのイベントを掲示し、定員つきで参加者を募集できるアプリです。
誰でも主催者にも参加者にもなれます。

> 開発中です。現在は要件定義の段階で、まだ動くアプリはありません。

## 主な機能（予定）

- イベントの投稿・検索・画像の掲載
- 定員と締切のある参加申込
- お気に入り、いいね、コメント
- 主催・申込済み・お気に入りをまとめたマイページ

## 技術スタック

Next.js / TypeScript / PostgreSQL / Prisma / AWS（ECS Fargate、RDS、S3、CloudFront）/ Terraform

## ドキュメント

| 文書 | 内容 |
|---|---|
| [要件定義書](docs/01_requirements.md) | 目的、スコープ、非機能要件、技術スタック |
| [機能一覧](docs/02_features/00_feature_list.md) | 機能と主な業務ルール |
| [実装規約](docs/05_coding_rules.md) | フォルダ構成、命名、処理の分担 |
| [開発計画](docs/07_dev_plan.md) | 段階とテスト方針 |

開発の進め方は [CLAUDE.md](CLAUDE.md) を参照してください。
