import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/dev-images/[...key]/route";
import { cancelEvent, createEvent, updateEvent } from "@/features/events/actions";
import { IMAGE_MAX_BYTES } from "@/features/events/image";
import { parseEventSearch } from "@/features/events/search-params";
import { toDateTimeInput } from "@/lib/date-time";
import { getDb } from "@/server/db";
import { processEventImage } from "@/server/event-image";
import { getEvent, listEvents, updateEvent as updateEventOnServer } from "@/server/events";
import { createLocalStorage, createS3Storage, type ImageStorage } from "@/server/image-storage";
import { listMyEvents } from "@/server/my-events";
import { resetDb } from "./support/reset-db";

const mocks = vi.hoisted(() => ({
  user: null as { id: string; displayName: string } | null,
  storage: null as unknown,
}));
vi.mock("@/server/current-user", () => ({ getCurrentUser: async () => mocks.user }));
// 開発用の画像に触れないよう、一時フォルダに保存する
vi.mock("@/server/image-storage", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getImageStorage: () => mocks.storage,
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
// 本物と同じく、例外で処理を止める
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`移動: ${url}`);
  },
}));

const HOUR = 60 * 60 * 1000;
const fromNow = (hours: number) => toDateTimeInput(new Date(Date.now() + hours * HOUR));
const KEY = "events/00000000-0000-4000-8000-000000000000.webp";

let root: string;
let local: ImageStorage;
let organizer: { id: string; displayName: string };
let other: { id: string; displayName: string };
let jpeg: Buffer;

const createImage = (width = 40, height = 20) =>
  sharp({ create: { width, height, channels: 3, background: "#c23a1c" } });
const toFile = (data: Buffer | string, name = "photo.jpg") =>
  new File([typeof data === "string" ? data : new Uint8Array(data)], name, { type: "image/jpeg" });

function form(changes: Record<string, string | File> = {}): FormData {
  const values = {
    title: "もくもく会",
    description: "説明",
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

/** 保存されているファイルの名前。 */
const listFiles = async () => {
  const names = await readdir(path.join(root, "events")).catch(() => []);
  return names.map((name) => `events/${name}`);
};
const findRow = () => getDb().event.findFirstOrThrow();

/** 主催者として画像つきで投稿し、イベントの ID と保存名を返す。 */
async function post(): Promise<{ id: string; key: string }> {
  await expect(createEvent(form({ image: toFile(jpeg) }))).rejects.toThrow("notice=created");
  const { id, imageKey } = await findRow();
  return { id, key: imageKey ?? "" };
}

beforeAll(async () => {
  jpeg = await createImage().jpeg().toBuffer();
});
beforeEach(async () => {
  await resetDb();
  root = await mkdtemp(path.join(tmpdir(), "event-board-images-"));
  local = createLocalStorage(root);
  mocks.storage = local;
  const createUser = (displayName: string) =>
    getDb().user.create({
      data: { displayName, email: `${displayName}@example.com`, passwordHash: "x" },
      select: { id: true, displayName: true },
    });
  organizer = await createUser("haruka");
  other = await createUser("minami");
  mocks.user = organizer;
  return () => rm(root, { recursive: true, force: true });
});
afterAll(() => getDb().$disconnect());

describe("画像の確認と変換", () => {
  const convert = async (data: Buffer | string) => {
    const result = await processEventImage(toFile(data));
    if (!result.ok) throw new Error(result.code);
    return { data: result.data, metadata: await sharp(result.data).metadata() };
  };

  it.each(["jpeg", "png", "webp"] as const)("%s を WebP に変える", async (format) => {
    const { metadata } = await convert(await createImage().toFormat(format).toBuffer());
    expect(metadata).toMatchObject({ format: "webp", width: 40, height: 20 });
  });

  it("ちょうど 5MB は受け付け、1バイト超えると IMAGE_TOO_LARGE になる", async () => {
    // JPEG は、終わりの印より後ろに余分なデータがあっても読める
    const padTo = (size: number) => Buffer.concat([jpeg, Buffer.alloc(size - jpeg.length)]);
    expect((await processEventImage(toFile(padTo(IMAGE_MAX_BYTES)))).ok).toBe(true);
    expect(await processEventImage(toFile(padTo(IMAGE_MAX_BYTES + 1)))).toEqual({
      ok: false,
      code: "IMAGE_TOO_LARGE",
    });
  });

  it("使えない形式と壊れた画像は、IMAGE_INVALID になる", async () => {
    const noisy = await sharp({
      create: {
        width: 300,
        height: 300,
        channels: 3,
        background: "#fff",
        noise: { type: "gaussian", mean: 128, sigma: 50 },
      },
    })
      .jpeg()
      .toBuffer();
    const files = {
      テキスト: "これは画像ではありません",
      空: "",
      SVG: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>',
      GIF: await createImage().gif().toBuffer(),
      先頭だけJPEG: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]),
      途中で切れたJPEG: noisy.subarray(0, noisy.length / 2),
    };
    for (const [name, data] of Object.entries(files)) {
      expect([name, await processEventImage(toFile(data))]).toEqual([
        name,
        { ok: false, code: "IMAGE_INVALID" },
      ]);
    }
  });

  it("画素数は5,000万まで受け付ける", async () => {
    const png = (width: number) => createImage(width, 5000).png({ compressionLevel: 1 }).toBuffer();
    expect((await processEventImage(toFile(await png(10_000)))).ok).toBe(true);
    expect((await processEventImage(toFile(await png(10_001)))).ok).toBe(false);
  });

  it("長い辺を 1,600px に縮め、小さい画像は広げない", async () => {
    const tall = await convert(await createImage(1000, 3200).jpeg().toBuffer());
    expect(tall.metadata).toMatchObject({ width: 500, height: 1600 });
    const small = await convert(await createImage(1600, 10).jpeg().toBuffer());
    expect(small.metadata).toMatchObject({ width: 1600, height: 10 });
  });

  it("撮影時の向きに回転し、位置情報などのメタデータを残さない", async () => {
    const photo = await createImage(40, 20)
      .withExif({
        IFD0: { Make: "TestCamera" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "35/1 40/1 0/1" },
      })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    // 元の写真には、たしかに入っている
    const before = await sharp(photo).metadata();
    expect(before.orientation).toBe(6);
    expect(before.exif?.includes("TestCamera")).toBe(true);

    const { data, metadata } = await convert(photo);
    expect(metadata).toMatchObject({ width: 20, height: 40 });
    expect([metadata.exif, metadata.xmp, metadata.iptc, metadata.orientation]).toEqual(
      Array(4).fill(undefined),
    );
    expect(data.includes("TestCamera")).toBe(false);
  });
});

