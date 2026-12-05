# Desktop authentication — milestone A (isolated prototype)

Baseline: `49db703f01533c62519b6d31ff0fc2302376bd3c`.

This directory is intentionally not wired into Tauri, the collector, or the public website. It implements a native-side, in-memory prototype of password sign-in, server-confirmed user identity, serialized token refresh and local sign-out against the same Supabase Auth endpoints used by `BBA_V25_Deploy/account_api.py`. A trusted build configuration must supply the approved project HTTPS origin and publishable key. No live project configuration, secret keys, credentials or cloud writes are included. Enterprise is always denied. The transport does not follow redirects or use environment proxies. An unsuccessful refresh invalidates the local session; a remote logout failure leaves local state cleared but does not prove remote revocation.

Run `python -m unittest discover -s desktop/auth -v` from the repository root. The 10 tests use a mock transport, not a live Supabase account or Windows. No new packages are required.

**Not ready to ship:** `status()` is a last-verified in-memory snapshot, not an authorization decision. Before exposing any IPC or cloud operation, implement expiry tracking, bounded refresh, server revalidation, single-instance/session lifecycle, Windows-protected storage, account-scoped local recordings and clear logout semantics. Add external-browser Google PKCE with verified callback and state; use only a deliberately configured staging project for integration tests. Signup/recovery and the approved login UI are separate milestones. Do not permit Enterprise without verified organization membership and tested tenant isolation. No production changes, deployments or paid resources.
