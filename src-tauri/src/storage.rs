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
#[serde(rename_all = "camelCase", default)]
pub struct Data {
    pub default_goal_minutes: u32,
    /// Goal overrides keyed by local date `YYYY-MM-DD`.
    pub goal_overrides: BTreeMap<String, u32>,
    pub sessions: Vec<Session>,
}

impl Default for Data {
    fn default() -> Self {
        Data {
            default_goal_minutes: 8 * 60,
            goal_overrides: BTreeMap::new(),
            sessions: Vec::new(),
        }
    }
}

const MAX_GOAL_MINUTES: u32 = 24 * 60;

fn check_goal(minutes: u32) -> Result<(), String> {
    if (1..=MAX_GOAL_MINUTES).contains(&minutes) {
        Ok(())
    } else {
        Err(format!("goal must be 1 to {MAX_GOAL_MINUTES} minutes"))
    }
}

fn check_date(date: &str) -> Result<(), String> {
    let b = date.as_bytes();
    let ok = b.len() == 10
        && b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() });
    if ok { Ok(()) } else { Err(format!("invalid date: {date}")) }
}

impl Data {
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
        }
    }

    /// End the running session at `now`, if any. Paused time is never logged.
    pub fn pause(&mut self, now: i64) {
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
        assert!(d.set_default_goal(0).is_err());
        assert!(d.set_default_goal(1441).is_err());
        assert_eq!(d.default_goal_minutes, 480);
        d.set_default_goal(360).unwrap();
        assert_eq!(d.default_goal_minutes, 360);
    }

    #[test]
    fn goal_override_set_clear_and_validate() {
        let mut d = Data::default();
        d.set_goal_override("2026-06-15", Some(120)).unwrap();
        assert_eq!(d.goal_overrides["2026-06-15"], 120);
        assert!(d.set_goal_override("2026-06-15", Some(0)).is_err());
        assert!(d.set_goal_override("bad", Some(60)).is_err());
        assert_eq!(d.goal_overrides["2026-06-15"], 120);
        d.set_goal_override("2026-06-15", None).unwrap();
        assert!(d.goal_overrides.is_empty());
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
