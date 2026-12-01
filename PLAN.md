# Plan: Ticker
autopilot: off

Design: "Instrument" look (chosen by the user): always dark, translucent macOS window, huge monospaced digits, one warm accent, hairline dividers, square controls. Every screen uses the shared style tokens from M1.7.

## Phase 4: Past days
Branch: feat/p4-past-days
Goal: Step to past days in the day view to correct their sessions and split them into projects.
Done when: prev/next arrows in the day view step to past days, where the day's timeline can be split into projects; its sessions can have start/end changed, be deleted, or a missing session can be added; when a session is shortened or deleted, project assignments outside any session are cut back automatically; changes persist in ~/Desktop/ticker.json and are reflected in that day's timeline and countdown totals; cut-back logic is covered by unit tests; `scripts/check.sh` passes.
Risk: high (deletes and rewrites stored work sessions)
Status: todo
- [ ] M4.1 Prev/next arrows in the day view to step to past days
- [ ] M4.2 Edit a session's start and end time
- [ ] M4.3 Delete a session
- [ ] M4.4 Add a missing session to a day
- [ ] M4.5 Cut back project assignments that fall outside sessions after an edit or delete, with unit tests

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