describe("投稿", () => {
  it("画像を保存し、一覧・詳細・マイページで URL を返す。保存名は返さない", async () => {
    const { id, key } = await post();
    expect(key).toMatch(/^events\/[0-9a-f-]{36}\.webp$/);
    expect(await listFiles()).toEqual([key]);

    const now = new Date();
    const { events } = await listEvents(parseEventSearch({}).conditions, 1, now);
    const mine = await listMyEvents(
      organizer.id,
      { tab: "hosted", period: "upcoming", page: 1 },
      now,
    );
    for (const event of [await getEvent(id), events[0], mine.events[0]]) {
      expect(event).toMatchObject({ imageUrl: `/dev-images/${key}` });
      expect(event).not.toHaveProperty("imageKey");
    }
  });

  it("画像を選ばなくても投稿できる", async () => {
    // ファイルを選ばないとき、ブラウザは空のファイルを送る
    await expect(createEvent(form({ image: toFile("", "") }))).rejects.toThrow("notice=created");
    expect((await findRow()).imageKey).toBeNull();
    expect(await listFiles()).toEqual([]);
  });

  it("使えない画像なら、イベントも作らない", async () => {
    expect(await createEvent(form({ image: toFile("偽の画像") }))).toEqual({
      ok: false,
      code: "IMAGE_INVALID",
    });
    expect(await getDb().event.count()).toBe(0);
  });

  it("保存に失敗したら IMAGE_UPLOAD_FAILED になり、イベントも作らない", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.storage = { ...local, put: () => Promise.reject(new Error("保存できない")) };
    expect(await createEvent(form({ image: toFile(jpeg) }))).toEqual({
      ok: false,
      code: "IMAGE_UPLOAD_FAILED",
    });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
    expect(await getDb().event.count()).toBe(0);
  });
});

