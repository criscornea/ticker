use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::Path;

/// A work session as unix milliseconds. `end` is `None` while it is running.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Session {
    pub start: i64,
    pub end: Option<i64>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Project {
    pub id: u32,
    pub name: String,
    /// `#rrggbb`
    pub color: String,
}

/// Logged time `[start, end)` (unix ms) given to a project.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Assignment {
    pub start: i64,
    pub end: i64,
    pub project: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Data {
    pub default_goal_minutes: u32,
    /// Goal overrides keyed by local date `YYYY-MM-DD`.
    pub goal_overrides: BTreeMap<String, u32>,
    pub sessions: Vec<Session>,
    pub projects: Vec<Project>,
    pub assignments: Vec<Assignment>,
    /// Project that newly worked time is assigned to; `None` leaves it unassigned.
    pub current_project: Option<u32>,
    /// Start of the running stretch not yet assigned (unix ms).
    pub segment_start: Option<i64>,
}

impl Default for Data {
    fn default() -> Self {
        Data {
            default_goal_minutes: 8 * 60,
            goal_overrides: BTreeMap::new(),
            sessions: Vec::new(),
            projects: Vec::new(),
            assignments: Vec::new(),
            current_project: None,
            segment_start: None,
        }
    }
}

const MIN_GOAL_MINUTES: u32 = 15;
const MAX_GOAL_MINUTES: u32 = 16 * 60;

fn check_goal(minutes: u32) -> Result<(), String> {
    if (MIN_GOAL_MINUTES..=MAX_GOAL_MINUTES).contains(&minutes) {
        Ok(())
    } else {
        Err(format!("goal must be {MIN_GOAL_MINUTES} to {MAX_GOAL_MINUTES} minutes"))
    }
}

fn check_date(date: &str) -> Result<(), String> {
    let b = date.as_bytes();
    let ok = b.len() == 10
        && b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() });
    if ok { Ok(()) } else { Err(format!("invalid date: {date}")) }
}

fn check_project(name: &str, color: &str) -> Result<String, String> {
    let name = name.trim();
    if name.is_empty() || name.chars().count() > 40 {
        return Err("project name must be 1 to 40 characters".into());
    }
    let b = color.as_bytes();
    if b.len() != 7 || b[0] != b'#' || !b[1..].iter().all(u8::is_ascii_hexdigit) {
        return Err(format!("invalid colour: {color}"));
    }
    Ok(name.to_string())
}

impl Data {
    /// Merged, sorted logged intervals (a running session counts up to `now`).
    fn logged(&self, now: i64) -> Vec<(i64, i64)> {
        let mut logged: Vec<(i64, i64)> =
            self.sessions.iter().map(|s| (s.start, s.end.unwrap_or(now))).filter(|(a, b)| b > a).collect();
        logged.sort();
        let mut merged: Vec<(i64, i64)> = Vec::new();
        for (a, b) in logged {
            match merged.last_mut() {
                Some(l) if a <= l.1 => l.1 = l.1.max(b),
                _ => merged.push((a, b)),
            }
        }
        merged
    }

    /// Trim assignments to the logged intervals, dropping what falls outside any session.
    fn cut_back(&mut self, now: i64) {
        let merged = self.logged(now);
        self.assignments = std::mem::take(&mut self.assignments)
            .into_iter()
            .flat_map(|a| {
                merged
                    .iter()
                    .map(|&(s, e)| Assignment { start: a.start.max(s), end: a.end.min(e), project: a.project })
                    .filter(|x| x.end > x.start)
                    .collect::<Vec<_>>()
            })
            .collect();
    }

    /// A finished session `[start, end)` must be non-empty, not in the future and
    /// must not overlap any session other than `skip`.
    fn check_session(&self, start: i64, end: i64, skip: Option<usize>, now: i64) -> Result<(), String> {
        if start >= end {
            return Err("session must end after it starts".into());
        }
        if end > now {
            return Err("session cannot end in the future".into());
        }
        let clash = self
            .sessions
            .iter()
            .enumerate()
            .filter(|(i, _)| Some(*i) != skip)
            .any(|(_, s)| start < s.end.unwrap_or(now.max(s.start + 1)) && s.start < end);
        if clash { Err("session overlaps another session".into()) } else { Ok(()) }
    }

    fn finished(&self, index: usize) -> Result<(), String> {
        match self.sessions.get(index) {
            None => Err("unknown session".into()),
            Some(s) if s.end.is_none() => Err("cannot change a running session".into()),
            Some(_) => Ok(()),
        }
    }

