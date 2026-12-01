# Plan: Ticker
autopilot: off

Design: "Instrument" look (chosen by the user): always dark, translucent macOS window, huge monospaced digits, one warm accent, hairline dividers, square controls. Every screen uses the shared style tokens from M1.7.

## Phase 2: Menu bar countdown
Branch: feat/p2-menubar
Goal: The remaining time is shown as the macOS menu bar tray title, with a small menu to control the app.
Done when: a tray item in the macOS menu bar shows the remaining time, updating live while a session runs and holding while paused; clicking it opens a menu with Start/Pause, Show window and Quit; Start/Pause from the menu has the same effect as the window button; Show window brings the main window to the front; Quit exits the app; `scripts/check.sh` passes.
Risk: low
Status: todo
- [ ] M2.1 Tray item in the macOS menu bar showing the remaining time as its title
- [ ] M2.2 Live tray title updates while a session runs
- [ ] M2.3 Tray menu with Start/Pause, Show window and Quit

## Phase 3: Projects and day timeline
Branch: feat/p3-timeline
Goal: Split a day's logged time into projects by drag-selecting ranges on a timeline.
Done when: projects (name and colour) can be added, edited and removed from a flat list; the day timeline shows the logged sessions; drag-selecting snaps to 15-minute steps; a selected range can be assigned to a project but only the parts covering logged sessions are kept; a new assignment replaces the overlapping part of existing ones; assignments persist in ~/Desktop/ticker.json and show in the project's colour after restart; clipping and replace logic are covered by unit tests; `scripts/check.sh` passes.
Risk: low
Status: todo
- [ ] M3.1 Project list with name and colour, saved to the JSON file
- [ ] M3.2 Day timeline rendering the day's logged sessions
- [ ] M3.3 Drag-select on the timeline snapped to 15-minute steps, with unit tests for snapping
- [ ] M3.4 Assign a selected range to a project, clipped to logged sessions, with unit tests
- [ ] M3.5 New assignments replace the overlapping part of existing ones, with unit tests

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
