import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { cancelEvent, updateEvent } from "@/server/events";
import {
  cancelRegistration,
  isRegistered,
  listAttendees,
  registerForEvent,
} from "@/server/registrations";
import { resetDb } from "./support/reset-db";

const HOUR = 60 * 60 * 1000;
const STARTS_AT = new Date("2027-01-15T10:00:00.000Z");
const DEADLINE = new Date(STARTS_AT.getTime() - 24 * HOUR);
const NOW = new Date(STARTS_AT.getTime() - 48 * HOUR);
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const before = (date: Date) => new Date(date.getTime() - 1);

const OK = { ok: true, data: undefined };
const fail = (code: string) => ({ ok: false, code });

const input = {
  title: "もくもく会",
  description: "静かに集中する会です。",
  category: "study" as const,
  startsAt: STARTS_AT,
  endsAt: new Date(STARTS_AT.getTime() + 2 * HOUR),
  location: "オンライン",
  capacity: 2,
  registrationDeadline: DEADLINE,
};

let organizerId: string;
let userIds: string[];
let eventId: string;

const user = (index: number) => userIds[index] ?? "";
const getCount = async () =>
  (await getDb().event.findUniqueOrThrow({ where: { id: eventId } })).registrationCount;
const setCapacity = (capacity: number) =>
  getDb().event.update({ where: { id: eventId }, data: { capacity } });

beforeEach(async () => {
  await resetDb();
  const users = await getDb().user.createManyAndReturn({
    data: Array.from({ length: 22 }, (_, i) => ({
      displayName: `user${i}`,
      email: `user${i}@example.com`,
      passwordHash: "x",
    })),
  });
  [organizerId = "", ...userIds] = users.map(({ id }) => id);
  eventId = (await getDb().event.create({ data: { ...input, organizerId } })).id;
});

// どの操作のあとでも、列に持つ申込数と実際の行数が一致すること
afterEach(async () => {
  const mismatched = await getDb().$queryRaw`
    SELECT e.id FROM events e
    LEFT JOIN event_registrations r ON r.event_id = e.id
    GROUP BY e.id
    HAVING e.registration_count <> count(r.user_id)`;
  expect(mismatched).toEqual([]);
});
afterAll(() => getDb().$disconnect());

