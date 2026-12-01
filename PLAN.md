# Plan: Ticker
autopilot: off

Design: "Instrument" look (chosen by the user): always dark, translucent macOS window, huge monospaced digits, one warm accent, hairline dividers, square controls. Every screen uses the shared style tokens from M1.7.

## Phase 5: Month view
Branch: feat/p5-month
Goal: A month view with a pie chart of time per project and hours worked against the month's total goal.
Done when: the month view shows a plain SVG pie chart of hours per project in project colours, with logged time not assigned to any project as a grey "Unassigned" slice; it shows total hours worked next to the month's total goal, which is the sum of the goals of days that have logged sessions; prev/next arrows move to other months; no chart library is added; totals are covered by unit tests; `scripts/check.sh` passes.
Risk: low
Status: todo
- [ ] M5.1 Month aggregation of hours per project plus unassigned hours, with unit tests
- [ ] M5.2 Month total goal as the sum of goals of days with logged sessions, with unit tests
- [ ] M5.3 Plain SVG pie chart with a grey "Unassigned" slice
- [ ] M5.4 Month view screen combining the pie chart and the worked-against-goal totals
- [ ] M5.5 Prev/next arrows to move between months

## Done
- Phase 1: Daily countdown
- Phase 2: Menu bar countdown
- Phase 3: Projects and day timeline
- Phase 4: Past days
