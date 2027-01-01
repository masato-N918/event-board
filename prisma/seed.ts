// 開発用のデータを作る。何度実行しても同じ状態になる（docs/04_database.md の7章）。
// 使い方：npm run db:seed、測定用の大量のデータは npm run db:seed -- --large
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { type Prisma, PrismaClient } from "../src/generated/prisma/client.ts";
import { hashPassword } from "../src/server/password.ts";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const PASSWORD = "password";
// 実在しないドメイン。このメールアドレスのユーザーのデータだけを作り直す
const EMAIL_DOMAIN = "@seed.example";

if (existsSync(".env")) process.loadEnvFile(".env");
const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
// 本番の DB に、パスワードの分かるユーザーを作らないようにする
if (process.env.NODE_ENV === "production" || !["127.0.0.1", "localhost"].includes(DB_HOST ?? "")) {
  throw new Error("開発用のデータは、この PC の中の DB にだけ作れます");
}

const db = new PrismaClient({
  adapter: new PrismaPg({
    host: DB_HOST,
    port: Number(DB_PORT),
    database: DB_NAME,
    user: DB_USER,
    password: DB_PASSWORD,
    options: "-c TimeZone=UTC",
  }),
});

// 分の単位にそろえる。画面から入力した日時と同じ細かさにするため
const now = Math.floor(Date.now() / 60_000) * 60_000;
const at = (offset: number) => new Date(now + offset);

type EventData = Omit<Prisma.EventCreateManyInput, "organizerId">;

// 申込の行は、申込数に合わせて main で作る。主催者以外の2人に割り振るため、申込数は2まで
const SAMPLES: EventData[] = [
  {
    title: "金曜夜のもくもく会",
    description:
      "それぞれの作業を持ち寄って、静かに集中する会です。\nプログラミング、読書、資格の勉強など、内容は自由です。\n\n電源と Wi-Fi があります。",
    category: "study",
    location: "コワーキングスペース ひだまり 2階",
    startsAt: at(5 * DAY),
    endsAt: at(5 * DAY + 2 * HOUR),
    registrationDeadline: at(4 * DAY),
    capacity: 20,
    registrationCount: 0,
  },
  {
    title: "はじめてのボードゲーム会（満員）",
    description: "ルールの説明から始めるので、はじめての方も安心です。",
    category: "social",
    location: "さくら市民会館 201号室",
    startsAt: at(3 * DAY),
    endsAt: at(3 * DAY + 4 * HOUR),
    registrationDeadline: at(2 * DAY),
    capacity: 2,
    registrationCount: 2,
  },
  {
    title: "朝の公園ランニング 5km（締切後）",
    description: "ゆっくり走ります。雨のときは中止です。",
    category: "sports",
    location: "みどり中央公園 噴水前",
    startsAt: at(1 * DAY),
    endsAt: at(1 * DAY + HOUR),
    registrationDeadline: at(-HOUR),
    capacity: 15,
    registrationCount: 1,
  },
  {
    title: "水彩で描く冬の野菜（開催中）",
    description: "道具はすべて用意しています。",
    category: "arts",
    location: "アトリエこもれび",
    startsAt: at(-HOUR),
    endsAt: at(2 * HOUR),
    registrationDeadline: at(-1 * DAY),
    capacity: 8,
    registrationCount: 1,
  },
  {
    title: "駅前花だんの植え替え（終了）",
    description: "軍手をお持ちください。",
    category: "community",
    location: "さくら駅 南口広場",
    startsAt: at(-3 * DAY),
    endsAt: at(-3 * DAY + 2 * HOUR),
    registrationDeadline: at(-4 * DAY),
    capacity: 30,
    registrationCount: 1,
  },
  {
    title: "みそづくり教室（開催中止）",
    description: "できたみそは持ち帰れます。",
    category: "other",
    location: "みどり公民館 調理室",
    startsAt: at(7 * DAY),
    endsAt: at(7 * DAY + 3 * HOUR),
    registrationDeadline: at(6 * DAY),
    capacity: 16,
    registrationCount: 1,
    canceledAt: at(-HOUR),
  },
];

/** 1件目のイベントに付けるコメント。`author` は何人目のユーザーか（0が主催者）。古い順 */
const COMMENTS = [
  { author: 2, body: "自転車で行きたいのですが、とめる場所はありますか？" },
  { author: 0, body: "ご質問ありがとうございます。\n駐輪場は建物の裏にあります。" },
  { author: 1, body: "はじめて参加します。よろしくお願いします！" },
];