    /// Change the start and end of a finished session; assignments outside it are cut back.
    pub fn edit_session(&mut self, index: usize, start: i64, end: i64, now: i64) -> Result<(), String> {
        self.finished(index)?;
        self.check_session(start, end, Some(index), now)?;
        self.sessions[index] = Session { start, end: Some(end) };
        self.cut_back(now);
        Ok(())
    }

    /// Delete a finished session; assignments outside any session are cut back.
    pub fn delete_session(&mut self, index: usize, now: i64) -> Result<(), String> {
        self.finished(index)?;
        self.sessions.remove(index);
        self.cut_back(now);
        Ok(())
    }

    /// Add a missing finished session.
    pub fn add_session(&mut self, start: i64, end: i64, now: i64) -> Result<(), String> {
        self.check_session(start, end, None, now)?;
        self.sessions.push(Session { start, end: Some(end) });
        self.sessions.sort_by_key(|s| s.start);
        Ok(())
    }

    pub fn add_project(&mut self, name: &str, color: &str) -> Result<(), String> {
        let name = check_project(name, color)?;
        let id = self.projects.iter().map(|p| p.id).max().map_or(1, |m| m + 1);
        self.projects.push(Project { id, name, color: color.to_string() });
        Ok(())
    }

    pub fn update_project(&mut self, id: u32, name: &str, color: &str) -> Result<(), String> {
        let name = check_project(name, color)?;
        let p = self.projects.iter_mut().find(|p| p.id == id).ok_or("unknown project")?;
        p.name = name;
        p.color = color.to_string();
        Ok(())
    }

    /// Give `[start, end)` to a project, keeping only the parts that cover logged
    /// sessions (a running session counts up to `now`).
    pub fn assign(&mut self, project: u32, start: i64, end: i64, now: i64) -> Result<(), String> {
        if !self.projects.iter().any(|p| p.id == project) {
            return Err("unknown project".into());
        }
        if start >= end {
            return Err("range must end after it starts".into());
        }
        let merged = self.logged(now);
        let parts: Vec<Assignment> = merged
            .into_iter()
            .map(|(a, b)| (a.max(start), b.min(end)))
            .filter(|(a, b)| b > a)
            .map(|(start, end)| Assignment { start, end, project })
            .collect();
        if parts.is_empty() {
            return Err("selection does not cover any logged time".into());
        }
        // Cut the new parts out of existing assignments (splitting them if needed).
        for part in &parts {
            self.assignments = std::mem::take(&mut self.assignments)
                .into_iter()
                .flat_map(|e| {
                    if e.end <= part.start || e.start >= part.end {
                        return vec![e];
                    }
                    let left = Assignment { end: part.start, ..e.clone() };
                    let right = Assignment { start: part.end, ..e };
                    [left, right].into_iter().filter(|x| x.end > x.start).collect()
                })
                .collect();
        }
        self.assignments.extend(parts);
        Ok(())
    }

    /// Choose the current project (or none).
    pub fn set_current_project(&mut self, project: Option<u32>, now: i64) -> Result<(), String> {
        if project.is_some_and(|id| !self.projects.iter().any(|p| p.id == id)) {
            return Err("unknown project".into());
        }
        self.flush(now);
        self.current_project = project;
        Ok(())
    }

    /// Give the running stretch since the last flush to the current project, so
    /// time before a switch stays with the old project.
    pub fn flush(&mut self, now: i64) {
        let Some(run) = self.sessions.iter().find(|s| s.end.is_none()).map(|s| s.start) else {
            self.segment_start = None;
            return;
        };
        let from = self.segment_start.unwrap_or(run).max(run);
        if let Some(p) = self.current_project
            && now > from
            && self.assign(p, from, now, now).is_err()
        {
            return;
        }
        self.segment_start = Some(now.max(from));
    }

    /// Remove a project together with its assignments.
    pub fn remove_project(&mut self, id: u32) -> Result<(), String> {
        if !self.projects.iter().any(|p| p.id == id) {
            return Err("unknown project".into());
        }
        self.projects.retain(|p| p.id != id);
        self.assignments.retain(|a| a.project != id);
        if self.current_project == Some(id) {
            self.current_project = None;
        }
        Ok(())
    }

    /// Set (`Some`) or clear (`None`) the goal for one local date.
    pub fn set_goal_override(&mut self, date: &str, minutes: Option<u32>) -> Result<(), String> {
        check_date(date)?;
        match minutes {
            Some(m) => {
                check_goal(m)?;
                self.goal_overrides.insert(date.to_string(), m);
            }
            None => {
                self.goal_overrides.remove(date);
            }
        }
        Ok(())
    }

