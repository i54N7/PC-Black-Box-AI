# Evidence integrity — stage 1 prototype

The lab demonstrated that changing a sample payload does not necessarily fail
SQLite integrity_check. This stage introduces independently testable HMAC-SHA256
chain and Windows user-scope DPAPI key storage primitives. It does NOT change
the live database, existing sessions, IPC, release package or replay UI.

Run: python -B desktop/collector/test_evidence.py

Design constraints for integration:
- Sign samples at capture time, in the same durable transaction as recording.
  Never retroactively certify legacy samples. Existing sessions are unverified.
- Bind archive/session identity, sequence, timestamp, gap, exact stored payload,
  and previous authentication tag. Verify before exposing trusted evidence.
- Retention deletes old rows legitimately. Preserve authenticated boundary
  checkpoints and distinguish retained ranges from unauthorized truncation.
- Seal closed sessions and persist authenticated progress for interrupted sessions.
  No silent re-keying, no automatic certification of an unverifiable archive.
- A same-user process may invoke DPAPI or manipulate the running recorder.
  DPAPI is key protection at rest, not a separate privilege boundary or database
  encryption. Local seals alone cannot prove absence of archive/key replacement,
  rollback or wholesale deletion; an independently retained trusted checkpoint
  is needed for stronger claims. Integrity does not prove hardware readings true.
- Test missing/corrupt key, legacy migration, retention, interrupted recording,
  interrupted transaction, tampered metadata, forged rows, replay and storage
  limits before enabling recording integration. No paid services required.
