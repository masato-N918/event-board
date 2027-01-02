# event-board（つどいば）

勉強会や交流会などのイベントを掲示し、定員つきで参加者を募集できるアプリです。
誰でも主催者にも参加者にもなれます。

> 開発中です。アプリの機能はひととおり動きます。AWS での動作確認はこれから行います。

## 主な機能

- イベントの投稿・検索・画像の掲載
- 定員と締切のある参加申込
- お気に入り、いいね、コメント
- 主催・申込済み・お気に入りをまとめたマイページ

## 技術スタック

Next.js / TypeScript / PostgreSQL / Prisma / AWS（ECS Fargate、RDS、S3、CloudFront）/ Terraform

## 起動のしかた

必要なもの：Node.js 24.24.0（`.nvmrc` と同じ版）、Docker

```bash
cp .env.example .env          # 設定ファイルを作る（最初の1回だけ）
npm ci
docker compose up -d --wait   # DB を起動する
npm run db:deploy             # DB にマイグレーションを適用する
npm run db:seed               # 開発用のデータを作る（省略してもよい）
npm run dev
```

http://localhost:3000 を開くとイベントの一覧が表示されます。

| コマンド | 内容 |
|---|---|
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier で整形 / 確認だけ |
| `npm run typecheck` | 型チェック |
| `npm test` | テスト。DB を起動しておく。開発用とは別の `event_board_test` を自動で作って使う |
| `npm run test:e2e` | 画面を操作するテスト。DB を起動しておく。最初の1回だけ、先に `npx playwright install chromium` でブラウザを入れる |
| `npm run build` | 本番用のビルド |
| `npm run db:migrate` | `prisma/schema.prisma` の変更からマイグレーションを作り、適用する |
| `npm run db:seed` | 開発用のデータを作り直す。`npm run db:seed -- --large` で、測定用にイベント1,000件・ユーザー100人にする |
| `npm run db:validate` | `prisma/schema.prisma` の書き方に誤りがないか確かめる |
| `npm run db:generate` | Prisma のコードを作り直す。ブランチを切り替えて型が合わないときに使う |
| `docker compose down` | DB を止める。データは残る |

開発用のアカウントは `haruka@seed.example`（主催者）、`minami@seed.example`、`kenta@seed.example` の3つで、パスワードはどれも `password` です。`db:seed` はこの PC の DB でだけ動き、`@seed.example` のユーザーとそのイベントだけを作り直します。

`npm ci` のときに出る ESLint の `ERESOLVE` の警告は、動作に影響しません。

## ドキュメント

| 文書 | 内容 |
|---|---|
| [要件定義書](docs/01_requirements.md) | 目的、スコープ、非機能要件、技術スタック |
| [機能一覧](docs/02_features/00_feature_list.md) | 機能と主な業務ルール。各機能定義書へのリンク |
| [画面設計書](docs/03_screens.md) | 画面の一覧、画面遷移図、各画面の内容 |
| [データ設計書](docs/04_database.md) | ER 図、テーブル、制約、同時実行の守り方 |
| [実装規約](docs/05_coding_rules.md) | フォルダ構成、命名、処理の分担 |
| [インフラ設計書](docs/06_infrastructure.md) | AWS の構成、構築と削除の手順、費用の目安 |
| [開発計画](docs/07_dev_plan.md) | 段階とテスト方針 |

開発の進め方は [CLAUDE.md](CLAUDE.md) を参照してください。
