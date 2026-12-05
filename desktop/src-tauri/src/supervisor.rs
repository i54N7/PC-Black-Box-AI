//! Recover a failed private collector stream without replaying mutations.
use crate::engine::Engine;
use serde_json::{json, Value};
use std::{path::PathBuf, time::{Duration, Instant, SystemTime, UNIX_EPOCH}};

const RETRY_DELAY: Duration = Duration::from_secs(5);
const PROBE_INTERVAL: Duration = Duration::from_secs(5);

fn transport_fault(error: &str) -> bool {
    matches!(error, "collector_unavailable" | "invalid_response")
}

pub(crate) struct Supervisor {
    base: PathBuf,
    data: PathBuf,
    engine: Option<Engine>,
    retry_at: Instant,
    last_probe: Instant,
    closing: bool,
}

impl Supervisor {
    pub(crate) fn new(base: PathBuf, data: PathBuf) -> Self {
        let now = Instant::now();
        Self { base, data, engine: None, retry_at: now, last_probe: now, closing: false }
    }

    // One bounded diagnostic record; never write raw IPC, sensor values or credentials.
    fn fault(&self, code: &'static str) {
        let epoch = SystemTime::now().duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs()).unwrap_or_default();
        let _ = std::fs::create_dir_all(&self.data);
        let _ = std::fs::write(self.data.join("collector-last-fault.txt"),
            format!("unix_time={epoch}\ncode={code}\n"));
    }

    pub(crate) fn call(&mut self, operation: &str, args: Value) -> Result<Value, &'static str> {
        if self.closing { return Err("collector_unavailable"); }
        if operation == "snapshot" { self.last_probe = Instant::now(); }
        if self.engine.is_none() {
            // Recovery is driven only by reads. A failed start/stop has an uncertain
            // outcome; never replay it automatically against a replacement worker.
            if operation != "snapshot" || Instant::now() < self.retry_at {
                return Err("collector_unavailable");
            }
            match Engine::launch(&self.base, &self.data) {
                Ok(engine) => self.engine = Some(engine),
                Err(_) => {
                    self.retry_at = Instant::now() + RETRY_DELAY;
                    self.fault("launch_failed");
                    return Err("collector_unavailable");
                }
            }
        }
        let result = self.engine.as_mut().expect("engine initialized").call(operation, args);
        if let Err(code) = &result {
            if transport_fault(code) {
                // A timed-out response may still arrive. Discard the whole stream,
                // not just the response, so a late reply cannot poison later requests.
                drop(self.engine.take());
                self.retry_at = Instant::now() + RETRY_DELAY;
                self.fault(code);
            }
        }
        result
    }

    pub(crate) fn probe_if_due(&mut self) {
        if !self.closing && self.last_probe.elapsed() >= PROBE_INTERVAL {
            let _ = self.call("snapshot", json!({}));
        }
    }

    pub(crate) fn shutdown(&mut self) {
        self.closing = true;
        if let Some(mut engine) = self.engine.take() {
            engine.shutdown();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_transport_failures_reset_the_stream() {
        assert!(transport_fault("collector_unavailable"));
        assert!(transport_fault("invalid_response"));
        assert!(!transport_fault("storage_error"));
        assert!(!transport_fault("recording_active"));
        assert!(!transport_fault("collector_busy"));
    }
    #[test]
    fn mutation_never_launches_missing_worker() {
        let mut supervisor = Supervisor::new(PathBuf::new(), PathBuf::new());
        assert_eq!(supervisor.call("start", json!({})), Err("collector_unavailable"));
        assert!(supervisor.engine.is_none());
    }
    #[test]
    fn closed_supervisor_never_relaunches() {
        let mut supervisor = Supervisor::new(PathBuf::new(), PathBuf::new());
        supervisor.shutdown();
        assert_eq!(supervisor.call("snapshot", json!({})), Err("collector_unavailable"));
    }
}
