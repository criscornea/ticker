import { expect, test } from "vitest";
import { atTime, snapRange, STEP_MS } from "./timeMath";

const from = new Date(2026, 5, 15).getTime();
const to = new Date(2026, 5, 16).getTime();
const at = (h: number, m = 0) => from + (h * 60 + m) * 60000;

test("snaps both ends to the nearest 15 minutes", () => {
  expect(snapRange(at(9, 6), at(10, 8), from, to)).toEqual([at(9, 0), at(10, 15)]);
  expect(snapRange(at(9, 8), at(10, 22), from, to)).toEqual([at(9, 15), at(10, 15)]);
});

test("accepts a backwards drag", () => {
  expect(snapRange(at(11), at(10), from, to)).toEqual([at(10), at(11)]);
});

test("a click selects one step", () => {
  expect(snapRange(at(9, 3), at(9, 4), from, to)).toEqual([at(9), at(9) + STEP_MS]);
});

test("stays inside the day", () => {
  expect(snapRange(at(23, 50), to + 3600000, from, to)).toEqual([at(23, 45), to]);
  expect(snapRange(from - 3600000, at(1), from, to)).toEqual([from, at(1)]);
  expect(snapRange(to, to, from, to)).toEqual([to - STEP_MS, to]);
});

test("atTime parses HH:MM on the base day; end 00:00 is the next midnight", () => {
  expect(atTime(at(12), "09:30")).toBe(at(9, 30));
  expect(atTime(at(12), "00:00")).toBe(from);
  expect(atTime(at(12), "00:00", true)).toBe(to);
  expect(atTime(at(12), "")).toBeNull();
});
