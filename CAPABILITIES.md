# Codex and T3 Code on Windows 7

[English](CAPABILITIES.md) · [简体中文](CAPABILITIES.zh-CN.md) · [Project README](README.md)

Scope: Windows 7 SP1 x64, T3 Code 0.1.10 and Codex CLI 0.171.0. Results identify the tested candidate. Each downloadable build has its own validation status.

## Codex and its sandbox

| Capability | Status | What was checked |
| --- | --- | --- |
| 1. Install the classic elevated sandbox | Verified in the historical r04/r05 acceptance | Current-user setup completed successfully. |
| 2. Run commands as a restricted account and write inside the workspace | Verified in r04/r05 | The dedicated account could write an allowed file and return the expected exit code. |
| 3. Block writes outside the workspace | Verified in r04/r05 | The same operation was denied in an adjacent test directory. |
| 4. Run an interactive elevated terminal | Verified in r04/r05 | WinPTY carried Chinese input and output to the restricted child process. |
| 5. Enforce sandbox network policy | Verified in r04/r05 | Focused tests covered blocked, proxy-only and local-binding policies. |
| 6. Cancel a running command | Verified in r04/r05 | No descendant process remained after cancellation. |
| 7. Clean up after a timeout | Verified in r04/r05 | No descendant process remained after the timeout. |
| 8. Uninstall and reinstall the sandbox | Verified in r04/r05 | The uninstall and reinstall checks covered the account and network policy lifecycle. |
| CLI/TUI, background daemon and app-server | Implemented and verified on earlier Win7 candidates | Covered Chinese input, session resume, approval, streaming interruption, service start/stop and selected non-interactive workflows. |
| Default Code Mode, file operations, MCP, skills and plugins | Implemented with focused Win7 coverage | The historical suite covered selected execution paths, rather than every upstream combination. |
| Official Codex desktop app (`codex app`) | Not included | This port ships the T3 Code desktop app. |
| Cloud tasks, remote control and shared-filesystem SQLite migration | Outside the first-release test scope | These upstream workflows have no Win7 acceptance results for this port. |
| Registered-package sandbox path (MSIX/WinRT) | Unsupported on Win7 | This port uses the classic elevated sandbox. |

The eight sandbox results come from the final historical acceptance ledger. r05 reused results for byte-identical runtime components. A build with changed sandbox runtime files requires separate Win7 verification.

## T3 Code

| Capability | Status | What was checked |
| --- | --- | --- |
| Composer + menu | Verified in rc.7 | Win7 tests covered keyboard navigation, per-project plan mode and goals, office sample files, a browser action with a controlled service, sketches, history and selection quoting, and opening Git review for the selected worktree. |
| Desktop installation, upgrade and first launch | Verified on earlier Win7 candidates | rc.3 clean installation, installed payload and upgrade preservation were checked. |
| Simplified Chinese, bilingual search, IME and attachments | Implemented and verified on an earlier candidate | Chinese settings and shortcuts, input-method confirmation and the native attachment picker had focused UI tests. Some UI text remains English. |
| Codex CLI/T3 session continuity and approvals | Implemented and verified on earlier candidates | Covered the same native thread, reconnection, duplicate protection, pending approvals and expired approvals. |
| Git worktrees and Codex review | Implemented and verified on rc.3 | Tested uncommitted changes, base-branch comparison, jump to a finding and a user-confirmed single-finding fix in the selected worktree. |
| Text conversation handoff as JSON | Implemented and verified in r05 | Export, import, restart and continuation preserved the title and ordered messages. |
| Third-party provider routing | Implemented with focused coverage | Responses passthrough, Chat Completions conversion and controlled streaming were exercised. rc.5 added non-loopback HTTP addresses. |
| Official ChatGPT and API-key connection | Implemented, partly verified | Controlled callback and credential paths passed. Real ChatGPT sign-in and billed API calls were outside the acceptance run. |
| MCP forms and URL authorization | Implemented, partly verified | Controlled protocol and GUI cases passed in earlier builds. Real external OAuth remains unverified. |
| T3 telemetry and conversation cleanup | Verified in rc.4 and rc.6 within separate test scopes | rc.4 passed the controlled built-in telemetry check. The final rc.6 verified removal of deleted conversation content from the active T3 SQLite database and journals. Codex CLI history is managed separately. |
| Native Computer Use | Implemented with focused coverage | Prior testing covered a local helper and user approval. |
| Expanded Codex model sources and Agent settings | Implemented in rc.6 | The preceding Win7 candidate verified source selection, model settings, subagent limits and the approval review model with controlled providers. The final installer retest focused on local privacy and installation. |
| T3 Code desktop auto-update | Disabled | New Win7 builds are distributed through GitHub Releases. |
| DeepSeek Harness integration | Separate installation | The desktop can connect to a separately installed DeepSeek Harness. It is excluded from the bundled payload. |
| Safari import and registration as the default browser | Unavailable on Win7 | The pinned upstream T3 Code version supplies these workflows for macOS. |
| Full SSH deployment, remote PR workflows, voice capture and 1Password | Outside the first-release test scope | Selected SSH setup and reconnect paths had earlier tests. The full workflows remain outside the published acceptance scope. |

See [build inputs and verification](BUILD.md) and the release notes for the scope of each downloadable package.
