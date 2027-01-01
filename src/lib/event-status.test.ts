import { describe, expect, it } from "vitest";
import { getEventStatus } from "@/lib/event-status";

const time = (hour: number) => new Date(Date.UTC(2027, 0, 15, hour));
const event = {
  registrationDeadline: time(8),
  startsAt: time(10),
  endsAt: time(12),
  registrationCount: 0,
  capacity: 2,
};
const before = (date: Date) => new Date(date.getTime() - 1);

describe("getEventStatus", () => {
  it.each([
    ["締切の直前", before(time(8)), "open"],
    ["締切ちょうど", time(8), "closed"],
    ["開始の直前", before(time(10)), "closed"],
    ["開始ちょうど", time(10), "ongoing"],
    ["終了の直前", before(time(12)), "ongoing"],
    ["終了ちょうど", time(12), "ended"],
  ])("%s", (_name, now, expected) => {
    expect(getEventStatus(event, now)).toBe(expected);
  });

  it("申込数が定員に達したら満員。締切後は締切を優先する", () => {
    const full = { ...event, registrationCount: 2 };
    expect(getEventStatus(full, time(7))).toBe("full");
    expect(getEventStatus({ ...event, registrationCount: 1 }, time(7))).toBe("open");
    expect(getEventStatus(full, time(8))).toBe("closed");
  });

  it("削除されていれば、いつでも開催中止", () => {
    expect(getEventStatus({ ...event, canceledAt: time(1) }, time(13))).toBe("canceled");
  });
});
