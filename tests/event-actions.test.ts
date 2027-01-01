import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cancelEvent, createEvent, updateEvent } from "@/features/events/actions";
import { toDateTimeInput } from "@/lib/date-time";
import { getDb } from "@/server/db";
import { resetDb } from "./support/reset-db";

const session = vi.hoisted((): { user: { id: string; displayName: string } | null } => ({
  user: null,
}));
vi.mock("@/server/current-user", () => ({ getCurrentUser: async () => session.user }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
// 本物と同じく、例外で処理を止める
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`移動: ${url}`);
  },
}));

const HOUR = 60 * 60 * 1000;
const fromNow = (hours: number) => toDateTimeInput(new Date(Date.now() + hours * HOUR));

function form(changes: Record<string, string> = {}): FormData {
  const values = {
    title: "もくもく会",
    description: "静かに集中する会です。",
    category: "study",
    startsAt: fromNow(48),
    endsAt: fromNow(50),
    location: "オンライン",
    capacity: "5",
    registrationDeadline: fromNow(24),
    ...changes,
  };
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

async function createUser(displayName: string) {
  return getDb().user.create({
    data: { displayName, email: `${displayName}@example.com`, passwordHash: "x" },
    select: { id: true, displayName: true },
  });
}

let organizer: { id: string; displayName: string };
let other: { id: string; displayName: string };

/** 主催者として投稿し、ログイン状態を変えずに ID を返す。 */
async function post(): Promise<string> {
  session.user = organizer;
  await expect(createEvent(form())).rejects.toThrow("移動:");
  return (await getDb().event.findFirstOrThrow()).id;
}

beforeEach(async () => {
  await resetDb();
  organizer = await createUser("haruka");
  other = await createUser("minami");
  session.user = null;
});
afterAll(() => getDb().$disconnect());

describe("createEvent", () => {
  it("未ログインなら UNAUTHENTICATED になり、イベントは増えない", async () => {
    expect(await createEvent(form())).toEqual({ ok: false, code: "UNAUTHENTICATED" });
    expect(await getDb().event.count()).toBe(0);
  });

  it("投稿すると詳細へ移る。主催者は送られた値ではなく、ログイン中の人になる", async () => {
    session.user = organizer;
    const data = form({ organizerId: other.id, registrationCount: "5" });
    await expect(createEvent(data)).rejects.toThrow(
      /^移動: \/events\/[0-9a-f-]{36}\?notice=created$/,
    );
    expect(await getDb().event.findFirst()).toMatchObject({
      organizerId: organizer.id,
      registrationCount: 0,
    });
  });

  it("入力の誤りは項目ごとに返す", async () => {
    session.user = organizer;
    expect(await createEvent(form({ title: " ", capacity: "0" }))).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
      fieldErrors: {
        title: ["タイトルは1〜60文字で入力してください"],
        capacity: ["定員は1〜1,000の整数で入力してください"],
      },
    });
  });
});

describe("updateEvent と cancelEvent", () => {
  it("未ログインの人と他人にはできず、内容も変わらない", async () => {
    const id = await post();
    const before = await getDb().event.findFirst();
    for (const [user, code] of [
      [null, "UNAUTHENTICATED"],
      [other, "FORBIDDEN"],
    ] as const) {
      session.user = user;
      // 他人には、入力の誤りではなく権限がないことだけを伝える
      expect(await updateEvent(id, form({ title: "" }))).toEqual({ ok: false, code });
      expect(await cancelEvent(id)).toEqual({ ok: false, code });
    }
    expect(await getDb().event.findFirst()).toEqual(before);
  });

  it("主催者が保存すると詳細へ、削除するとマイページへ移る", async () => {
    const id = await post();
    await expect(updateEvent(id, form({ title: "変更後" }))).rejects.toThrow(
      `移動: /events/${id}?notice=updated`,
    );
    expect(await getDb().event.findFirst()).toMatchObject({ title: "変更後" });
    await expect(cancelEvent(id)).rejects.toThrow("移動: /mypage?notice=deleted");
  });

  it("締切を過ぎていても、締切を変えなければ場所を直せる", async () => {
    const id = await post();
    const passed = fromNow(-1);
    await getDb().event.update({
      where: { id },
      data: { registrationDeadline: new Date(`${passed}:00+09:00`) },
    });
    const changes = { location: "会議室", registrationDeadline: passed };
    await expect(updateEvent(id, form(changes))).rejects.toThrow("notice=updated");
    expect(await updateEvent(id, form({ registrationDeadline: fromNow(-2) }))).toMatchObject({
      code: "VALIDATION_ERROR",
      fieldErrors: { registrationDeadline: [expect.any(String)] },
    });
  });

  it("定員を申込数より少なくすると CAPACITY_BELOW_COUNT になる", async () => {
    const id = await post();
    await getDb().event.update({ where: { id }, data: { registrationCount: 3 } });
    expect(await updateEvent(id, form({ capacity: "2" }))).toEqual({
      ok: false,
      code: "CAPACITY_BELOW_COUNT",
    });
  });

  it("文字列でない ID を直接送られても、例外にしない", async () => {
    session.user = organizer;
    const id = { not: "x" } as unknown as string;
    expect(await cancelEvent(id)).toEqual({ ok: false, code: "NOT_FOUND" });
    expect(await updateEvent(id, form())).toEqual({ ok: false, code: "NOT_FOUND" });
  });
});