describe("編集と削除", () => {
  it("そのままなら変わらず、差し替えると古いファイルが消え、外すとなくなる", async () => {
    const { id, key } = await post();
    await expect(updateEvent(id, form({ imageAction: "keep" }))).rejects.toThrow("updated");
    expect(await listFiles()).toEqual([key]);

    const replacing = form({ imageAction: "replace", image: toFile(jpeg) });
    await expect(updateEvent(id, replacing)).rejects.toThrow("updated");
    const { imageKey } = await findRow();
    expect(imageKey).not.toBe(key);
    expect(await listFiles()).toEqual([imageKey]);

    await expect(updateEvent(id, form({ imageAction: "remove" }))).rejects.toThrow("updated");
    expect((await findRow()).imageKey).toBeNull();
    expect(await listFiles()).toEqual([]);

    // 画像のないイベントの編集では、画像の扱いを送らない
    await expect(updateEvent(id, form({ image: toFile(jpeg) }))).rejects.toThrow("updated");
    expect(await listFiles()).toEqual([(await findRow()).imageKey]);
  });

  it("「差し替える」で画像を選ばなければ IMAGE_REQUIRED になり、元の画像が残る", async () => {
    const { id, key } = await post();
    const data = form({ imageAction: "replace", image: toFile("", "") });
    expect(await updateEvent(id, data)).toEqual({ ok: false, code: "IMAGE_REQUIRED" });
    expect(await listFiles()).toEqual([key]);
  });

  it("イベントを削除すると、ファイルも消える", async () => {
    const { id } = await post();
    await expect(cancelEvent(id)).rejects.toThrow("notice=deleted");
    expect((await findRow()).imageKey).toBeNull();
    expect(await listFiles()).toEqual([]);
  });

  it("DB の更新に失敗したら、新しいファイルを残さず、元の画像のままにする", async () => {
    const { id, key } = await post();
    await getDb().event.update({ where: { id }, data: { registrationCount: 3 } });
    const replace = { imageAction: "replace", image: toFile(jpeg) };
    expect(await updateEvent(id, form({ ...replace, capacity: "2" }))).toEqual({
      ok: false,
      code: "CAPACITY_BELOW_COUNT",
    });
    expect((await findRow()).imageKey).toBe(key);
    expect(await listFiles()).toEqual([key]);

    // 想定外の例外でも同じ。DB の制約に違反する値を、検査を通さずに渡す
    const { title, description, category, startsAt, endsAt, location, registrationDeadline } =
      await findRow();
    const invalid = { title, description, category, startsAt, endsAt, location };
    await expect(
      updateEventOnServer(
        id,
        organizer.id,
        { ...invalid, registrationDeadline, capacity: 1001 },
        new Date(),
        { kind: "replace", file: toFile(jpeg) },
      ),
    ).rejects.toThrow();
    expect(await listFiles()).toEqual([key]);
  });

  it("他人が直接呼ぶと FORBIDDEN になり、ファイルも保存しない", async () => {
    const { id, key } = await post();
    const put = vi.fn();
    mocks.storage = { ...local, put };
    mocks.user = other;
    const data = form({ imageAction: "replace", image: toFile(jpeg) });
    expect(await updateEvent(id, data)).toEqual({ ok: false, code: "FORBIDDEN" });
    expect(put).not.toHaveBeenCalled();
    expect(await listFiles()).toEqual([key]);
  });

  it("同時に差し替えても、使われないファイルが残らない", async () => {
    const { id } = await post();
    await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        updateEvent(id, form({ imageAction: "replace", image: toFile(jpeg) })),
      ),
    );
    expect(await listFiles()).toEqual([(await findRow()).imageKey]);
  });

  it("古い画像を消せなくても操作は成功し、保存名をログに残す", async () => {
    const { id, key } = await post();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.storage = { ...local, delete: () => Promise.reject(new Error("消せない")) };
    await expect(updateEvent(id, form({ imageAction: "remove" }))).rejects.toThrow("updated");
    expect(log.mock.calls[0]).toContain(key);
    log.mockRestore();
  });
});

describe("/dev-images", () => {
  const open = (key: string) =>
    GET(new Request("http://localhost/"), { params: Promise.resolve({ key: key.split("/") }) });

  it("保存した画像を返す", async () => {
    await local.put(KEY, jpeg);
    const response = await open(KEY);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(Buffer.from(await response.arrayBuffer()).equals(jpeg)).toBe(true);
  });

  it.each([KEY, "events/../../../.env", "..\\..\\.env", "events/.env", "C:/Windows/win.ini"])(
    "ないファイルと、保存名の形でない値「%s」は 404 になる",
    async (key) => {
      expect((await open(key)).status).toBe(404);
    },
  );

  it("S3 に保存するときは、常に 404 になる", async () => {
    await local.put(KEY, jpeg);
    mocks.storage = createS3Storage(new S3Client({ region: "ap-northeast-1" }), "bucket");
    expect((await open(KEY)).status).toBe(404);
  });
});

describe("S3 の保存先", () => {
  // 通信はしない。本物の S3 での確認は段階10で行う
  const client = new S3Client({
    region: "ap-northeast-1",
    credentials: { accessKeyId: "test", secretAccessKey: "test" },
  });
  const storage = createS3Storage(client, "test-bucket");

  it("10分間だけ有効な、署名付きの URL を作る", async () => {
    const url = new URL(await storage.getUrl(KEY));
    expect(url.origin).toBe("https://test-bucket.s3.ap-northeast-1.amazonaws.com");
    expect(url.pathname).toBe(`/${KEY}`);
    expect(url.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("バケットと保存名を指定して、保存と削除を行う", async () => {
    const send = vi.spyOn(client, "send").mockImplementation(async () => ({}));
    await storage.put(KEY, jpeg);
    await storage.delete(KEY);
    expect(send.mock.calls.map(([command]) => [command.constructor.name, command.input])).toEqual([
      [
        "PutObjectCommand",
        { Bucket: "test-bucket", Key: KEY, Body: jpeg, ContentType: "image/webp" },
      ],
      ["DeleteObjectCommand", { Bucket: "test-bucket", Key: KEY }],
    ]);
    send.mockRestore();
  });
});
