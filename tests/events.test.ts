import { Client } from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventInput } from "@/features/events/schema";
import { getDb } from "@/server/db";
import { cancelEvent, createEvent, getEditableEvent, getEvent, updateEvent } from "@/server/events";
import { resetDb } from "./support/reset-db";

const HOUR = 60 * 60 * 1000;
const STARTS_AT = new Date("2027-01-15T10:00:00.000Z");
const NOW = new Date(STARTS_AT.getTime() - 48 * HOUR);
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

const input: EventInput = {
  title: "もくもく会",
  description: "静かに集中する会です。",
  category: "study",
  startsAt: STARTS_AT,
  endsAt: new Date(STARTS_AT.getTime() + 2 * HOUR),
  location: "オンライン",
  capacity: 5,
  registrationDeadline: new Date(STARTS_AT.getTime() - 24 * HOUR),
};

let organizerId: string;
let otherId: string;
let eventId: string;

async function createUser(name: string): Promise<string> {
  const user = await getDb().user.create({
    data: { displayName: name, email: `${name}@example.com`, passwordHash: "x" },
  });
  return user.id;
}

const findRow = () => getDb().event.findUniqueOrThrow({ where: { id: eventId } });
const setCount = (registrationCount: number) =>
  getDb().event.update({ where: { id: eventId }, data: { registrationCount } });

beforeEach(async () => {
  await resetDb();
  organizerId = await createUser("haruka");
  otherId = await createUser("minami");
  const created = await createEvent(organizerId, input);
  if (!created.ok) throw new Error(created.code);
  eventId = created.data.id;
});
afterAll(() => getDb().$disconnect());

describe("投稿と取得", () => {
  it("投稿した人が主催者になり、内容を取得できる", async () => {
    expect(await getEvent(eventId)).toEqual({
      ...input,
      id: eventId,
      registrationCount: 0,
      imageUrl: null,
      // メールアドレスは含まない
      organizer: { id: organizerId, displayName: "haruka" },
    });
  });

  it.each(["abc", "", UNKNOWN_ID, `${UNKNOWN_ID}' OR '1'='1`])(
    "ID が「%s」なら null になる",
    async (id) => {
      expect(await getEvent(id)).toBeNull();
    },
  );
});

describe("編集と削除の権限・時期", () => {
  const changed = { ...input, title: "変更後" };
  const operations = [
    ["編集", (id: string, userId: string, now: Date) => updateEvent(id, userId, changed, now)],
    ["削除", cancelEvent],
    ["編集画面", getEditableEvent],
  ] as const;

  describe.each(operations)("%s", (_name, run) => {
    it("主催者は、開始の直前までできる", async () => {
      const now = new Date(STARTS_AT.getTime() - 1);
      expect(await run(eventId, organizerId, now)).toMatchObject({ ok: true });
    });

    it.each([
      ["他人", () => otherId, NOW, "FORBIDDEN"],
      ["開始ちょうどの主催者", () => organizerId, STARTS_AT, "EVENT_STARTED"],
      ["開始後の他人", () => otherId, STARTS_AT, "FORBIDDEN"],
    ])("%sにはできず、内容も変わらない", async (_who, userId, now, code) => {
      const before = await findRow();
      expect(await run(eventId, userId(), now)).toEqual({ ok: false, code });
      expect(await findRow()).toEqual(before);
    });

    it("削除済み・存在しない・誤った形の ID は NOT_FOUND になる", async () => {
      await cancelEvent(eventId, organizerId, NOW);
      for (const id of [eventId, UNKNOWN_ID, "abc"]) {
        expect(await run(id, organizerId, NOW)).toEqual({ ok: false, code: "NOT_FOUND" });
      }
    });
  });

  it("編集した内容が保存される", async () => {
    await updateEvent(eventId, organizerId, changed, NOW);
    expect(await getEvent(eventId)).toMatchObject({ title: "変更後", registrationCount: 0 });
  });

  it("削除すると取得できなくなるが、行は残る", async () => {
    await cancelEvent(eventId, organizerId, NOW);
    expect(await getEvent(eventId)).toBeNull();
    expect((await findRow()).canceledAt).toEqual(NOW);
  });
});

describe("定員と申込数", () => {
  it("申込数より少なくはできず、同じ数にはできる", async () => {
    await setCount(3);
    expect(await updateEvent(eventId, organizerId, { ...input, capacity: 2 }, NOW)).toEqual({
      ok: false,
      code: "CAPACITY_BELOW_COUNT",
    });
    expect((await findRow()).capacity).toBe(5);
    expect((await updateEvent(eventId, organizerId, { ...input, capacity: 3 }, NOW)).ok).toBe(true);
  });

  // 申込と同じ SQL を途中で止めて、編集と必ず重なるようにする
  it("申込の途中で定員を減らそうとすると、申込の確定を待ってから断る", async () => {
    await setCount(4);
    const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
    const client = new Client({
      host: DB_HOST,
      port: Number(DB_PORT),
      database: DB_NAME,
      user: DB_USER,
      password: DB_PASSWORD,
    });
    await client.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "UPDATE events SET registration_count = registration_count + 1 WHERE id = $1 AND registration_count < capacity",
        [eventId],
      );
      const editing = updateEvent(eventId, organizerId, { ...input, capacity: 4 }, NOW);
      // 編集が、申込の確定を待つ状態になったことを確かめる
      await vi.waitFor(async () => {
        const { rows } = await client.query(
          "SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
        );
        expect(rows).toHaveLength(1);
      });
      await client.query("COMMIT");
      expect(await editing).toEqual({ ok: false, code: "CAPACITY_BELOW_COUNT" });
    } finally {
      await client.end();
    }
    expect(await findRow()).toMatchObject({ registrationCount: 5, capacity: 5 });
  });
});

describe("DB の制約", () => {
  it.each([
    ["タイトルが61文字", { title: "あ".repeat(61) }],
    ["説明が2,001文字", { description: "あ".repeat(2001) }],
    ["場所が空", { location: "" }],
    ["終了が開始と同じ", { endsAt: STARTS_AT }],
    ["締切が開始より後", { registrationDeadline: new Date(STARTS_AT.getTime() + 1) }],
    ["定員が0", { capacity: 0 }],
    ["定員が1,001", { capacity: 1001 }],
    ["申込数が定員より多い", { registrationCount: 6 }],
    ["申込数が負", { registrationCount: -1 }],
  ])("%sのイベントは保存できない", async (_name, data) => {
    await expect(
      getDb().event.create({ data: { ...input, organizerId, ...data } }),
    ).rejects.toThrow();
  });
});
