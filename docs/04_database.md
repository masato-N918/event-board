# データ設計書

PostgreSQL 18 のテーブルと制約を決めます。実装では `prisma/schema.prisma` とマイグレーションに反映します。

## 1. ER 図

```mermaid
erDiagram
  users ||--o{ sessions : "ログイン"
  users ||--o{ events : "主催"
  users ||--o{ event_registrations : "申込"
  users ||--o{ event_favorites : "保存"
  users ||--o{ event_likes : "いいね"
  users ||--o{ comments : "投稿"
  events ||--o{ event_registrations : ""
  events ||--o{ event_favorites : ""
  events ||--o{ event_likes : ""
  events ||--o{ comments : ""

  login_attempts {
    text email PK
    integer failed_count
    timestamptz last_failed_at
  }
  users {
    uuid id PK
    text display_name
    text email UK
    text password_hash
  }
  sessions {
    text token_hash PK
    uuid user_id FK
    timestamptz expires_at
  }
  events {
    uuid id PK
    uuid organizer_id FK
    text title
    event_category category
    timestamptz starts_at
    timestamptz ends_at
    timestamptz registration_deadline
    integer capacity
    integer registration_count
    text image_key
    timestamptz canceled_at
  }
  event_registrations {
    uuid event_id PK,FK
    uuid user_id PK,FK
  }
  event_favorites {
    uuid event_id PK,FK
    uuid user_id PK,FK
  }
  event_likes {
    uuid event_id PK,FK
    uuid user_id PK,FK
  }
  comments {
    uuid id PK
    uuid event_id FK
    uuid user_id FK
    text body
  }
```

## 2. 共通の決まり

| 項目 | 決まり |
|---|---|
| ID | UUID（`uuid`）。URL から件数や順番を推測されない |
| 日時 | `timestamptz(3)`。UTC で保存する |
| 文字列 | `text` とし、長さは CHECK 制約で守る。`char_length` は文字数をコードポイント単位で数えるので、アプリの数え方と一致する |
| 必須 | 「空」の欄に ○ がない列は、すべて `NOT NULL` |
| `created_at` / `updated_at` | 作成・更新の日時。`updated_at` は `users` と `events` だけに置く |

## 3. テーブル定義

### users（ユーザー）

| 列 | 型 | 空 | 説明・制約 |
|---|---|---|---|
| `id` | uuid | | 主キー |
| `display_name` | text | | 1〜30文字 |
| `email` | text | | 一意。大文字と小文字を区別し、入力のまま保存する。1〜254文字 |
| `password_hash` | text | | ハッシュ化したパスワード |
| `created_at` / `updated_at` | timestamptz | | |

### sessions（ログイン中のセッション）

| 列 | 型 | 空 | 説明・制約 |
|---|---|---|---|
| `token_hash` | text | | 主キー。Cookie の値を SHA-256 でハッシュ化したもの |
| `user_id` | uuid | | `users` への外部キー |
| `expires_at` | timestamptz | | ログインから30日後 |
| `created_at` | timestamptz | | |

### login_attempts（ログインの失敗）

| 列 | 型 | 空 | 説明・制約 |
|---|---|---|---|
| `email` | text | | 主キー。入力されたメールアドレス。1〜254文字 |
| `failed_count` | integer | | 続けて失敗した回数。1〜5 |
| `last_failed_at` | timestamptz | | 最後に失敗した日時 |

登録のないメールアドレスも記録するため、`users` への外部キーは付けない。

### events（イベント）

| 列 | 型 | 空 | 説明・制約 |
|---|---|---|---|
| `id` | uuid | | 主キー |
| `organizer_id` | uuid | | 主催者。`users` への外部キー |
| `title` | text | | 1〜60文字 |
| `description` | text | | 1〜2,000文字 |
| `category` | event_category | | 下の表 |
| `starts_at` / `ends_at` | timestamptz | | `ends_at > starts_at` |
| `location` | text | | 1〜100文字 |
| `capacity` | integer | | 1〜1,000 |
| `registration_count` | integer | | 申込数。既定は0。`0 ≦ registration_count ≦ capacity` |
| `registration_deadline` | timestamptz | | `registration_deadline <= starts_at` |
| `image_key` | text | ○ | 画像の保存名。画像がなければ空 |
| `canceled_at` | timestamptz | ○ | 主催者が削除した日時。空なら有効なイベント |
| `created_at` / `updated_at` | timestamptz | | |

`event_category`（列挙型）：