function createLargeEvents(count: number): EventData[] {
  const categories = ["study", "social", "sports", "arts", "community", "other"] as const;
  return Array.from({ length: count }, (_, i) => {
    const startsAt = (i + 1) * 2 * HOUR;
    return {
      title: `測定用のイベント ${i + 1}`,
      // 説明は上限の半分ほどの長さにして、検索に本番なみの負荷をかける
      description: `これは応答時間を測るためのイベントです。番号は${i + 1}です。\n`.repeat(30),
      category: categories[i % categories.length] ?? "other",
      location: `会場 ${i % 50}`,
      startsAt: at(startsAt),
      endsAt: at(startsAt + 2 * HOUR),
      registrationDeadline: at(startsAt - HOUR),
      capacity: 20,
      registrationCount: 0,
    };
  });
}

async function main() {
  const isLarge = process.argv.includes("--large");
  const passwordHash = await hashPassword(PASSWORD);
  const users = [
    { displayName: "田中 はるか", email: `haruka${EMAIL_DOMAIN}`, passwordHash },
    { displayName: "佐藤 みなみ", email: `minami${EMAIL_DOMAIN}`, passwordHash },
    { displayName: "鈴木 けんた", email: `kenta${EMAIL_DOMAIN}`, passwordHash },
    ...Array.from({ length: isLarge ? 97 : 0 }, (_, i) => ({
      displayName: `測定用 ${i + 1}`,
      email: `load${i + 1}${EMAIL_DOMAIN}`,
      passwordHash,
    })),
  ];
  const events = [...SAMPLES, ...(isLarge ? createLargeEvents(1000 - SAMPLES.length) : [])];

  const seedUser = { email: { endsWith: EMAIL_DOMAIN } };
  const withImage = await db.event.findMany({
    where: { organizer: seedUser, imageKey: { not: null } },
    select: { imageKey: true },
  });

  await db.$transaction(async (tx) => {
    // 画面から登録したユーザーのイベントは残るため、消える申込の分だけ申込数を減らす
    await tx.$executeRaw`
      UPDATE events SET registration_count = registration_count - removed.count
      FROM (
        SELECT r.event_id, count(*)::int AS count
        FROM event_registrations r JOIN users u ON u.id = r.user_id
        WHERE u.email LIKE ${`%${EMAIL_DOMAIN}`}
        GROUP BY r.event_id
      ) AS removed
      WHERE events.id = removed.event_id`;
    const related = { OR: [{ user: seedUser }, { event: { organizer: seedUser } }] };
    await tx.eventRegistration.deleteMany({ where: related });
    await tx.eventFavorite.deleteMany({ where: related });
    await tx.eventLike.deleteMany({ where: related });
    await tx.comment.deleteMany({ where: related });
    await tx.event.deleteMany({ where: { organizer: seedUser } });
    await tx.user.deleteMany({ where: seedUser });
    const created = await tx.user.createManyAndReturn({ data: users, select: { id: true } });
    const createdEvents = await tx.event.createManyAndReturn({
      select: { id: true, registrationCount: true },
      data: events.map((event, i) => {
        // 状態の見本はすべて1人目が主催し、残りは全員に割り振る
        const organizer = created[i < SAMPLES.length ? 0 : i % created.length];
        if (!organizer) throw new Error("ユーザーを作れませんでした");
        return { ...event, organizerId: organizer.id };
      }),
    });
    await tx.eventRegistration.createMany({
      data: createdEvents.flatMap(({ id, registrationCount }) =>
        created.slice(1, 1 + registrationCount).map((user) => ({ eventId: id, userId: user.id })),
      ),
    });
    // 2人目のお気に入りで、すべての状態の見本を見られるようにする
    const favoriteUser = created[1];
    if (!favoriteUser) throw new Error("ユーザーを作れませんでした");
    await tx.eventFavorite.createMany({
      data: createdEvents
        .slice(0, SAMPLES.length)
        .map(({ id }) => ({ eventId: id, userId: favoriteUser.id })),
    });
    const firstEvent = createdEvents[0];
    if (!firstEvent) throw new Error("イベントを作れませんでした");
    await tx.eventLike.createMany({
      data: created.slice(1, 3).map((user) => ({ eventId: firstEvent.id, userId: user.id })),
    });
    await tx.comment.createMany({
      data: COMMENTS.map(({ author, body }, i) => ({
        eventId: firstEvent.id,
        userId: created[author]?.id ?? favoriteUser.id,
        body,
        createdAt: at((i - COMMENTS.length) * HOUR),
      })),
    });
  });
  // 消したイベントの画像が残り続けないようにする
  for (const { imageKey } of withImage) await rm(`.data/images/${imageKey}`, { force: true });
  console.log(`ユーザー${users.length}人、イベント${events.length}件を作りました`);
}

try {
  await main();
} finally {
  await db.$disconnect();
}