    pub fn set_default_goal(&mut self, minutes: u32) -> Result<(), String> {
        check_goal(minutes)?;
        self.default_goal_minutes = minutes;
        Ok(())
    }

    /// Seconds left of the goal for the day `[from, to)` (unix ms) as of `now`; negative once exceeded.
    pub fn remaining_seconds(&self, goal_minutes: u32, from: i64, to: i64, now: i64) -> i64 {
        let logged: i64 = self
            .sessions
            .iter()
            .map(|s| (s.end.unwrap_or(now).min(to) - s.start.max(from)).max(0))
            .sum();
        i64::from(goal_minutes) * 60 - logged / 1000
    }

    /// Begin a session at `now` unless one is already running.
    pub fn start(&mut self, now: i64) {
        if !self.sessions.iter().any(|s| s.end.is_none()) {
            self.sessions.push(Session { start: now, end: None });
            self.segment_start = Some(now);
        }
    }

    /// End the running session at `now`, if any. Paused time is never logged.
    pub fn pause(&mut self, now: i64) {
        self.flush(now);
        self.segment_start = None;
        for s in self.sessions.iter_mut().filter(|s| s.end.is_none()) {
            s.end = Some(now.max(s.start));
        }
    }
}

/// Load the data file. A missing file gives defaults; an unreadable or corrupt one is an error
/// so it is never silently overwritten.
pub fn load(path: &Path) -> Result<Data, String> {
    match std::fs::read_to_string(path) {
        Ok(text) => serde_json::from_str(&text).map_err(|e| format!("{}: {e}", path.display())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Data::default()),
        Err(e) => Err(format!("{}: {e}", path.display())),
    }
}

