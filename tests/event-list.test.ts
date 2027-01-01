import { Client } from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type EventConditions, parseEventSearch } from "@/features/events/search-params";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import { listEvents } from "@/server/events";
import { resetDb } from "./support/reset-db";

const HOUR = 60 * 60 * 1000;
const NOW = new Date("2027-01-05T03:00:00.000Z");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * HOUR);
const jst = (text: string) => new Date(`${text}:00+09:00`);

let organizerId: string;

type Changes = Partial<Omit<Prisma.EventCreateManyInput, "organizerId">>;

/** 終了と締切は、指定がなければ開始に合わせて決める。 */
async function addEvents(...list: Changes[]): Promise<void> {
  await getDb().event.createMany({
    data: list.map((changes) => {
      const startsAt = new Date(changes.startsAt ?? hoursLater(48));
      return {
        title: "イベント",
        description: "説明",
        category: "study" as const,
        location: "会場",
        capacity: 2,
        endsAt: new Date(startsAt.getTime() + HOUR),
        registrationDeadline: startsAt,
        ...changes,
        startsAt,
        organizerId,
      };
    }),
  });
}

/** URL の条件で検索し、見つかったタイトルを並び順のまま返す。 */
async function search(params: Record<string, string> = {}): Promise<string[]> {
  const { conditions, page } = parseEventSearch(params);
  const { events } = await listEvents(conditions, page, NOW);
  return events.map((event) => event.title);
}

beforeEach(async () => {
  await resetDb();
  const user = await getDb().user.create({
    data: { displayName: "haruka", email: "haruka@example.com", passwordHash: "x" },
  });
  organizerId = user.id;
});
afterAll(() => getDb().$disconnect());

describe("一覧", () => {
  it("これから始まるイベントだけを、開始の近い順に出す", async () => {
    await addEvents(
      { title: "あさって", startsAt: hoursLater(48) },
      { title: "あした", startsAt: hoursLater(24) },
      { title: "開始ちょうど", startsAt: NOW },
      { title: "終了", startsAt: hoursLater(-5) },
      { title: "中止", startsAt: hoursLater(24), canceledAt: NOW },
    );
    expect(await search()).toEqual(["あした", "あさって"]);
  });

  it("21件なら、1ページ目に20件、2ページ目に1件を、重複なく出す", async () => {
    // 開始日時が同じでも、ID の順で並びが決まる
    await addEvents(...Array.from({ length: 21 }, (_, i) => ({ title: `${i}` })));
    const { conditions } = parseEventSearch({});
    const first = await listEvents(conditions, 1, NOW);
    const second = await listEvents(conditions, 2, NOW);
    expect([first.events.length, first.total]).toEqual([20, 21]);
    expect([second.events.length, second.total]).toEqual([1, 21]);
    const ids = [...first.events, ...second.events].map((event) => event.id);
    expect(ids).toEqual([...new Set(ids)].sort());
  });

  it("範囲外のページでは、0件と全件数を返す", async () => {
    await addEvents({});
    const { conditions } = parseEventSearch({});
    expect(await listEvents(conditions, 999999, NOW)).toEqual({ events: [], total: 1 });
  });

  it("SQL の数は、1件でも20件でも同じ", async () => {
    const conditions: EventConditions = parseEventSearch({}).conditions;
    const query = vi.spyOn(Client.prototype, "query");
    const countQueries = async () => {
      query.mockClear();
      await listEvents(conditions, 1, NOW);
      return query.mock.calls.length;
    };
    try {
      await addEvents({});
      const one = await countQueries();
      await addEvents(...Array.from({ length: 19 }, () => ({})));
      expect(one).toBeGreaterThan(0);
      expect(await countQueries()).toBe(one);
    } finally {
      query.mockRestore();
    }
  });
});

describe("キーワード", () => {
  it("タイトル・説明・場所を、大文字と小文字を区別せずに探す", async () => {
    await addEvents(
      { title: "React 入門", startsAt: hoursLater(1) },
      { title: "説明に含む", description: "REACT の話", startsAt: hoursLater(2) },
      { title: "場所に含む", location: "react ビル", startsAt: hoursLater(3) },
      { title: "含まない", startsAt: hoursLater(4) },
    );
    expect(await search({ q: "react" })).toEqual(["React 入門", "説明に含む", "場所に含む"]);
  });

  it.each([
    ["100%", ["100%楽しむ"]],
    ["a_b", ["a_b の会"]],
    ["c\\d", ["c\\d の会"]],
    ["%", ["100%楽しむ"]],
    ["\\", ["c\\d の会"]],
  ])("「%s」の記号を、普通の文字として探す", async (q, expected) => {
    await addEvents(
      { title: "100%楽しむ" },
      { title: "1000人の会" },
      { title: "a_b の会" },
      { title: "axb の会" },
      { title: "c\\d の会" },
      { title: "cd の会" },
    );
    expect(await search({ q })).toEqual(expected);
  });

  it("空白で分けず、1つの語句として探す", async () => {
    await addEvents({ title: "朝の もくもく会" }, { title: "もくもく会 朝の部" });
    expect(await search({ q: "朝の もくもく" })).toEqual(["朝の もくもく会"]);
  });
});

describe("絞り込み", () => {
  it("開催日は日本時間で比べ、「から」と「まで」の当日を含む", async () => {
    await addEvents(
      { title: "9日 23:59", startsAt: jst("2027-01-09T23:59") },
      { title: "10日 0:00", startsAt: jst("2027-01-10T00:00") },
      { title: "10日 23:59", startsAt: jst("2027-01-10T23:59") },
      { title: "11日 0:00", startsAt: jst("2027-01-11T00:00") },
    );
    expect(await search({ from: "2027-01-10", to: "2027-01-10" })).toEqual([
      "10日 0:00",
      "10日 23:59",
    ]);
    expect(await search({ from: "2027-01-11" })).toEqual(["11日 0:00"]);
    expect(await search({ to: "2027-01-09" })).toEqual(["9日 23:59"]);
  });

  it("過去の日付を指定しても、始まったイベントは出さない", async () => {
    await addEvents({ title: "終了", startsAt: hoursLater(-48) });
    expect(await search({ from: "2027-01-01" })).toEqual([]);
  });

  it("「申込できるものだけ」では、満員と締切後を除く", async () => {
    await addEvents(
      { title: "受付中", registrationCount: 1 },
      { title: "満員", registrationCount: 2 },
      { title: "締切ちょうど", registrationDeadline: NOW },
    );
    expect(await search({ available: "1" })).toEqual(["受付中"]);
  });

  it("複数の条件は、すべて満たすものだけを出す", async () => {
    await addEvents(
      { title: "水彩の会", category: "arts" },
      { title: "水彩の勉強", category: "study" },
      { title: "合唱の会", category: "arts" },
    );
    expect(await search({ q: "水彩", category: "arts" })).toEqual(["水彩の会"]);
  });
});