describe("同時に操作したとき", () => {
  it("残り1枠に10人が申し込むと、1人だけが成功し、ほかは EVENT_FULL になる", async () => {
    await registerForEvent(eventId, user(0), NOW);
    const results = await Promise.all(
      userIds.slice(1, 11).map((id) => registerForEvent(eventId, id, NOW)),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual(Array(9).fill(fail("EVENT_FULL")));
    expect(await getCount()).toBe(2);
  });

  it.each([1, 2])("定員%i人に同じ人が2回申し込むと、1回だけ成功する", async (capacity) => {
    await setCapacity(capacity);
    const results = await Promise.all([1, 2].map(() => registerForEvent(eventId, user(0), NOW)));
    expect(results).toContainEqual(OK);
    expect(results).toContainEqual(fail("ALREADY_REGISTERED"));
    expect(await getCount()).toBe(1);
  });

  it("同じ人が2回取り消すと、1回だけ成功し、申込数は1だけ減る", async () => {
    await registerForEvent(eventId, user(0), NOW);
    await registerForEvent(eventId, user(1), NOW);
    const results = await Promise.all([1, 2].map(() => cancelRegistration(eventId, user(0), NOW)));
    expect(results).toContainEqual(OK);
    expect(results).toContainEqual(fail("NOT_REGISTERED"));
    expect(await getCount()).toBe(1);
  });

  it("同じ人の申込と取り消しを何度重ねても、止まらずに終わる", async () => {
    for (let i = 0; i < 10; i++) {
      await Promise.all([
        registerForEvent(eventId, user(0), NOW),
        cancelRegistration(eventId, user(0), NOW),
      ]);
      expect(await getCount()).toBe((await isRegistered(eventId, user(0))) ? 1 : 0);
    }
  });

  it("申込と定員の変更が重なっても、定員を超えない", async () => {
    await registerForEvent(eventId, user(0), NOW);
    const [registered, updated] = await Promise.all([
      registerForEvent(eventId, user(1), NOW),
      updateEvent(eventId, organizerId, { ...input, capacity: 1 }, NOW),
    ]);
    expect(registered.ok).not.toBe(updated.ok);
  });
});

describe("申込", () => {
  it("締切の直前まではでき、ちょうどからは REGISTRATION_CLOSED になる", async () => {
    expect(await registerForEvent(eventId, user(0), before(DEADLINE))).toEqual(OK);
    expect(await registerForEvent(eventId, user(1), DEADLINE)).toEqual(fail("REGISTRATION_CLOSED"));
    expect(await registerForEvent(eventId, user(1), STARTS_AT)).toEqual(
      fail("REGISTRATION_CLOSED"),
    );
    expect(await isRegistered(eventId, user(0))).toBe(true);
    expect(await isRegistered(eventId, user(1))).toBe(false);
  });

  it("自分のイベントには申し込めない", async () => {
    expect(await registerForEvent(eventId, organizerId, NOW)).toEqual(fail("OWN_EVENT"));
  });

  it("理由が複数あるときは、決めた順で最初のものを返す", async () => {
    await setCapacity(1);
    await registerForEvent(eventId, user(0), NOW);
    // 満員・締切後・申込済み・主催者が重なるとき
    expect(await registerForEvent(eventId, organizerId, DEADLINE)).toEqual(fail("OWN_EVENT"));
    expect(await registerForEvent(eventId, user(0), NOW)).toEqual(fail("ALREADY_REGISTERED"));
    expect(await registerForEvent(eventId, user(0), DEADLINE)).toEqual(fail("ALREADY_REGISTERED"));
    expect(await registerForEvent(eventId, user(1), DEADLINE)).toEqual(fail("REGISTRATION_CLOSED"));
    expect(await registerForEvent(eventId, user(1), NOW)).toEqual(fail("EVENT_FULL"));
  });

  it("申し込んでも、イベントの更新日時は変わらない", async () => {
    const find = () => getDb().event.findUniqueOrThrow({ where: { id: eventId } });
    const { updatedAt } = await find();
    await registerForEvent(eventId, user(0), NOW);
    expect((await find()).updatedAt).toEqual(updatedAt);
  });
});

describe("取り消し", () => {
  beforeEach(async () => {
    await registerForEvent(eventId, user(0), NOW);
  });

  it("満員でも取り消すと、別の人も、取り消した人も申し込める", async () => {
    await setCapacity(1);
    expect(await cancelRegistration(eventId, user(0), NOW)).toEqual(OK);
    expect(await registerForEvent(eventId, user(1), NOW)).toEqual(OK);
    expect(await cancelRegistration(eventId, user(1), NOW)).toEqual(OK);
    expect(await registerForEvent(eventId, user(0), NOW)).toEqual(OK);
  });

  it("締切後でも開始の直前まではできるが、申し込み直せない", async () => {
    expect(await cancelRegistration(eventId, user(0), before(STARTS_AT))).toEqual(OK);
    expect(await registerForEvent(eventId, user(0), DEADLINE)).toEqual(fail("REGISTRATION_CLOSED"));
  });

  it("開始ちょうどからは EVENT_STARTED になる。申し込んでいない人は NOT_REGISTERED になる", async () => {
    expect(await cancelRegistration(eventId, user(0), STARTS_AT)).toEqual(fail("EVENT_STARTED"));
    expect(await cancelRegistration(eventId, user(1), STARTS_AT)).toEqual(fail("NOT_REGISTERED"));
    expect(await cancelRegistration(eventId, user(1), NOW)).toEqual(fail("NOT_REGISTERED"));
    expect(await getCount()).toBe(1);
  });
});

it("削除済み・存在しない・誤った形の ID は、どの処理でも NOT_FOUND になる", async () => {
  await registerForEvent(eventId, user(0), NOW);
  await cancelEvent(eventId, organizerId, NOW);
  for (const id of [eventId, UNKNOWN_ID, "abc"]) {
    expect(await registerForEvent(id, user(0), NOW)).toEqual(fail("NOT_FOUND"));
    expect(await cancelRegistration(id, user(0), NOW)).toEqual(fail("NOT_FOUND"));
    expect(await listAttendees(id, organizerId, 1)).toEqual(fail("NOT_FOUND"));
  }
});

describe("参加者一覧", () => {
  it("主催者以外には、申込済みの人にも見せない", async () => {
    await registerForEvent(eventId, user(0), NOW);
    expect(await listAttendees(eventId, user(0), 1)).toEqual(fail("FORBIDDEN"));
  });

  it("申込の早い順に、表示名と申込日時だけを返す", async () => {
    const registeredAt = [new Date(NOW.getTime() - HOUR), NOW];
    await getDb().eventRegistration.createMany({
      data: [
        { eventId, userId: user(0), createdAt: registeredAt[1] },
        { eventId, userId: user(1), createdAt: registeredAt[0] },
      ],
    });
    await getDb().event.update({ where: { id: eventId }, data: { registrationCount: 2 } });
    // 完全に一致させ、メールアドレスなどが増えていないことも確かめる
    expect(await listAttendees(eventId, organizerId, 1)).toEqual({
      ok: true,
      data: {
        event: { title: "もくもく会", capacity: 2 },
        attendees: [
          { userId: user(1), displayName: "user2", registeredAt: registeredAt[0] },
          { userId: user(0), displayName: "user1", registeredAt: registeredAt[1] },
        ],
        total: 2,
      },
    });
  });

  it("21人なら、1ページ目に20人、2ページ目に1人を、重複なく返す", async () => {
    await setCapacity(21);
    for (const id of userIds) await registerForEvent(eventId, id, NOW);
    const pages = [];
    for (const page of [1, 2, 3]) {
      const result = await listAttendees(eventId, organizerId, page);
      if (!result.ok) throw new Error(result.code);
      expect(result.data.total).toBe(21);
      pages.push(result.data.attendees.map((attendee) => attendee.userId));
    }
    expect(pages.map((ids) => ids.length)).toEqual([20, 1, 0]);
    expect(new Set(pages.flat()).size).toBe(21);
  });
});
