import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/features/favorites/actions";
import { getDb } from "@/server/db";
import { cancelEvent, getEvent } from "@/server/events";
import { isFavorite, setFavorite } from "@/server/favorites";
import { resetDb } from "./support/reset-db";

const session = vi.hoisted((): { user: { id: string; displayName: string } | null } => ({
  user: null,
}));
vi.mock("@/server/current-user", () => ({ getCurrentUser: async () => session.user }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const HOUR = 60 * 60 * 1000;
const NOW = new Date("2027-01-10T00:00:00.000Z");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * HOUR);
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const OK = { ok: true, data: undefined };
const NOT_FOUND = { ok: false, code: "NOT_FOUND" };

let organizer: { id: string; displayName: string };
let member: { id: string; displayName: string };
let eventId: string;

const countRows = () => getDb().eventFavorite.count();

beforeEach(async () => {
  await resetDb();
  const createUser = (displayName: string) =>
    getDb().user.create({
      data: { displayName, email: `${displayName}@example.com`, passwordHash: "x" },
      select: { id: true, displayName: true },
    });
  organizer = await createUser("haruka");
  member = await createUser("minami");
  const event = await getDb().event.create({
    data: {
      title: "もくもく会",
      description: "説明",
      category: "study",
      location: "オンライン",
      capacity: 1,
      startsAt: hoursLater(48),
      endsAt: hoursLater(50),
      registrationDeadline: hoursLater(24),
      organizerId: organizer.id,
    },
  });
  eventId = event.id;
  session.user = null;
});
afterAll(() => getDb().$disconnect());

describe("setFavorite", () => {
  it("付けると自分だけに付き、外すと消える。主催者も自分のイベントに付けられる", async () => {
    expect(await setFavorite(eventId, member.id, true)).toEqual(OK);
    expect(await isFavorite(eventId, member.id)).toBe(true);
    expect(await isFavorite(eventId, organizer.id)).toBe(false);
    expect(await setFavorite(eventId, organizer.id, true)).toEqual(OK);
    expect(await setFavorite(eventId, member.id, false)).toEqual(OK);
    expect(await isFavorite(eventId, member.id)).toBe(false);
    expect(await isFavorite(eventId, organizer.id)).toBe(true);
  });

  it("「付ける」を同時に何度送っても、エラーにならず1件のまま", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => setFavorite(eventId, member.id, true)),
    );
    expect(results).toEqual(Array(5).fill(OK));
    expect(await countRows()).toBe(1);
  });

  it("保存していないイベントを外しても、エラーにしない", async () => {
    expect(await setFavorite(eventId, member.id, false)).toEqual(OK);
  });

  it("削除されたイベントは、新しく付けられないが、外すことはできる", async () => {
    await setFavorite(eventId, member.id, true);
    await cancelEvent(eventId, organizer.id, NOW);
    expect(await setFavorite(eventId, organizer.id, true)).toEqual(NOT_FOUND);
    expect(await countRows()).toBe(1);
    expect(await setFavorite(eventId, member.id, false)).toEqual(OK);
    expect(await countRows()).toBe(0);
  });

  it.each([UNKNOWN_ID, "abc"])("ID が「%s」なら付けられない", async (id) => {
    expect(await setFavorite(id, member.id, true)).toEqual(NOT_FOUND);
  });

  it("保存した人も件数も、イベントの取得結果に含まれない", async () => {
    const before = await getEvent(eventId);
    await setFavorite(eventId, member.id, true);
    expect(await getEvent(eventId)).toEqual(before);
  });
});

describe("Server Action", () => {
  it("未ログインなら UNAUTHENTICATED になり、保存されない", async () => {
    expect(await actions.setFavorite(eventId, true)).toEqual({
      ok: false,
      code: "UNAUTHENTICATED",
    });
    expect(await countRows()).toBe(0);
  });

  it("ログイン中の人のお気に入りとして保存する", async () => {
    session.user = member;
    expect(await actions.setFavorite(eventId, true)).toEqual(OK);
    expect(await isFavorite(eventId, member.id)).toBe(true);
  });

  it("型の違う値を直接送られても、例外にせず、何も変えない", async () => {
    session.user = member;
    expect(await actions.setFavorite(eventId, "false" as unknown as boolean)).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
    });
    expect(await actions.setFavorite({} as unknown as string, true)).toEqual(NOT_FOUND);
    expect(await countRows()).toBe(0);
  });
});
