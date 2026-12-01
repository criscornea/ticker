# Plan: Ticker
autopilot: off

Design: "Instrument" look (chosen by the user): always dark, translucent macOS window, huge monospaced digits, one warm accent, hairline dividers, square controls. Every screen uses the shared style tokens from M1.7.

## Phase 6: Current project
Branch: feat/p6-current-project
Goal: Pick the current project on the main page so worked time is assigned to it automatically and the countdown shows its colour.
Done when: the main page has a small project picker, styled with the shared "Instrument" style tokens, that sets the current project or none; the choice persists in ~/Desktop/ticker.json; time worked while a project is selected is assigned to it automatically and can still be changed on the timeline; switching project while the timer runs splits the assignment at that moment (time before stays with the old project, time after goes to the new one) and the session keeps running; the running countdown digits and progress bar use the current project's colour, or the same grey as Unassigned when none is selected; paused stays dimmed; the menu bar menu is unchanged; assignment and split logic are covered by unit tests; `scripts/check.sh` passes.
Risk: low
Status: in-progress
- [x] M6.1 Store the current project (or none) in the JSON file, with unit tests
- [ ] M6.2 Project picker on the main page using the shared style tokens
- [ ] M6.3 Auto-assign worked time to the current project, with unit tests
- [ ] M6.4 Split the assignment when the project is switched while the timer runs, with unit tests
- [ ] M6.5 Countdown digits and progress bar in the current project's colour, grey when none, dimmed when paused

## Done
- Phase 1: Daily countdown
- Phase 2: Menu bar countdown
- Phase 3: Projects and day timeline
- Phase 4: Past days
- Phase 5: Month view
