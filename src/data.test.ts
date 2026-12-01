import { expect, test } from "vitest";
import { goalMinutes, loggedSeconds, remainingSeconds } from "./data";

const at = (h: number, m = 0, day = 15) => new Date(2026, 5, day, h, m).getTime();

test("sums only the given day and counts a running session up to now", () => {
  const sessions = [
    { start: at(9), end: at(10) },
    { start: at(11), end: null },
    { start: at(9, 0, 14), end: at(10, 0, 14) },
  ];
  expect(loggedSeconds(sessions, at(12), at(11, 30))).toBe(3600 + 1800);
});

test("clips a session crossing midnight to the day", () => {
  const sessions = [{ start: at(23, 0, 14), end: at(1, 0, 15) }];
  expect(loggedSeconds(sessions, at(12), at(12))).toBe(3600);
});

test("remaining is goal minus logged", () => {
  const data = { defaultGoalMinutes: 60, goalOverrides: {}, sessions: [{ start: at(9), end: at(9, 20) }], projects: [], assignments: [], currentProject: null };
  expect(remainingSeconds(data, at(12))).toBe(40 * 60);
});

test("override wins for its day only", () => {
  const data = { defaultGoalMinutes: 480, goalOverrides: { "2026-06-15": 120 }, sessions: [], projects: [], assignments: [], currentProject: null };
  expect(goalMinutes(data, at(12))).toBe(120);
  expect(goalMinutes(data, at(12, 0, 16))).toBe(480);
});