| 値 | 表示 |
|---|---|
| `study` | 勉強会 |
| `social` | 交流会 |
| `sports` | スポーツ |
| `arts` | 音楽・アート |
| `community` | 地域・ボランティア |
| `other` | その他 |

### event_registrations（申込） / event_favorites（お気に入り） / event_likes（いいね）

3つとも同じ形にする。

| 列 | 型 | 空 | 説明・制約 |
|---|---|---|---|
| `event_id` | uuid | | `events` への外部キー |
| `user_id` | uuid | | `users` への外部キー |
| `created_at` | timestamptz | | |

主キーは `(event_id, user_id)` の組。これで、1人が同じイベントに2回登録できない。

### comments（コメント）

| 列 | 型 | 空 | 説明・制約 |
|---|---|---|---|
| `id` | uuid | | 主キー |
| `event_id` | uuid | | `events` への外部キー |
| `user_id` | uuid | | 書いた人。`users` への外部キー |
| `body` | text | | 1〜500文字 |
| `created_at` | timestamptz | | |

### 制約の作り方

- CHECK 制約は `schema.prisma` に書けない。`prisma migrate dev --create-only` で作ったマイグレーションに、SQL を書き足す。
- 「開始は現在より後」のように、現在の時刻と比べる規則は DB の制約にできない。サーバー側で確認する。

## 4. 削除の扱い

| 対象 | 方法 |
|---|---|
| イベント | 行は残し、`canceled_at` に日時を入れる。画像は消して `image_key` を空にする |
| 申込・お気に入り・いいね・コメント | 行を消す。履歴は残さない |
| セッション | ログアウトで行を消す。期限切れの行は、その人が次にログインしたときに消す |
| ログインの失敗 | 成功したらその行を消す。最後の失敗から15分たった行は、だれかがログインを試みたときにまとめて消す |
| ユーザー | 退会の機能がないため消さない |

外部キーは、`sessions` を `ON DELETE CASCADE`、ほかを `ON DELETE RESTRICT` にする。

一覧・検索・詳細など、マイページ以外の読み取りには、必ず `canceled_at IS NULL` の条件を付ける。

## 5. インデックス

主キーと一意制約の分は自動で作られる。それ以外に次を作る。

| テーブル | 列 | 使うところ |
|---|---|---|
| events | `(starts_at, id)` | 一覧（開始日時の近い順）、開催日での絞り込み |
| events | `(organizer_id, starts_at, id)` | マイページの「主催」 |
| event_registrations | `(user_id)` | マイページの「申込済み」 |
| event_favorites | `(user_id)` | マイページの「お気に入り」 |
| comments | `(event_id, created_at, id)` | 詳細のコメント一覧 |
| sessions | `(user_id)` | 期限切れの行の削除 |
| login_attempts | `(last_failed_at)` | 古い行の削除 |

- キーワード検索は部分一致のため、通常のインデックスが効かない。想定の1,000件では、下の測定のとおりすべての行を調べても十分に速いため、検索用の拡張は入れない。
- いいねの件数は、`event_likes` の主キーの先頭が `event_id` なので、そのまま数えられる。

### 応答時間の測定結果（NFR-21）

2027-01-02 に、イベント1,000件・ユーザー100人のデータで測った。手順は[開発計画](07_dev_plan.md)の2章にある。

| 画面 | 当たった件数 | 中央値 | 最大 |
|---|---|---|---|
| 一覧の1ページ目 | 997 | 34〜48ms | 下の「起動直後」を参照 |
| 一覧の最後のページ | 997 | 27〜35ms | 49ms |
| 多数に当たる検索 | 994 | 43〜56ms | 82ms |
| 0件の検索 | 0 | 34〜41ms | 62ms |
| 条件を組み合わせた検索 | 25 | 42〜59ms | 92ms |

- サーバーを3回起動し直し、起動ごとに各画面を21回、1つずつ順番に開いた。中央値は、各回の1回目を除いた20回のもの。
- 環境：Core i5-1235U・メモリ 8GB の Windows 11。本番用のビルドと、Docker の PostgreSQL 18.7 を同じ PC で動かした。
- キーワード検索の SQL は、全件を調べて約14ms だった。
- **起動直後**：この測定では、サーバーを起動して最初の1回だけ1.3〜1.6秒かかった。イベントが6件の DB でも1.1〜1.3秒かかったため、データの量が原因ではない。

起動直後の遅さを減らすため、起動時に DB への接続と最初の問い合わせを済ませるようにした（`src/server/warm-up.ts`）。DB が使えないときは5秒で待つのをやめ、起動は続ける。同じ日に、起動を6回ずつくり返して測った最初の1回は次のとおり。

