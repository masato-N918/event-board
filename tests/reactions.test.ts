import { Client } from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as commentActions from "@/features/comments/actions";
import * as likeActions from "@/features/likes/actions";
import { createComment, deleteComment, listComments } from "@/server/comments";
import { getDb } from "@/server/db";
import { getLikes, setLike } from "@/server/likes";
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
const NOW = new Date("2027-01-10T00:00:00.000Z");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * HOUR);
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const fail = (code: string) => ({ ok: false, code });

let organizer: { id: string; displayName: string };
let member: { id: string; displayName: string };
let eventId: string;

const cancelEvent = () =>
  getDb().event.update({ where: { id: eventId }, data: { canceledAt: NOW } });
const countComments = () => getDb().comment.count();

async function addComment(userId: string, body = "こんにちは", createdAt = NOW): Promise<string> {
  const comment = await getDb().comment.create({ data: { eventId, userId, body, createdAt } });
  return comment.id;
}

function form(body: string): FormData {
  const data = new FormData();
  data.set("body", body);
  return data;
}

beforeEach(async () => {
  await resetDb();
  const createUser = (displayName: string) =>
    getDb().user.create({
      data: { displayName, email: `${displayName}@example.com`, passwordHash: "x" },
      select: { id: true, displayName: true },
    });
  organizer = await createUser("haruka");
  member = await createUser("minami");
  // 終了したイベントにも反応できることを、すべてのテストで同時に確かめる
  const event = await getDb().event.create({
    data: {
      title: "もくもく会",
      description: "説明",
      category: "study",
      location: "オンライン",
      capacity: 1,
      startsAt: hoursLater(-4),
      endsAt: hoursLater(-2),
      registrationDeadline: hoursLater(-5),
      organizerId: organizer.id,
    },
  });
  eventId = event.id;
  session.user = null;
});
afterAll(() => getDb().$disconnect());

describe("いいね", () => {
  it("付けると件数が増え、外すと減り、もう一度付けられる。主催者も付けられる", async () => {
    expect(await setLike(eventId, member.id, true)).toEqual({ ok: true, data: { count: 1 } });
    expect(await setLike(eventId, organizer.id, true)).toEqual({ ok: true, data: { count: 2 } });
    expect(await setLike(eventId, member.id, false)).toEqual({ ok: true, data: { count: 1 } });
    expect(await getLikes(eventId, member.id)).toEqual({ count: 1, isLiked: false });
    expect(await getLikes(eventId, organizer.id)).toEqual({ count: 1, isLiked: true });
    expect(await setLike(eventId, member.id, true)).toEqual({ ok: true, data: { count: 2 } });
    // 未ログインの人には件数だけが分かる
    expect(await getLikes(eventId, null)).toEqual({ count: 2, isLiked: false });
  });

  it("「付ける」を同時に何度送っても、1件のまま", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => setLike(eventId, member.id, true)),
    );
    expect(results).toEqual(Array(5).fill({ ok: true, data: { count: 1 } }));
    expect(await getDb().eventLike.count()).toBe(1);
  });

  it("削除済み・存在しない・誤った形の ID は NOT_FOUND になる", async () => {
    await cancelEvent();
    for (const id of [eventId, UNKNOWN_ID, "abc"]) {
      expect(await setLike(id, member.id, true)).toEqual(fail("NOT_FOUND"));
      expect(await setLike(id, member.id, false)).toEqual(fail("NOT_FOUND"));
    }
  });

  it("Server Action は、ログインと型を確かめる", async () => {
    expect(await likeActions.setLike(eventId, true)).toEqual(fail("UNAUTHENTICATED"));
    session.user = member;
    expect(await likeActions.setLike(eventId, "true" as unknown as boolean)).toEqual(
      fail("VALIDATION_ERROR"),
    );
    expect(await getDb().eventLike.count()).toBe(0);
    expect(await likeActions.setLike(eventId, true)).toEqual({ ok: true, data: { count: 1 } });
    expect(await getLikes(eventId, member.id)).toEqual({ count: 1, isLiked: true });
  });
});

