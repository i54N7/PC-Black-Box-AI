# Privileged sensor service — design and release gate

Status: proposal only. No service is registered, installed, or enabled by this document. RC3 remains a standard-user portable build with optional readings unavailable when the driver cannot be opened.

## Trust boundary
- Desktop WebView, Rust supervisor, Python recorder, user archive and DPAPI key remain in the interactive user's security context.
- A separate, minimal Windows sensor service may read approved LibreHardwareMonitor sensors via the official signed PawnIO driver. Confirm the minimum service identity and rights on supported Windows builds before choosing the account; do not grant interactive users raw driver access.
- Explicit administrator approval during installation; no UAC bypass, broad PawnIO device ACL, antivirus exception, unsigned driver, or task launching a user-writable binary as SYSTEM.
- Service binaries, runtime, dependencies, installation and configuration paths must be administrator-controlled, with non-admin write access denied including parent paths. Use an absolute quoted service image path and trusted dependency resolution. Verify distribution rights, provenance and signatures of bundled components.
- Prefer a one-way bounded read-only snapshot in a protected location with explicit read access for intended local clients; alternatively a local-only authenticated read-only pipe with carefully restricted ACL and remote clients rejected. No arbitrary paths, hardware commands, module selection, file access, network listener, user-provided settings, or shell requests. Do not accept configuration from the user archive or environment.
- Use a versioned allowlisted numeric sensor schema with explicit nulls, bounded lengths and freshness. Invalid, stale or missing snapshots must fail closed to unavailable; do not merge untrusted snapshots into the evidence record as verified hardware readings. HMAC recording integrity does not establish authenticity of physical sensor measurements.
- Keep the current normal-user collection fallback. Do not silently elevate the desktop, Python or WebView. If sensors are unavailable, say so, and preserve normal recording behavior.
- Service install/update/removal requires a protected installer and recovery plan. Do not remove a shared PawnIO installation merely because BBA is uninstalled.

## Required acceptance tests before enabling
1. Installation from verified artifacts with explicit consent; standard-user GUI and recorder, working CPU temperature on real Intel and AMD devices where supported.
2. Non-admin cannot change the service binary, dependency, config, snapshot, or service settings; verify ACLs and service identity from a separate standard account. Validate against path/reparse-point substitution and unsafe DLL loading.
3. No remote listening or write/control interface; bounded and stale sensor input produces unavailable; no privileged parsing of user-controlled paths or payloads.
4. Missing driver, service crash, stopped service, sleep/wake, upgrade and uninstall do not corrupt recording or weaken Windows protection. No falsely reported zero temperatures.
5. Measure total service + application CPU/memory and sample gaps. Validate single-instance behavior in actual packaged desktop, including launch after crash and tray exit.
6. Independent Windows security review and test evidence before enabling or shipping the privileged feature.

## Interim release
Run RC3 with standard privileges; validate single-instance, bilingual cards, normal recording and performance. CPU temperature may remain unavailable without privilege; the elevated RC2 observation was diagnostic only. Do not describe a privileged service, installer, or normal-user CPU temperature as completed until implemented and tested.