| 開いた時点 | 準備なし | 準備あり |
|---|---|---|
| 起動の表示が出た直後 | 705〜875ms | 728〜777ms |
| 1秒後 | 460〜532ms | 332〜401ms |

上の1.3〜1.6秒は、このときは準備なしでも再現しなかった。PC の状態で値が大きく変わるため、本番に近い環境での値は段階10で確かめる。

## 6. 同時に操作されたときの守り方

トランザクションの分離レベルは、既定の Read Committed を使う。

**申込と取り消しは、必ず `events` の行を先に更新する。** 同じイベントへの処理が順番待ちになり、互いに待ち続ける状態（デッドロック）も避けられる。

### 申込

1つのトランザクションで行う。`:now` は、処理の最初に取ったサーバーの時刻。

```sql
UPDATE events SET registration_count = registration_count + 1
WHERE id = :event_id
  AND canceled_at IS NULL
  AND organizer_id <> :user_id
  AND registration_deadline > :now
  AND registration_count < capacity;
-- 更新が0件なら取り消し、理由を調べて返す

INSERT INTO event_registrations (event_id, user_id) VALUES (:event_id, :user_id);
-- 主キーの重複なら全体を取り消し、「申込済み」を返す
```

締切は開始日時以前なので、締切の確認だけで「開始後は申し込めない」も守られる。

### 申込の取り消し

```sql
UPDATE events SET registration_count = registration_count - 1
WHERE id = :event_id
  AND canceled_at IS NULL
  AND starts_at > :now
  AND registration_count > 0;

DELETE FROM event_registrations WHERE event_id = :event_id AND user_id = :user_id;
-- 消えた行が1件でなければ全体を取り消す（連打で2回減らさないため）
```

### イベントの編集と削除

権限と状態を、更新の条件に含める。

```sql
UPDATE events SET ...
WHERE id = :event_id
  AND organizer_id = :user_id
  AND canceled_at IS NULL
  AND starts_at > :now
  AND registration_count <= :new_capacity;  -- 編集のときだけ
```

更新が0件なら、理由を調べて返す。編集中に申込が増えても、定員が申込数を下回らない。

画像を差し替える・外す・イベントを削除するときは、古い画像をあとで消すため、更新する前の `image_key` が要る。同じトランザクションの中で、更新の前に次の SQL で行を押さえて読む。押さえずに読むと、同時に差し替えられたときに、消し忘れる画像が出る。

```sql
SELECT image_key FROM events WHERE id = :event_id FOR NO KEY UPDATE;
```

画像のファイルは、トランザクションが確定してから消す。

### お気に入り・いいね

「反転」ではなく「付ける」「外す」を指定して送る。付けるときは重複を無視して追加し、外すときは条件に合う行を消す。何度送っても同じ結果になる。

### ログインの失敗回数

パスワードを照合する前に、次の SQL で回数を1増やす。`:reset_at` は現在の15分前。

```sql
INSERT INTO login_attempts (email, failed_count, last_failed_at)
VALUES (:email, 1, :now)
ON CONFLICT (email) DO UPDATE SET
  failed_count = CASE
    WHEN login_attempts.last_failed_at <= :reset_at THEN 1
    ELSE login_attempts.failed_count + 1
  END,
  last_failed_at = :now
WHERE login_attempts.failed_count < 5
   OR login_attempts.last_failed_at <= :reset_at
RETURNING failed_count;
-- 結果が0件なら、ログインできない期間なので照合しない
```

照合に成功したら行を消す。失敗したら、そのまま残す。この SQL は照合とは別に確定し、照合に失敗しても取り消さない。

### 申込数のずれの確認

件数を列に持つため、実際の行数とずれていないことをテストで確かめる。次の SQL の結果が0件なら正しい。

```sql
SELECT e.id FROM events e
LEFT JOIN event_registrations r ON r.event_id = e.id
GROUP BY e.id
HAVING e.registration_count <> count(r.user_id);
```

## 7. 開発用のデータ

`prisma/seed.ts` で、ユーザー3人と、受付中・満員・締切後・開催中・終了・開催中止のイベントを作る。申込の行は申込数に合わせて作り、2人目のユーザーは見本のイベントをすべてお気に入りに入れた状態にする。1件目のイベントには、コメントといいねも付ける。日時は実行したときを基準にする。本番では実行しない。

応答時間の測定用に、イベント1,000件・ユーザー100人を作る指定も用意する。
