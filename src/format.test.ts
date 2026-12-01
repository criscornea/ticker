import { expect, test } from "vitest";
import { formatDuration } from "./format";

test("formats durations", () => {
  expect(formatDuration(0)).toBe("0:00:00");
  expect(formatDuration(3725)).toBe("1:02:05");
  expect(formatDuration(-61)).toBe("-0:01:01");
});