describe("コメントの一覧", () => {
  it("未ログインなら、件数だけを返す", async () => {
    await addComment(member.id);
    expect(await listComments(eventId, null, 1)).toEqual({ total: 1, comments: null });
  });

  it("新しい順に返し、主催者と自分のコメントが分かる。ユーザーの ID は含まない", async () => {
    const first = await addComment(member.id, "質問", hoursLater(-2));
    const second = await addComment(organizer.id, "回答", hoursLater(-1));
    expect(await listComments(eventId, member.id, 1)).toEqual({
      total: 2,
      comments: [
        {
          id: second,
          body: "回答",
          createdAt: hoursLater(-1),
          authorName: "haruka",
          isOrganizer: true,
          isMine: false,
        },
        {
          id: first,
          body: "質問",
          createdAt: hoursLater(-2),
          authorName: "minami",
          isOrganizer: false,
          isMine: true,
        },
      ],
    });
  });

  it("21件なら、20件と1件に重複なく分ける", async () => {
    // 日時が同じでも、ID の逆順で並びが決まる
    for (let i = 0; i < 21; i++) await addComment(member.id);
    const pages = await Promise.all(
      [1, 2, 3].map((page) => listComments(eventId, member.id, page)),
    );
    expect(pages.map(({ comments, total }) => [comments?.length, total])).toEqual([
      [20, 21],
      [1, 21],
      [0, 21],
    ]);
    const ids = pages.flatMap(({ comments }) => comments?.map(({ id }) => id) ?? []);
    expect(ids).toEqual([...new Set(ids)].sort().reverse());
  });

  it("SQL の数は、1件でも20件でも同じ", async () => {
    const query = vi.spyOn(Client.prototype, "query");
    const countQueries = async () => {
      query.mockClear();
      await listComments(eventId, member.id, 1);
      return query.mock.calls.length;
    };
    try {
      await addComment(member.id);
      const one = await countQueries();
      for (let i = 0; i < 19; i++) await addComment(i % 2 ? member.id : organizer.id);
      expect(one).toBeGreaterThan(0);
      expect(await countQueries()).toBe(one);
    } finally {
      query.mockRestore();
    }
  });
});

describe("コメントの投稿", () => {
  it("未ログインなら UNAUTHENTICATED になり、増えない", async () => {
    expect(await commentActions.createComment(eventId, form("こんにちは"))).toEqual(
      fail("UNAUTHENTICATED"),
    );
    expect(await countComments()).toBe(0);
  });

  it("500文字まで投稿でき、ログイン中の人のコメントになる", async () => {
    session.user = member;
    const body = "😀".repeat(500);
    await expect(commentActions.createComment(eventId, form(body))).rejects.toThrow(
      `移動: /events/${eventId}?notice=commented`,
    );
    expect(await getDb().comment.findFirst()).toMatchObject({ eventId, userId: member.id, body });
  });

  it.each(["あ".repeat(501), " \n　"])("501文字と空白だけは、誤りになる", async (body) => {
    session.user = member;
    expect(await commentActions.createComment(eventId, form(body))).toEqual({
      ok: false,
      code: "VALIDATION_ERROR",
      fieldErrors: { body: ["コメントは1〜500文字で入力してください"] },
    });
    expect(await countComments()).toBe(0);
  });

  it("HTML も、文字としてそのまま保存する", async () => {
    const body = "<img src=x onerror=alert(1)>";
    await createComment(eventId, member.id, body);
    expect((await listComments(eventId, member.id, 1)).comments?.[0]?.body).toBe(body);
  });

  it("削除済み・存在しない・誤った形の ID は NOT_FOUND になる", async () => {
    await cancelEvent();
    for (const id of [eventId, UNKNOWN_ID, "abc"]) {
      expect(await createComment(id, member.id, "こんにちは")).toEqual(fail("NOT_FOUND"));
    }
  });

  it.each(["", "あ".repeat(501)])("DB の制約でも、文字数を守る", async (body) => {
    await expect(addComment(member.id, body)).rejects.toThrow();
  });
});

describe("コメントの削除", () => {
  it("他人のコメントは、主催者でも消せない", async () => {
    const id = await addComment(member.id);
    expect(await commentActions.deleteComment(id)).toEqual(fail("UNAUTHENTICATED"));
    session.user = organizer;
    expect(await commentActions.deleteComment(id)).toEqual(fail("FORBIDDEN"));
    expect(await countComments()).toBe(1);
  });

  it("自分のコメントを消すと、件数が減る", async () => {
    const id = await addComment(member.id);
    await addComment(organizer.id);
    session.user = member;
    await expect(commentActions.deleteComment(id)).rejects.toThrow(
      `移動: /events/${eventId}?notice=uncommented`,
    );
    expect((await listComments(eventId, null, 1)).total).toBe(1);
  });

  it("同時に2回送ると、1回だけ成功する", async () => {
    const id = await addComment(member.id);
    const results = await Promise.all([1, 2].map(() => deleteComment(id, member.id)));
    expect(results).toContainEqual({ ok: true, data: { eventId } });
    expect(results).toContainEqual(fail("NOT_FOUND"));
  });

  it("削除されたイベントのコメント・存在しない・誤った形の ID は NOT_FOUND になる", async () => {
    const id = await addComment(member.id);
    await cancelEvent();
    for (const target of [id, UNKNOWN_ID, "abc"]) {
      expect(await deleteComment(target, member.id)).toEqual(fail("NOT_FOUND"));
    }
    expect(await countComments()).toBe(1);
  });
});
