# BBA security hardening — isolated development only

Base: `3b8ee1784c52b4b0e2ea972544bd83958d06bbf9`.

The website account/chat/agent/incident POST handlers and Windows collector now share identical strict JSON decoding rules (separate copies for independent packaging). Reject duplicate keys, non-object roots, invalid UTF-8, isolated surrogates, non-finite numbers, excessive nesting and length violations. Keep existing per-route byte caps and collector operation allowlist. Update desktop packaging and existing parser tests for byte input. No UI or cloud configuration changes.

Run from the repository root: `python -B -m unittest discover -s security-lab -v`. 17 isolated regression tests passed under Python 3.13 on Linux; source blobs verified against tested files. Full WSGI, existing collector tests, Windows package and VM integration have not yet been run for this commit. This is input validation, not proof of complete security. Check legitimate large requests and compatibility before release.

Lab next: use two disposable VMs on VirtualBox Internal Network `BBA-LAB`, no production credentials, synthetic accounts/data, no internet routes, no shared folders/clipboard. Run full web tests, Windows collector and DPAPI tests, then local-only HTTP API verification, account separation, session expiration, invalid IPC and recording resilience. Do not probe production. Outstanding: staging auth integration, tenant isolation/RLS, account-scoped local storage, shared rate limiting/AI cost controls, signing and supply-chain audit.
