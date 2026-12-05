use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Read, Write},
    os::windows::process::CommandExt,
    path::Path,
    process::{Child, ChildStdin, Command, Stdio},
    sync::mpsc::{self, Receiver},
    thread,
    time::Duration,
};

const MAX_FRAME: u64 = 128 * 1024;
const MAX_ID: u64 = (1 << 53) - 1;
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
pub(crate) enum Request {
    Snapshot {},
    Processes {},
    AdvancedSensorsEnable {},
    AdvancedSensorsDisable {},
    AdvancedSensorsStatus {},
    Start {},
    Stop {},
    Sessions {},
    ExportJson { session: u64 },
    ExportCsv { session: u64 },
    ExportPdf { session: u64 },
    History {
        session: u64,
        before: Option<u64>,
        limit: u16,
    },
    Configure {
        interval_ms: u16,
        retention_hours: u16,
    },
}

impl Request {
    pub(crate) fn operation(self) -> Result<(&'static str, Value), &'static str> {
        Ok(match self {
            Self::Snapshot {} => ("snapshot", json!({})),
            Self::Processes {} => ("processes", json!({})),
            Self::AdvancedSensorsEnable {} => ("advanced_sensors_enable", json!({})),
            Self::AdvancedSensorsDisable {} => ("advanced_sensors_disable", json!({})),
            Self::AdvancedSensorsStatus {} => ("advanced_sensors_status", json!({})),
            Self::Start {} => ("start", json!({})),
            Self::Stop {} => ("stop", json!({})),
            Self::Sessions {} => ("sessions", json!({})),
            Self::ExportJson { session } if (1..=MAX_ID).contains(&session) => ("export_json", json!({"session": session})),
            Self::ExportCsv { session } if (1..=MAX_ID).contains(&session) => ("export_csv", json!({"session": session})),
            Self::ExportPdf { session } if (1..=MAX_ID).contains(&session) => ("export_pdf", json!({"session": session})),
            Self::History {
                session,
                before,
                limit,
            } if (1..=MAX_ID).contains(&session)
                && before.is_none_or(|cursor| (1..=MAX_ID).contains(&cursor))
                && (1..=120).contains(&limit) =>
            {
                (
                    "history",
                    json!({ "session": session, "before": before, "limit": limit }),
                )
            }
            Self::Configure {
                interval_ms,
                retention_hours,
            } if (1000..=10_000).contains(&interval_ms) && (1..=168).contains(&retention_hours) => {
                (
                    "configure",
                    json!({ "interval_ms": interval_ms, "retention_hours": retention_hours }),
                )
            }
            _ => return Err("invalid_argument"),
        })
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Response {
    v: u8,
    id: u64,
    result: Option<Value>,
    error: Option<String>,
}

pub(crate) struct Engine {
    child: Child,
    input: ChildStdin,
    replies: Receiver<Vec<u8>>,
    sequence: u64,
}

impl Engine {
    pub(crate) fn launch(base: &Path, data: &Path) -> std::io::Result<Self> {
        let engine = base.join("engine");
        let mut child = Command::new(engine.join("python").join("python.exe"))
            .args(["-I", "-B", "-u"])
            .arg(engine.join("collector").join("worker.py"))
            .arg("--data")
            .arg(data)
            .arg("--bridge")
            .arg(engine.join("hardware").join("HardwareBridge.exe"))
            .current_dir(&engine)
            .env_remove("GROQ_API_KEY")
            .env_remove("SUPABASE_URL")
            .env_remove("SUPABASE_PUBLISHABLE_KEY")
            .creation_flags(CREATE_NO_WINDOW)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()?;
        let input = child.stdin.take().expect("piped stdin");
        let mut output = BufReader::new(child.stdout.take().expect("piped stdout"));
        let (sender, replies) = mpsc::sync_channel(1);
        thread::spawn(move || loop {
            let mut frame = Vec::new();
            let mut reader = output.by_ref().take(MAX_FRAME + 1);
            match reader.read_until(b'\n', &mut frame) {
                Ok(0) | Err(_) => break,
                Ok(n) if n as u64 > MAX_FRAME || frame.last() != Some(&b'\n') => break,
                Ok(_) if sender.send(frame).is_err() => break,
                Ok(_) => (),
            }
        });
        Ok(Self {
            child,
            input,
            replies,
            sequence: 0,
        })
    }

    pub(crate) fn call(&mut self, operation: &str, args: Value) -> Result<Value, &'static str> {
        self.sequence += 1;
        let frame = json!({"v":1,"id":self.sequence,"op":operation,"args":args});
        if writeln!(self.input, "{frame}").is_err() {
            return Err("collector_unavailable");
        }
        let response = self
            .replies
            .recv_timeout(Duration::from_secs(5))
            .map_err(|_| "collector_unavailable")?;
        let response: Response =
            serde_json::from_slice(&response).map_err(|_| "invalid_response")?;
        if response.v != 1 || response.id != self.sequence {
            return Err("invalid_response");
        }
        match (response.result, response.error.as_deref()) {
            (Some(result), None) if valid_result(operation, &result) => Ok(result),
            (None, Some("storage_error")) => Err("storage_error"),
            (None, Some("recording_active")) => Err("recording_active"),
            (None, Some("export_failed")) => Err("export_failed"),
            (None, Some("export_unverified")) => Err("export_unverified"),
            _ => Err("invalid_response"),
        }
    }

    pub(crate) fn shutdown(&mut self) {
        if self.call("shutdown", json!({})).is_ok() {
            let deadline = std::time::Instant::now() + Duration::from_secs(5);
            while std::time::Instant::now() < deadline {
                if let Ok(Some(_)) = self.child.try_wait() {
                    return;
                }
                thread::sleep(Duration::from_millis(50));
            }
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

impl Drop for Engine {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

fn integer(v: &Value, low: u64, high: u64) -> bool {
    v.as_u64().is_some_and(|n| (low..=high).contains(&n))
}

fn nullable_integer(v: &Value) -> bool {
    v.is_null() || integer(v, 1, MAX_ID)
}

fn timestamp(v: &Value) -> bool {
    v.as_str().is_some_and(|s| {
        s.len() == 24
            && s.ends_with('Z')
            && s.bytes()
                .all(|c| c.is_ascii_digit() || b"-:.TZ".contains(&c))
    })
}

fn pct(v: &Value) -> bool {
    v.is_null() || v.as_f64().is_some_and(|n| (0.0..=100.0).contains(&n))
}

fn has(v: &Value, keys: &[&str]) -> bool {
    v.as_object()
        .is_some_and(|object| keys.iter().all(|k| object.contains_key(*k)))
}

fn reading(v: &Value) -> bool {
    has(v, &["timestamp", "cpu", "ram", "gpu", "storage"])
        && timestamp(&v["timestamp"])
        && ["cpu", "ram", "gpu", "storage"]
            .iter()
            .all(|key| pct(&v[key]))
}

fn status(v: &Value) -> bool {
    has(v, &["active_session", "interval_ms", "retention_hours"])
        && nullable_integer(&v["active_session"])
        && integer(&v["interval_ms"], 1000, 10_000)
        && integer(&v["retention_hours"], 1, 168)
}

fn list(v: &Value, max: usize, check: impl Fn(&Value) -> bool) -> bool {
    v.as_array()
        .is_some_and(|rows| rows.len() <= max && rows.iter().all(check))
}

fn device(v: &Value) -> bool {
    v.as_object().is_some_and(|fields| {
        fields.len() <= 16
            && fields.values().all(|value| match value {
                Value::Null | Value::Bool(_) => true,
                Value::Number(n) => n.as_f64().is_some_and(|n| n.is_finite() && n >= 0.0),
                Value::String(s) => s.chars().count() <= 128 && s.chars().all(|c| !c.is_control()),
                _ => false,
            })
    })
}

fn details(v: &Value) -> bool {
    reading(v)
        && list(&v["gpus"], 32, device)
        && list(&v["network"], 32, device)
        && device(&v["system"])
        && device(&v["health"])
        && list(&v["cpu_detail"]["per_core_pct"], 512, pct)
        && list(&v["cpu_detail"]["per_core_mhz"], 512, |f| {
            f.is_null() || f.as_f64().is_some_and(|n| n >= 0.0 && n < 100_000.0)
        })
        && list(&v["memory"]["modules"], 32, device)
        && list(&v["storage_detail"]["volumes"], 32, device)
        && list(&v["storage_detail"]["devices"], 32, device)
        && list(&v["storage_detail"]["sensors"], 32, device)
}

fn valid_result(operation: &str, data: &Value) -> bool {
    match operation {
        "snapshot" => {
            has(data, &["latest", "recent", "recording", "error"])
                && (data["latest"].is_null() || details(&data["latest"]))
                && list(&data["recent"], 90, reading)
                && status(&data["recording"])
                && (data["error"].is_null() || data["error"] == "storage_error")
        }
        "advanced_sensors_enable" | "advanced_sensors_disable" | "advanced_sensors_status" => {
            has(data, &["state"]) && matches!(data["state"].as_str(), Some("off" | "starting" | "active" | "unavailable" | "not_installed" | "unprotected" | "denied" | "failed"))
        }
        "processes" => {
            has(data, &["timestamp", "total", "rows"])
                && (data["timestamp"].is_null() || timestamp(&data["timestamp"]))
                && integer(&data["total"], 0, MAX_ID)
                && list(&data["rows"], 512, |r| {
                    has(r, &["pid", "name", "cpu", "ram_bytes"])
                        && integer(&r["pid"], 1, u32::MAX as u64)
                        && r["name"].as_str().is_some_and(|n| !n.is_empty() && n.chars().count() <= 72 && n.chars().all(|c| !c.is_control()))
                        && pct(&r["cpu"])
                        && (r["ram_bytes"].is_null() || integer(&r["ram_bytes"], 0, MAX_ID))
                })
        }
        "history" => {
            has(data, &["before", "samples", "integrity"])
                && matches!(data["integrity"].as_str(), Some(
                    "authenticated_rows" | "legacy_unverified" | "mismatch" | "key_unavailable" | "empty"))
                && (!matches!(data["integrity"].as_str(), Some("mismatch" | "key_unavailable" | "empty"))
                    || (data["samples"].as_array().is_some_and(|rows| rows.is_empty())
                        && data["before"].is_null()))
                && nullable_integer(&data["before"])
                && list(&data["samples"], 120, |r| {
                    reading(r)
                        && integer(&r["sequence"], 1, MAX_ID)
                        && nullable_integer(&r["gap_ms"])
                })
        }
        "export_json" | "export_csv" | "export_pdf" => {
            has(data, &["filename", "samples", "integrity"])
                && integer(&data["samples"], 1, 16_000)
                && matches!(data["integrity"].as_str(), Some("authenticated_rows" | "legacy_unverified"))
                && data["filename"].as_str().is_some_and(|name| {
                    name.len() <= 80 && name.starts_with("BBA-recording-")
                        && name.ends_with(match operation { "export_json" => ".json", "export_csv" => ".csv", _ => ".pdf" })
                        && name.bytes().all(|b| b.is_ascii_alphanumeric() || b"-.".contains(&b))
                })
        }
        "sessions" => list(data, 40, |r| {
            has(
                r,
                &["id", "started_at", "ended_at", "end_reason", "samples"],
            ) && integer(&r["id"], 1, MAX_ID)
                && timestamp(&r["started_at"])
                && (r["ended_at"].is_null() || timestamp(&r["ended_at"]))
                && (r["end_reason"].is_null()
                    || matches!(
                        r["end_reason"].as_str(),
                        Some("user" | "shutdown" | "interrupted" | "storage-error")
                    ))
                && integer(&r["samples"], 0, 16_000)
        }),
        "start" | "stop" | "configure" | "shutdown" => status(data),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_unapproved_operations_and_paths() {
        assert!(serde_json::from_value::<Request>(json!({"op":"exec"})).is_err());
        assert!(serde_json::from_value::<Request>(json!({"op":"start","path":"C:/temp"})).is_err());
        let invalid: Request =
            serde_json::from_value(json!({"op":"history","session":5,"before":null,"limit":121}))
                .unwrap();
        assert_eq!(invalid.operation(), Err("invalid_argument"));
    }

    #[test]
    fn validates_percentages_without_turning_missing_into_zero() {
        let sample = json!({"timestamp":"2026-12-05T08:20:00.001Z","cpu":0,"ram":100,"gpu":null,"storage":null});
        assert!(reading(&sample));
        let mut invalid = sample;
        invalid["cpu"] = json!(101);
        assert!(!reading(&invalid));
    }
}
