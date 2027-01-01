import { describe, expect, it } from "vitest";
import { getRegistrationView } from "@/lib/registration-view";

const DEADLINE = new Date("2027-01-14T09:00:00.000Z");
const STARTS_AT = new Date("2027-01-15T10:00:00.000Z");
const ENDS_AT = new Date("2027-01-15T12:00:00.000Z");
const before = (date: Date) => new Date(date.getTime() - 1);

const event = {
  startsAt: STARTS_AT,
  endsAt: ENDS_AT,
  registrationDeadline: DEADLINE,
  registrationCount: 1,
  capacity: 2,
};
const full = { ...event, registrationCount: 2 };
const guest = { isLoggedIn: false, isRegistered: false };
const member = { isLoggedIn: true, isRegistered: false };
const attendee = { isLoggedIn: true, isRegistered: true };

describe("getRegistrationView", () => {
  it.each([
    ["受付中・未ログイン", event, guest, before(DEADLINE), "login"],
    ["受付中・ログイン中", event, member, before(DEADLINE), "open"],
    ["満員・未ログイン", full, guest, before(DEADLINE), "full"],
    ["満員・ログイン中", full, member, before(DEADLINE), "full"],
    ["締切ちょうど", event, member, DEADLINE, "closed"],
    ["満員で締切後", full, member, DEADLINE, "closed"],
    ["開始後", event, member, STARTS_AT, "closed"],
    ["終了後", event, guest, ENDS_AT, "closed"],
    ["申込済み", event, attendee, before(DEADLINE), "registered"],
    ["満員で申込済み", full, attendee, before(DEADLINE), "registered"],
    ["申込済み・締切ちょうど", event, attendee, DEADLINE, "registered-closed"],
    ["申込済み・開始の直前", event, attendee, before(STARTS_AT), "registered-closed"],
    ["申込済み・開始ちょうど", event, attendee, STARTS_AT, "registered-started"],
  ] as const)("%s", (_name, state, viewer, now, expected) => {
    expect(getRegistrationView(state, viewer, now)).toBe(expected);
  });
});
