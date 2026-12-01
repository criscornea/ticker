import { expect, test } from "vitest";
import { Data } from "./data";
import { monthGoalMinutes, monthSlices, monthWorked } from "./monthStats";

const at = (day: number, h: number, mo = 5) => new Date(2026, mo, day, h).getTime();
const base: Data = {
  defaultGoalMinutes: 480,
  goalOverrides: { "2026-06-11": 120 },
  sessions: [
    { start: at(10, 9), end: at(10, 13) },
    { start: at(11, 9), end: at(11, 11) },
    { start: at(10, 22), end: at(11, 1) }, // crosses midnight: counts both days
    { start: at(30, 22), end: at(1, 2, 6) }, // crosses into July
  ],
  projects: [{ id: 1, name: "A", color: "#ff0000" }, { id: 2, name: "B", color: "#00ff00" }],
  assignments: [
    { start: at(10, 9), end: at(10, 11), project: 1 },
    { start: at(11, 9), end: at(11, 10), project: 2 },
  ],
  currentProject: null,
};

test("slices per project plus unassigned, clipped to the month", () => {
  const s = monthSlices(base, at(15, 12), at(15, 12));
  expect(s.map((x) => [x.name, x.seconds / 3600])).toEqual([["A", 2], ["B", 1], ["Unassigned", 4 + 2 + 3 + 2 - 3]]);
  expect(monthWorked(base, at(15, 12), at(15, 12))).toBe(11 * 3600);
});

test("no logged time gives no slices", () => {
  expect(monthSlices({ ...base, sessions: [], assignments: [] }, at(15, 12), at(15, 12))).toEqual([]);
});

test("goal sums only days with sessions, honouring overrides", () => {
  // days 10, 11 (override 120), 30
  expect(monthGoalMinutes(base, at(15, 12), at(15, 12))).toBe(480 + 120 + 480);
});

test("a running session counts up to now", () => {
  const d = { ...base, sessions: [{ start: at(10, 9), end: null }], assignments: [] };
  expect(monthWorked(d, at(10, 12), at(10, 12))).toBe(3 * 3600);
  expect(monthGoalMinutes(d, at(10, 12), at(10, 12))).toBe(480);
});
