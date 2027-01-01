import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createEventSchema } from "@/features/events/schema";

const jst = (text: string) => new Date(`${text}:00+09:00`);
const now = jst("2027-01-10T12:00");
const valid = {
  title: "もくもく会",
  description: "静かに集中する会です。",
  category: "study",
  startsAt: "2027-01-15T19:00",
  endsAt: "2027-01-15T21:00",
  location: "オンライン",
  capacity: "20",
  registrationDeadline: "2027-01-14T18:00",
};
const START = "開始日時は現在より後にしてください";
const END = "終了日時は開始日時より後にしてください";
const DEADLINE = "申込締切は現在より後で、開始日時以前にしてください";

function errorsOf(input: Record<string, unknown>, currentDeadline?: Date) {
  const result = createEventSchema({ now, currentDeadline }).safeParse({ ...valid, ...input });
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

describe("createEventSchema", () => {
  it("DB に入れる形に変える", () => {
    const input = { ...valid, title: " もくもく会 ", description: "1行目\r\n2行目\r\n" };
    expect(createEventSchema({ now }).parse(input)).toEqual({
      ...valid,
      description: "1行目\n2行目",
      startsAt: jst(valid.startsAt),
      endsAt: jst(valid.endsAt),
      registrationDeadline: jst(valid.registrationDeadline),
      capacity: 20,
    });
  });

  describe.each([
    ["title", 60, "タイトルは1〜60文字で入力してください"],
    ["description", 2000, "説明は1〜2,000文字で入力してください"],
    ["location", 100, "場所は1〜100文字で入力してください"],
  ])("%s", (name, max, message) => {
    it("上限ちょうどは使える", () => {
      expect(errorsOf({ [name]: "🎉".repeat(max) })).toEqual({});
    });

    it.each([
      ["上限を超える", "あ".repeat(max + 1)],
      ["空白だけ", " 　\n"],
      ["NUL 文字を含む", "a\0b"],
      ["項目がない", undefined],
    ])("%sとエラーになる", (_name, value) => {
      expect(errorsOf({ [name]: value })).toEqual({ [name]: [message] });
    });
  });

  it("説明の改行は、CRLF でも1文字と数える", () => {
    expect(errorsOf({ description: `a${"\r\n".repeat(1998)}b` })).toEqual({});
  });

  it.each(["", "xxx", undefined])("カテゴリが「%s」ならエラーになる", (category) => {
    expect(errorsOf({ category })).toEqual({ category: ["カテゴリを選んでください"] });
  });

  it.each(["1", "1000", " 5 "])("定員「%s」は使える", (capacity) => {
    expect(errorsOf({ capacity })).toEqual({});
  });

  it.each(["0", "1001", "-1", "1.5", "1e2", "abc", "", undefined])(
    "定員「%s」はエラーになる",
    (capacity) => {
      expect(errorsOf({ capacity })).toEqual({
        capacity: ["定員は1〜1,000の整数で入力してください"],
      });
    },
  );
});

describe("日時の前後", () => {
  it("開始は現在より後でなければならない", () => {
    const rest = { registrationDeadline: "2027-01-10T12:01", endsAt: "2027-01-10T13:00" };
    expect(errorsOf({ ...rest, startsAt: "2027-01-10T12:01" })).toEqual({});
    expect(errorsOf({ ...rest, startsAt: "2027-01-10T12:00" })).toMatchObject({
      startsAt: [START],
    });
  });

  it("終了が開始と同じならエラーになる", () => {
    expect(errorsOf({ endsAt: valid.startsAt })).toEqual({ endsAt: [END] });
    expect(errorsOf({ endsAt: "2027-01-15T19:01" })).toEqual({});
  });

  it("締切は開始と同じでもよく、1分でも後ならエラーになる", () => {
    expect(errorsOf({ registrationDeadline: valid.startsAt })).toEqual({});
    expect(errorsOf({ registrationDeadline: "2027-01-15T19:01" })).toEqual({
      registrationDeadline: [DEADLINE],
    });
  });

  it("締切が現在ちょうどならエラーになる", () => {
    expect(errorsOf({ registrationDeadline: "2027-01-10T12:00" })).toEqual({
      registrationDeadline: [DEADLINE],
    });
  });

  it("読めない日時には、項目ごとに1つずつ文言を出す", () => {
    const empty = { startsAt: "", endsAt: "2027-02-30T10:00", registrationDeadline: undefined };
    expect(errorsOf(empty)).toEqual({
      startsAt: [START],
      endsAt: [END],
      registrationDeadline: [DEADLINE],
    });
  });

  it("ほかの項目に誤りがあっても、前後の誤りを同時に知らせる", () => {
    expect(errorsOf({ title: "", endsAt: valid.startsAt })).toEqual({
      title: ["タイトルは1〜60文字で入力してください"],
      endsAt: [END],
    });
  });
});

describe("編集のときの締切", () => {
  const passed = "2027-01-09T18:00";

  it("変えなければ、過ぎていてもよい", () => {
    expect(errorsOf({ registrationDeadline: passed }, jst(passed))).toEqual({});
  });

  it("別の過去の日時には変えられず、先の日時には延ばせる", () => {
    expect(errorsOf({ registrationDeadline: "2027-01-09T19:00" }, jst(passed))).toEqual({
      registrationDeadline: [DEADLINE],
    });
    expect(errorsOf({ registrationDeadline: "2027-01-12T18:00" }, jst(passed))).toEqual({});
  });
});
