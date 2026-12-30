---
name: quality-check
description: event-board（イベント掲示アプリ：Next.js + Prisma + PostgreSQL、画像は S3、AWS は CloudFront / ALB / ECS Fargate / RDS）の品質チェックを行う。lint・型チェック・ビルド・テスト・依存の脆弱性チェックを実行し、docs/ と実装の食い違い、バグ（特に認可・定員や件数の整合性・N+1）、実装規約やベストプラクティスからのずれを洗い出して、優先度つきで報告する。「品質チェックして」「レビューして」「lint かけて」「よくない点を指摘して」「ベストプラクティスから外れていないか見て」「ドキュメントと実装がずれていないか確認して」など、コードの品質・正しさ・規約への適合を確かめたい依頼では、対象範囲や言い方が違っても必ずこのスキルを使うこと。
---

# 品質チェック（event-board）

**機械的なチェック**と**コードを読むレビュー**の両方から確認し、直すべき点を優先度つきで報告するためのスキル。

このプロジェクトは `docs/07_dev_plan.md` の段階順に作っている。指摘には**なぜ問題なのか**を添える。まだ着手していない段階の機能が無いことは指摘しない。

## 基本方針

- **修正はしない。報告までを行う。** 直す場合は CLAUDE.md の運用（Issue → ブランチ → PR）に従い、別の作業として進める。plan モードで呼ばれた場合は、報告内容を計画ファイルに書く。
- **推測で指摘しない。** バグとして挙げるのは、コードの流れを追い、「どういう操作をすると何が起きるか」を具体的に書けるものだけにする。確信が持てないものは「要確認」と明記する。
- **lint の出力をそのまま並べない。** 意味のあるものだけを要約する。
- ユーザーに見せる文章とコマンドの説明はすべて日本語で書く。

## 手順

### 0. 対象範囲の確認

依頼で範囲が指定されていればそれに従う。指定がなければリポジトリ全体を対象にする。

- ブランチの差分だけを見る場合：`git diff main...HEAD`
- `gh issue list --state open` で未対応の Issue を確認し、同じ指摘には「Issue #番号 で対応予定」と添える。

### 1. 機械的なチェック

1つが失敗しても残りは続ける。該当するスクリプトやフォルダが無ければ「未導入」と報告する。互いに影響しないものは同時に実行してよい。

| チェック | コマンド | 備考 |
|---|---|---|
| lint | `npm run lint` | 0 件であること |
| 整形 | `npm run format:check` | |
| 型チェック | `npm run typecheck` | |
| ビルド | `npm run build` | |
| テスト | `npm test` | Windows では PowerShell から実行する（Git Bash だと Vitest が失敗することがある）。Docker が必要なテストは、未起動なら「未実行」と報告し、勝手に起動しない |
| E2E | `npm run test:e2e` | 画面に関わる変更があるとき |
| 依存の脆弱性 | `npm audit` | high / critical を中心に報告 |
| Prisma の定義 | `npx prisma validate` | |
| Docker Compose の構文 | `docker compose config -q` | |
| Terraform | `terraform -chdir=infra fmt -check -recursive` と `terraform -chdir=infra validate` | 未初期化なら先に `init -backend=false` |
| 改行コード | `git ls-files --eol` | `*.sh`・`*.sql` が `i/lf` であること |
| 秘密情報の混入 | `git ls-files` に `.env`・`*.tfstate`・`*.tfvars`（`.example` 以外）が無いか。アクセスキー（`AKIA`）・AWS アカウント ID・パスワードの直書きが無いか | |

**AWS に接続する操作（`terraform plan` / `apply`、`aws` CLI での変更）と、DB の中身を消す操作（`prisma migrate reset` など）は実行しない。**

### 2. ドキュメントと実装の整合性

| ドキュメント | 照らし合わせる場所 |
|---|---|
| `docs/02_features/` の業務ルール・入力項目・受け入れ条件 | `src/server/`、Server Actions、Zod の定義。**受け入れ条件を1つずつ**確認する |
| `docs/01_requirements.md` の非機能要件・技術スタック | 認証・権限、Cookie の属性、`package.json`、Docker イメージのタグ |
| `docs/03_screens.md` | `src/app/`・`src/components/` |
| `docs/04_database.md` | `prisma/schema.prisma`、`prisma/migrations/` |
| `docs/05_coding_rules.md` | コード全体 |
| `docs/06_infrastructure.md` | `infra/`、`Dockerfile`、`docker-compose.yml` |
| `README.md` の起動手順 | 実際の起動方法 |

食い違いを見つけたら、どちらに合わせるべきかも判断して書く。

### 3. コードレビュー

具体的な確認項目は [references/checklist.md](references/checklist.md) にある。特に次を優先する：

- **権限**：Server Action を直接呼ばれても、他人のイベント・コメントを変更できないか。参加者一覧やメールアドレスが、見せてはいけない相手に渡らないか
- **定員と件数の整合性**：同時申込、連打、キャンセルと申込の重なり、定員の変更と申込の重なりで、数がずれないか
- **日時の境界**：締切・開始の瞬間の扱いがルールどおりか。判定がサーバー側の時刻か。タイムゾーンがずれないか
- **キャッシュ**：更新後に古い表示が残らないか。ログインユーザーごとの情報が、ほかの人と共有されないか
- **性能**：一覧で件数分の SQL が発行されていないか

## 報告の形式

指摘には必ず `[ファイル名:行](パス#L行)` の形でリンクを付ける。

```markdown
## 実行したチェックの結果
| チェック | 結果 |
|---|---|

## A. バグ（優先度：高）
1. **（何が起きるかを一言で）** — [ファイル:行](リンク)
   （どういう操作で起きるか → なぜ起きるか → 対策の方向性）

## B. ドキュメントと実装のずれ

## C. 規約・ベストプラクティスとのずれ（優先度：中〜低）

## 修正の進め方（提案）
（1 Issue ＝ 1 PR の単位で、おすすめの順番に並べる）
```

最後に、**最初に何から手をつけるとよいか**を理由つきで1つだけ勧める。
