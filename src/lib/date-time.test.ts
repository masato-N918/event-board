import { describe, expect, it } from "vitest";
import { formatDateTime, formatPeriod, parseDateTimeInput, toDateTimeInput } from "@/lib/date-time";

const jst = (text: string) => new Date(`${text}:00+09:00`);

describe("日時の表示", () => {
  it.each([
    ["2027-01-15T19:00", "2027年1月15日(金) 19:00"],
    ["2027-01-16T00:05", "2027年1月16日(土) 0:05"],
    ["2026-12-31T23:59", "2026年12月31日(木) 23:59"],
  ])("%s を日本時間で表示する", (value, expected) => {
    expect(formatDateTime(jst(value))).toBe(expected);
  });

  it("同じ日に終わるなら、終了は時刻だけにする", () => {
    expect(formatPeriod(jst("2027-01-15T19:00"), jst("2027-01-15T21:00"))).toBe(
      "2027年1月15日(金) 19:00〜21:00",
    );
  });

  it("日本時間で日をまたぐなら、終了の日付も出す", () => {
    expect(formatPeriod(jst("2027-01-15T23:00"), jst("2027-01-16T00:00"))).toBe(
      "2027年1月15日(金) 23:00〜2027年1月16日(土) 0:00",
    );
  });
});

describe("datetime-local の値", () => {
  it("日本時間として読み、同じ値に戻せる", () => {
    const date = parseDateTimeInput("2027-01-15T08:30");
    expect(date).toEqual(new Date("2027-01-14T23:30:00.000Z"));
    expect(date && toDateTimeInput(date)).toBe("2027-01-15T08:30");
  });

  it.each([
    "",
    "2027-01-15",
    "2027-01-15 19:00",
    "2027-02-30T10:00",
    "2027-13-01T10:00",
    "2027-01-15T24:00",
    "2027-01-15T19:00Z",
  ])("「%s」は読めない", (value) => {
    expect(parseDateTimeInput(value)).toBeNull();
  });
});