/// Rewrite the data file atomically (temp file in the same folder, then rename).
pub fn save(path: &Path, data: &Data) -> Result<(), String> {
    let text = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, text).map_err(|e| format!("{}: {e}", tmp.display()))?;
    std::fs::rename(&tmp, path).map_err(|e| format!("{}: {e}", path.display()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("ticker-test-{}-{name}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        dir.join("ticker.json")
    }

    #[test]
    fn start_pause_logs_intervals_and_skips_paused_time() {
        let mut d = Data::default();
        d.start(10);
        d.start(11); // already running: ignored
        d.pause(20);
        d.pause(25); // not running: ignored
        d.start(30);
        d.pause(40);
        assert_eq!(
            d.sessions,
            vec![
                Session { start: 10, end: Some(20) },
                Session { start: 30, end: Some(40) }
            ]
        );
    }

    #[test]
    fn remaining_counts_only_the_day_and_running_session() {
        let mut d = Data::default();
        d.sessions.push(Session { start: 0, end: Some(5_000) }); // 5s before the day
        d.sessions.push(Session { start: 8_000, end: Some(12_000) }); // 2s inside, 2s after
        d.sessions.push(Session { start: 20_000, end: None }); // running, 3s so far
        assert_eq!(d.remaining_seconds(1, 10_000, 30_000, 23_000), 60 - 2 - 3);
        assert_eq!(d.remaining_seconds(1, 100_000, 130_000, 15_000), 60);
    }

    #[test]
    fn default_goal_is_validated() {
        let mut d = Data::default();
        assert!(d.set_default_goal(14).is_err());
        assert!(d.set_default_goal(961).is_err());
        assert_eq!(d.default_goal_minutes, 480);
        d.set_default_goal(360).unwrap();
        assert_eq!(d.default_goal_minutes, 360);
    }

    #[test]
    fn goal_override_set_clear_and_validate() {
        let mut d = Data::default();
        d.set_goal_override("2026-06-15", Some(120)).unwrap();
        assert_eq!(d.goal_overrides["2026-06-15"], 120);
        assert!(d.set_goal_override("2026-06-15", Some(961)).is_err());
        assert!(d.set_goal_override("bad", Some(60)).is_err());
        assert_eq!(d.goal_overrides["2026-06-15"], 120);
        d.set_goal_override("2026-06-15", None).unwrap();
        assert!(d.goal_overrides.is_empty());
    }

    #[test]
    fn projects_add_update_remove_and_validate() {
        let mut d = Data::default();
        d.add_project(" Alpha ", "#ff0000").unwrap();
        d.add_project("Beta", "#00FF00").unwrap();
        assert_eq!(d.projects[0].name, "Alpha");
        assert_eq!(d.projects[1].id, 2);
        assert!(d.add_project("", "#ff0000").is_err());
        assert!(d.add_project("x", "red").is_err());
        d.update_project(2, "Gamma", "#0000ff").unwrap();
        assert_eq!(d.projects[1].name, "Gamma");
        assert!(d.update_project(9, "x", "#000000").is_err());
        d.assignments.push(Assignment { start: 0, end: 1, project: 1 });
        d.remove_project(1).unwrap();
        assert!(d.assignments.is_empty());
        assert!(d.remove_project(1).is_err());
        d.add_project("Delta", "#123456").unwrap();
        assert_eq!(d.projects[1].id, 3); // ids are not reused while a higher one exists
    }

    fn session(start: i64, end: i64) -> Session {
        Session { start, end: Some(end) }
    }

    fn a(start: i64, end: i64, project: u32) -> Assignment {
        Assignment { start, end, project }
    }

    fn with_project() -> Data {
        let mut d = Data::default();
        d.add_project("A", "#ff0000").unwrap();
        d
    }

    #[test]
    fn assign_keeps_only_logged_parts() {
        let mut d = with_project();
        d.sessions = vec![session(10, 20), session(30, 40), Session { start: 50, end: None }];
        d.assign(1, 15, 35, 100).unwrap();
        assert_eq!(d.assignments, vec![a(15, 20, 1), a(30, 35, 1)]);
        d.assignments.clear();
        d.assign(1, 0, 60, 55).unwrap(); // running session counts up to now
        assert_eq!(d.assignments, vec![a(10, 20, 1), a(30, 40, 1), a(50, 55, 1)]);
    }

    #[test]
    fn assign_replaces_overlapping_parts() {
        let mut d = with_project();
        d.add_project("B", "#00ff00").unwrap();
        d.sessions = vec![session(0, 100)];
        d.assign(1, 0, 100, 0).unwrap();
        d.assign(2, 30, 60, 0).unwrap(); // splits the old one
        assert_eq!(d.assignments, vec![a(0, 30, 1), a(60, 100, 1), a(30, 60, 2)]);
        d.assign(1, 20, 40, 0).unwrap(); // trims one, replaces part of another
        assert_eq!(d.assignments, vec![a(0, 20, 1), a(60, 100, 1), a(40, 60, 2), a(20, 40, 1)]);
        d.assign(2, 0, 100, 0).unwrap(); // covers everything
        assert_eq!(d.assignments, vec![a(0, 100, 2)]);
    }

    #[test]
    fn current_project_is_validated_and_cleared_on_removal() {
        let mut d = with_project();
        assert!(d.set_current_project(Some(2), 0).is_err());
        d.set_current_project(Some(1), 0).unwrap();
        assert_eq!(d.current_project, Some(1));
        d.remove_project(1).unwrap();
        assert_eq!(d.current_project, None);
        d.set_current_project(None, 0).unwrap();
    }

    #[test]
    fn running_time_goes_to_the_current_project() {
        let mut d = with_project();
        d.set_current_project(Some(1), 0).unwrap();
        d.start(100);
        d.pause(150);
        assert_eq!(d.assignments, vec![a(100, 150, 1)]);
        d.set_current_project(None, 0).unwrap();
        d.start(200);
        d.pause(250); // no project: stays unassigned
        assert_eq!(d.assignments, vec![a(100, 150, 1)]);
    }

    #[test]
    fn switching_while_running_splits_the_assignment() {
        let mut d = with_project();
        d.add_project("B", "#00ff00").unwrap();
        d.set_current_project(Some(1), 0).unwrap();
        d.start(100);
        d.set_current_project(Some(2), 130).unwrap();
        d.set_current_project(None, 160).unwrap();
        d.set_current_project(Some(1), 170).unwrap(); // 160..170 stays unassigned
        d.pause(200);
        assert_eq!(d.assignments, vec![a(100, 130, 1), a(130, 160, 2), a(170, 200, 1)]);
        assert_eq!(d.sessions, vec![Session { start: 100, end: Some(200) }]);
    }

    #[test]
    fn flush_keeps_the_session_running_and_manual_edits_before_it() {
        let mut d = with_project();
        d.set_current_project(Some(1), 0).unwrap();
        d.start(100);
        d.flush(120);
        d.flush(120); // idempotent
        assert_eq!(d.assignments, vec![a(100, 120, 1)]);
        assert_eq!(d.sessions[0].end, None);
    }

    #[test]
    fn assign_rejects_bad_input() {
        let mut d = with_project();
        d.sessions = vec![session(10, 20)];
        assert!(d.assign(2, 10, 20, 0).is_err()); // unknown project
        assert!(d.assign(1, 20, 20, 0).is_err()); // empty range
        assert!(d.assign(1, 25, 30, 0).is_err()); // no logged time
        assert!(d.assignments.is_empty());
    }

    #[test]
    fn edit_shortening_cuts_back_assignments() {
        let mut d = with_project();
        d.sessions = vec![session(0, 100), session(200, 300)];
        d.assignments = vec![a(50, 250, 1)];
        d.edit_session(0, 0, 70, 1000).unwrap();
        assert_eq!(d.assignments, vec![a(50, 70, 1), a(200, 250, 1)]);
        // Extending keeps assignments as they are.
        d.edit_session(0, 0, 90, 1000).unwrap();
        assert_eq!(d.assignments, vec![a(50, 70, 1), a(200, 250, 1)]);
    }

    #[test]
    fn delete_cuts_back_and_drops_assignments() {
        let mut d = with_project();
        d.sessions = vec![session(0, 100), session(200, 300)];
        d.assignments = vec![a(50, 250, 1), a(220, 280, 1)];
        d.delete_session(1, 1000).unwrap();
        assert_eq!(d.sessions, vec![session(0, 100)]);
        assert_eq!(d.assignments, vec![a(50, 100, 1)]);
        d.delete_session(0, 1000).unwrap();
        assert!(d.assignments.is_empty());
    }

    #[test]
    fn cut_back_keeps_assignments_inside_running_session() {
        let mut d = with_project();
        d.sessions = vec![session(0, 100), Session { start: 200, end: None }];
        d.assignments = vec![a(10, 20, 1), a(210, 240, 1)];
        d.delete_session(0, 300).unwrap();
        assert_eq!(d.assignments, vec![a(210, 240, 1)]);
    }

    #[test]
    fn session_edits_are_validated() {
        let mut d = with_project();
        d.sessions = vec![session(0, 100), session(200, 300), Session { start: 400, end: None }];
        assert!(d.edit_session(0, 50, 50, 1000).is_err()); // empty
        assert!(d.edit_session(0, 0, 250, 1000).is_err()); // overlaps next
        assert!(d.edit_session(0, 0, 2000, 1000).is_err()); // future
        assert!(d.edit_session(2, 400, 500, 1000).is_err()); // running
        assert!(d.edit_session(9, 0, 10, 1000).is_err()); // unknown
        assert!(d.delete_session(2, 1000).is_err());
        assert!(d.delete_session(9, 1000).is_err());
        assert!(d.add_session(90, 150, 1000).is_err()); // overlaps
        assert!(d.add_session(350, 500, 1000).is_err()); // overlaps running
        assert_eq!(d.sessions.len(), 3);
        d.add_session(110, 190, 1000).unwrap();
        assert_eq!(d.sessions[1], session(110, 190));
        assert_eq!(d.sessions.len(), 4);
    }

    #[test]
    fn pause_never_ends_before_start() {
        let mut d = Data::default();
        d.start(10);
        d.pause(5);
        assert_eq!(d.sessions[0].end, Some(10));
    }

    #[test]
    fn missing_file_gives_defaults() {
        let p = tmp("missing");
        assert_eq!(load(&p).unwrap(), Data::default());
    }

    #[test]
    fn save_then_load_roundtrips() {
        let p = tmp("roundtrip");
        let mut d = Data::default();
        d.sessions.push(Session { start: 1, end: Some(2) });
        d.sessions.push(Session { start: 3, end: None });
        d.goal_overrides.insert("2026-01-02".into(), 60);
        save(&p, &d).unwrap();
        assert_eq!(load(&p).unwrap(), d);
    }

    #[test]
    fn partial_file_fills_defaults() {
        let p = tmp("partial");
        std::fs::write(&p, r#"{"sessions":[{"start":5,"end":6}]}"#).unwrap();
        let d = load(&p).unwrap();
        assert_eq!(d.default_goal_minutes, 480);
        assert_eq!(d.sessions.len(), 1);
    }

    #[test]
    fn corrupt_file_is_an_error_and_untouched() {
        let p = tmp("corrupt");
        std::fs::write(&p, "not json").unwrap();
        assert!(load(&p).is_err());
        assert_eq!(std::fs::read_to_string(&p).unwrap(), "not json");
    }
}
