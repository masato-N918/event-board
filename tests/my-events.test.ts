import { Client } from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MY_PAGE_PERIODS,
  MY_PAGE_TABS,
  type MyPagePeriod,
  type MyPageTab,
} from "@/features/mypage/search-params";
import type { Prisma } from "@/generated/prisma/client";
import { getEventStatus } from "@/lib/event-status";
import { getDb } from "@/server/db";
import { cancelEvent } from "@/server/events";
import { setFavorite } from "@/server/favorites";
import { listMyEvents } from "@/server/my-events";
import { registerForEvent } from "@/server/registrations";
import { resetDb } from "./support/reset-db";

const HOUR = 60 * 60 * 1000;
const NOW = new Date("2027-01-10T00:00:00.000Z");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * HOUR);

let me: string;
let other: string;

type Changes = Partial<Prisma.EventUncheckedCreateInput>;

/** 指定がなければ、他人が主催する、2日後に始まる2時間のイベントを作る。 */
async function addEvent(changes: Changes = {}): Promise<string> {
  const startsAt = new Date(changes.startsAt ?? hoursLater(48));
  const event = await getDb().event.create({
    data: {
      title: "イベント",
      description: "説明",
      category: "study",
      location: "会場",
      capacity: 5,
      organizerId: other,
      endsAt: new Date(startsAt.getTime() + 2 * HOUR),
      registrationDeadline: startsAt,
      ...changes,
      startsAt,
    },
  });
  return event.id;
}

async function titles(tab: MyPageTab, period: MyPagePeriod = "upcoming", userId = me) {
  const { events } = await listMyEvents(userId, { tab, period, page: 1 }, NOW);
  return events.map((event) => event.title);
}

beforeEach(async () => {
  await resetDb();
  const createUser = async (name: string) => {
    const user = await getDb().user.create({
      data: { displayName: name, email: `${name}@example.com`, passwordHash: "x" },
    });
    return user.id;
  };
  me = await createUser("minami");
  other = await createUser("haruka");
});
afterAll(() => getDb().$disconnect());

describe("種類", () => {
  it("それぞれに合う自分のイベントだけを出し、別の人の分は含めない", async () => {
    await addEvent({ title: "主催", organizerId: me });
    await registerForEvent(await addEvent({ title: "申込" }), me, NOW);
    await setFavorite(await addEvent({ title: "お気に入り" }), me, true);
    const others = await addEvent({ title: "別の人" });
    const third = await getDb().user.create({
      data: { displayName: "kenta", email: "kenta@example.com", passwordHash: "x" },
    });
    await registerForEvent(others, third.id, NOW);
    await setFavorite(others, third.id, true);

    expect(await titles("hosted")).toEqual(["主催"]);
    expect(await titles("registered")).toEqual(["申込"]);
    expect(await titles("favorites")).toEqual(["お気に入り"]);
  });

  it("お気に入りを外すと消える", async () => {
    const id = await addEvent();
    await setFavorite(id, me, true);
    expect(await titles("favorites")).toHaveLength(1);
    await setFavorite(id, me, false);
    expect(await titles("favorites")).toEqual([]);
  });

  it("削除されたイベントは、申込済みとお気に入りだけに「開催中止」で出る", async () => {
    const id = await addEvent();
    await registerForEvent(id, me, NOW);
    await setFavorite(id, me, true);
    await cancelEvent(id, other, NOW);

    for (const tab of ["registered", "favorites"] as const) {
      const { events } = await listMyEvents(me, { tab, period: "upcoming", page: 1 }, NOW);
      expect(events.map((event) => getEventStatus(event, NOW))).toEqual(["canceled"]);
    }
    expect(await titles("hosted", "upcoming", other)).toEqual([]);

    // 終了日時を過ぎると「終了」に移るが、表示は「開催中止」のまま
    const later = hoursLater(50);
    const { events } = await listMyEvents(
      me,
      { tab: "registered", period: "ended", page: 1 },
      later,
    );
    expect(events.map((event) => getEventStatus(event, later))).toEqual(["canceled"]);
  });
});

describe("時期", () => {
  it("終了の直前までは「これから・開催中」、ちょうどからは「終了」に出す", async () => {
    const startsAt = hoursLater(-2);
    await addEvent({ title: "ちょうど", organizerId: me, startsAt, endsAt: NOW });
    await addEvent({
      title: "開催中",
      organizerId: me,
      startsAt,
      endsAt: new Date(NOW.getTime() + 1),
    });
    expect(await titles("hosted", "upcoming")).toEqual(["開催中"]);
    expect(await titles("hosted", "ended")).toEqual(["ちょうど"]);
  });

  it("これからは開始の近い順、終了は開始の新しい順に並べる", async () => {
    for (const hours of [30, 10, 20, -30, -10, -20]) {
      await addEvent({ title: `${hours}`, organizerId: me, startsAt: hoursLater(hours) });
    }
    expect(await titles("hosted", "upcoming")).toEqual(["10", "20", "30"]);
    expect(await titles("hosted", "ended")).toEqual(["-10", "-20", "-30"]);
  });
});

describe("ページ", () => {
  it.each(MY_PAGE_PERIODS)("21件を、20件と1件に重複なく分ける（%s）", async (period) => {
    const startsAt = hoursLater(period === "upcoming" ? 48 : -48);
    for (let i = 0; i < 21; i++) await addEvent({ organizerId: me, startsAt });
    const pages = await Promise.all(
      [1, 2, 3].map((page) => listMyEvents(me, { tab: "hosted", period, page }, NOW)),
    );
    expect(pages.map(({ events, total }) => [events.length, total])).toEqual([
      [20, 21],
      [1, 21],
      [0, 21],
    ]);
    expect(new Set(pages.flatMap(({ events }) => events.map(({ id }) => id))).size).toBe(21);
  });

  it.each(MY_PAGE_TABS)("SQL の数は、1件でも20件でも同じ（%s）", async (tab) => {
    const add = async () => {
      const id = await addEvent(tab === "hosted" ? { organizerId: me } : {});
      if (tab === "registered") await registerForEvent(id, me, NOW);
      if (tab === "favorites") await setFavorite(id, me, true);
    };
    const query = vi.spyOn(Client.prototype, "query");
    const countQueries = async (expected: number) => {
      query.mockClear();
      const { events } = await listMyEvents(me, { tab, period: "upcoming", page: 1 }, NOW);
      expect(events).toHaveLength(expected);
      return query.mock.calls.length;
    };
    try {
      await add();
      const one = await countQueries(1);
      for (let i = 0; i < 19; i++) await add();
      expect(one).toBeGreaterThan(0);
      expect(await countQueries(20)).toBe(one);
    } finally {
      query.mockRestore();
    }
  });
});
