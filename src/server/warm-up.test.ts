import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { warmUp } from "./warm-up";

const findFirst = vi.hoisted(() => vi.fn<() => Promise<unknown>>());
vi.mock("@/server/db", () => ({ getDb: () => ({ event: { findFirst } }) }));

const warn = vi.spyOn(console, "warn");

beforeEach(() => {
  vi.useFakeTimers();
  warn.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
});

it("DB に1回問い合わせ、警告を出さずに終わる", async () => {
  findFirst.mockResolvedValue(null);
  await warmUp();
  expect(findFirst).toHaveBeenCalledOnce();
  expect(warn).not.toHaveBeenCalled();
});

it("DB につながらなくても例外にせず、エラーの中身をログに出さない", async () => {
  findFirst.mockRejectedValue(new Error("secret-host に接続できません"));
  await warmUp();
  expect(warn).toHaveBeenCalledOnce();
  expect(JSON.stringify(warn.mock.calls)).not.toContain("secret-host");
});

it("DB から返事がなければ、5秒で待つのをやめる", async () => {
  findFirst.mockReturnValue(new Promise(() => {}));
  const done = vi.fn();
  void warmUp().then(done);
  await vi.advanceTimersByTimeAsync(4999);
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(done).toHaveBeenCalledOnce();
  expect(warn).toHaveBeenCalledOnce();
});
