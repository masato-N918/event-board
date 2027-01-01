import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cancelRegistration, registerForEvent } from "@/features/registrations/actions";
import { getDb } from "@/server/db";
import { resetDb } from "./support/reset-db";

const session = vi.hoisted((): { user: { id: string; displayName: string } | null } => ({
  user: null,
}));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("@/server/current-user", () => ({ getCurrentUser: async () => session.user }));
vi.mock("next/cache", () => ({ revalidatePath }));
// 本物と同じく、例外で処理を止める
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`移動: ${url}`);
  },
}));

const HOUR = 60 * 60 * 1000;
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR);

let organizer: { id: string; displayName: string };
let attendee: { id: string; displayName: string };
let eventId: string;

beforeEach(async () => {
  await resetDb();
  revalidatePath.mockClear();
  const createUser = (displayName: string) =>
    getDb().user.create({
      data: { displayName, email: `${displayName}@example.com`, passwordHash: "x" },
      select: { id: true, displayName: true },
    });
  organizer = await createUser("haruka");
  attendee = await createUser("minami");
  const event = await getDb().event.create({
    data: {
      title: "もくもく会",
      description: "説明",
      category: "study",
      location: "オンライン",
      capacity: 1,
      startsAt: fromNow(48),
      endsAt: fromNow(50),
      registrationDeadline: fromNow(24),
      organizerId: organizer.id,
    },
  });
  eventId = event.id;
  session.user = attendee;
});
afterAll(() => getDb().$disconnect());

describe("registerForEvent と cancelRegistration", () => {
  it("未ログインなら UNAUTHENTICATED になり、申込は増えない", async () => {
    session.user = null;
    expect(await registerForEvent(eventId)).toEqual({ ok: false, code: "UNAUTHENTICATED" });
    expect(await cancelRegistration(eventId)).toEqual({ ok: false, code: "UNAUTHENTICATED" });
    expect(await getDb().eventRegistration.count()).toBe(0);
  });

  it("ログイン中の人として申し込み、取り消せる。どちらも詳細へ戻る", async () => {
    await expect(registerForEvent(eventId)).rejects.toThrow(
      `移動: /events/${eventId}?notice=registered`,
    );
    expect(await getDb().eventRegistration.findMany()).toMatchObject([
      { eventId, userId: attendee.id },
    ]);
    await expect(cancelRegistration(eventId)).rejects.toThrow(
      `移動: /events/${eventId}?notice=unregistered`,
    );
    expect(await getDb().eventRegistration.count()).toBe(0);
  });

  it("失敗したときも、最新の状態を表示し直す", async () => {
    session.user = organizer;
    expect(await registerForEvent(eventId)).toEqual({ ok: false, code: "OWN_EVENT" });
    expect(revalidatePath).toHaveBeenCalledOnce();
  });

  it("文字列でない ID を直接送られても、例外にしない", async () => {
    const id = { not: "x" } as unknown as string;
    expect(await registerForEvent(id)).toEqual({ ok: false, code: "NOT_FOUND" });
    expect(await cancelRegistration(id)).toEqual({ ok: false, code: "NOT_FOUND" });
  });
});
