import { expect, test } from "vitest";
import { fmtGoal, formatDuration } from "./format";

test("formats durations", () => {
  expect(formatDuration(0)).toBe("0:00:00");
  expect(formatDuration(3725)).toBe("1:02:05");
  expect(formatDuration(-61)).toBe("-0:01:01");
});

test("formats goals", () => {
  expect(fmtGoal(375)).toBe("6h 15m");
  expect(fmtGoal(480)).toBe("8h");
  expect(fmtGoal(45)).toBe("45m");
});
