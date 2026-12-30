# event-board 開発ガイド（Claude Code 用）

このリポジトリで作業するときの開発ルールです。Claude Code はこのファイルの内容に従って作業します。

## ブランチ運用（最重要）

- **`main` へ直接コミット・プッシュしない。** `main` はGitHubのルールセットで保護されており、直プッシュは拒否されます。
- 変更は**必ずGitHub Issueを立て、そのIssueに紐づくブランチ**を切って行います。
- `main` への反映は**PR（プルリクエスト）経由のマージのみ**です。

### ブランチ命名規則

`<種別>/issue-<番号>-<内容>`

| 種別 | 用途 |
| --- | --- |
| `feature/` | 新機能の追加 |
| `fix/` | バグ修正 |
| `docs/` | ドキュメントの変更 |
| `refactor/` | リファクタリング |
| `chore/` | 設定・ビルド・雑務 |

例:
- `feature/issue-12-add-registration`
- `fix/issue-15-capacity-check`
- `docs/issue-3-update-f05-registration`

## 作業の流れ

- **コミット・push・PR 作成は、ユーザーが内容を確認して指示してから行う。** ファイルを作り終えたら「できました、確認してください」で止まる。
- PR のマージもユーザーの指示を待つ。

```bash
# 1. Issueを立てる（番号を確認）
gh issue create

# 2. mainを最新化
git switch main
git pull --ff-only

# 3. Issueに紐づくブランチを切る
git switch -c feature/issue-<番号>-<内容>

# 4. 変更してコミット（本文に "Closes #<番号>" を書くとマージ時にIssueが自動クローズ）
git add -A
git commit

# 5. ブランチをpush
git push -u origin feature/issue-<番号>-<内容>

# 6. PRを作成
gh pr create

# 7. マージ後、ブランチを削除
gh pr merge --delete-branch
```

- コミットメッセージやPR本文に `#<番号>` を書くとIssueに紐づきます。
- `Closes #<番号>` / `Fixes #<番号>` と書くと、マージ時にIssueが自動でクローズされます。
- 機能に関わるコミットは、メッセージの先頭に機能ID（例：`F05:`）を付けると追いやすくなります。
- DB の定義（`prisma/schema.prisma`）を変えたら、マイグレーションも同じ PR でコミットします。適用済みのマイグレーションは書き換えません。

## GitHub設定メモ

- リポジトリは **public**。
- `main` はリポジトリルールセット `protect-main` で保護済み。
  - 直プッシュ禁止（PR経由のみ）
  - ブランチ削除禁止・force-push禁止
  - CI の `ci-result` と CodeQL の成功が必須（CodeQL は、エラー、または重要度 high 以上の脆弱性が見つかると失敗）。失敗したら原因を直し、テストやルールを緩めて通さない
  - レビュー承認数は **0**（ソロ開発のため、自分でPRをマージ可能）
  - オーナー（管理者）にも適用（バイパスなし）

## プロジェクト概要

イベントを掲示し、参加者を募集できるアプリ。複数のユーザーが、主催者にも参加者にもなれる。

- 画面・バックエンド: Next.js（App Router）+ TypeScript
- データベース: PostgreSQL 18 + Prisma（ローカルは Docker Compose）
- 画像: 本番は Amazon S3（非公開。署名付き URL で表示）。開発と自動テストはローカルのフォルダに保存し、AWS につながない
- バージョン: `docs/01_requirements.md` の7章で固定する。更新は専用の Issue・PR で行う
- 本番環境: AWS（CloudFront + 内部 ALB + ECS Fargate + RDS for PostgreSQL + S3）。`infra/` の Terraform で管理する
  - AWS のリソース作成は課金が発生するため、ユーザーの指示があるときだけ行い、動作確認とスクリーンショットの撮影が終わったら削除する

## 実装規約

コードを書く前に `docs/05_coding_rules.md` を読み、それに従う。特に次の3つは必ず守る。

- 本人確認と入力チェックは、画面側の有無に関係なく**サーバー側で必ず行う**。
- 定員・二重申込・いいねの重複は、アプリの事前チェックだけに頼らず、**DB の条件つき更新と一意制約で防ぐ**。
- 秘密情報をコード・ログ・ブラウザに送るデータに含めない。

## ドキュメント

`docs/` が要件・設計の正となる文書です。実装で仕様が変わったら、**同じPRでドキュメントも更新**します。

| 文書 | 役割 | 作る段階 |
| --- | --- | --- |
| `docs/01_requirements.md` | 要件定義書（目的・スコープ・非機能要件 NFR-xx） | 1 |
| `docs/02_features/00_feature_list.md` | 機能一覧と主な業務ルール | 1 |
| `docs/02_features/Fxx_*.md` | 機能定義書（業務ルール・処理・受け入れ条件） | 2 |
| `docs/03_screens.md` | 画面設計 | 2 |
| `docs/04_database.md` | データ設計 | 2 |
| `docs/05_coding_rules.md` | 実装規約 | 1 |
| `docs/06_infrastructure.md` | インフラ設計 | 2 |
| `docs/07_dev_plan.md` | 開発計画（段階とテスト方針） | 1 |

- 機能を追加するときは `docs/02_features/_template.md` を複製し、機能一覧に追記する。
- 実装に入る前に、対象機能の機能定義書を読み、受け入れ条件（10章）を満たすように作る。

## 補足

- 一度に作り込まず、1ステップずつ段階的に進めます（順番は `docs/07_dev_plan.md`）。
- **ユーザーへの返答・途中経過・報告、コミットメッセージ、PR 本文は、すべて日本語で書きます。**
