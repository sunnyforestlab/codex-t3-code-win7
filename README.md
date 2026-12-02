# Codex + T3 Code Desktop: An All-in-One Port for Windows 7 SP1 x64

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

[Download v0.1.0-rc.7 for Windows 7 SP1 x64](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.7)

This community port brings the **T3 Code 0.1.10 desktop app and Codex CLI 0.171.0 backend** to **Windows 7 SP1 x64**. In T3's Model configuration panel, you can add a model provider, select a model, and ask Codex to run commands and edit project files in the sandbox. The desktop app's local proxy supports two streaming interfaces. It can forward Responses requests directly or translate them to Chat Completions and convert the replies and tool calls back to the format Codex uses.

**To our knowledge, this is the earliest documented port to pass runtime validation of Codex’s classic elevated sandbox (`elevated`) on Windows 7 SP1 x64.**

## Screenshots from Windows 7

| Expanded + menu | Pause an active Codex goal |
| --- | --- |
| ![T3 Code composer with the + menu expanded](docs/screenshots/composer-plus-menu-win7.png) | ![Codex pursuing a goal with the pause action visible](docs/screenshots/codex-goal-win7.png) |

| Approve a PowerShell command | Codex clicks a button on a test page |
| --- | --- |
| ![A PowerShell command waiting for approval](docs/screenshots/powershell-approval-win7.png) | ![In-app browser showing the clicked button and the Codex click receipt](docs/screenshots/codex-browser-win7.png) |

## Verified sandbox capabilities

Eight checks passed on Windows 7 SP1 x64 in the historical r04/r05 candidates.

1. Install and initialize the classic elevated sandbox.
2. Run commands as a dedicated restricted account and write inside the workspace.
3. Block writes to a test directory outside the workspace.
4. Use the interactive terminal with Chinese input and output over WinPTY.
5. Apply network policies for blocked access, proxy-only access and local binding.
6. Clean up child processes when a command is cancelled.
7. Clean up child processes when a command times out.
8. Uninstall and reinstall the sandbox.

r05 carried forward the results for byte-identical sandbox runtime files. See the [Codex and T3 Code compatibility table](CAPABILITIES.md) for feature support and the scope of each test.

## Changes in this port

- **Improved Simplified Chinese support.** More common screens, settings, and session actions are localized. Settings and shortcuts can be searched in Chinese or English. The command palette waits for the Chinese input method to commit text before running the selected command.
- **Closer T3 Code integration with Codex.** Resume a Codex CLI session from T3 using the same thread. T3 can reload approvals after reconnecting and run Codex reviews from the diff panel in the selected Git worktree. Findings can open the relevant line and be added to a fix draft for confirmation.
- **Third-party provider URLs in rc.5.** HTTP and HTTPS endpoints accept LAN and public IPv4 addresses, IPv6 addresses, and hostnames. The settings UI and runtime apply the same validation.
- **T3 Code privacy fixes in v0.1.0-rc.4.** This build removes built-in usage telemetry and disables the built-in T3 Connect trace exporter. Deleting a conversation clears its messages, search entries, and related history from the local T3 database. The app also cleans up conversations deleted by older builds. Codex CLI manages its native session history separately.
- **Model configuration by environment.** Open **Settings → Model providers** to manage your connections. The bundled Codex CLI and a separately installed DeepSeek Harness can use the local proxy with Responses passthrough or Chat Completions translation. For Claude Code running in a connected remote T3 environment, the same page supports configuring an Anthropic Messages-compatible upstream. [Model provider details](source-overlay/apps/t3-code-win7/README.md#模型供应商)
- **Text conversation handoff.** Use `T3.cmd thread export` to save a completed text conversation as JSON, then use `T3.cmd thread import` to resume it on another computer or in a different project. The handoff preserves the conversation title, messages, and their order.
- **Windows 7 desktop, service, and tool compatibility.** The port adapts Electron resource loading, WinPTY and PowerShell paths in the integrated terminal, Git worktree switching, workspace file search, and the runtimes for browser and HTML previews. It also fixes resource sampling on the desktop diagnostics page.
- **Codex backend and packaging.** The port adapts the standalone CLI, classic console TUI, and background control channel. It integrates the Codex sandbox service on Windows 7 and provides build entry points for the NSIS installer and portable package.

## Installation and first run

**One installer for T3 Code and Codex CLI.** The Windows 7 SP1 x64 installer contains the ported T3 desktop app and server, Codex CLI, the sandbox service, and Windows 7-compatible builds of Electron, PowerShell, and the search tools. See [Package availability](#package-availability) for the current release status.

1. **Install.** Run the EXE and grant administrator access when Windows prompts you. The installer deploys the bundled components, registers the Codex sandbox service, and creates a Start Menu shortcut.
2. **Launch.** Open **Codex T3 Win 7** from the Start Menu. The desktop opens directly without a separate console window.
3. **Connect a model.** Open **Settings → Model providers**. Use **Official** to sign in with ChatGPT or use an OpenAI API key. Add your own endpoints under **Third-party providers**. The chat picker shows one Codex entry with models grouped by source.

## Get the source

The source tree includes the November 29, 2026 review candidate for the existing diff panel. It can review uncommitted changes or compare against a target branch in the selected worktree. Findings with valid locations open the corresponding file and line, and a single finding can be copied into a repair draft for confirmation. [Build inputs and verification](BUILD.md#差异审查候选的源码与构建核对)

To build the port, check out the pinned upstream revisions and apply the Windows 7 changes on a modern Windows build machine. The build uses the upstream T3 installer to extract the desktop and server files, which are included in the assembled package. [Build instructions and pinned inputs (Chinese)](BUILD.md)

## Historical r05 validation

On November 26, 2026, the W7-A07 r05 candidate passed the following checks within the defined test scope. Validation results for packages rebuilt from the current source will be reported separately.

| Product | Retested on r05 | Prior results carried over for unchanged execution paths | Total passed |
| --- | ---: | ---: | ---: |
| Codex CLI | 1 | 88 | 89/89 |
| T3 Code | 2 | 122 | 124/124 |

The three direct checks covered starting and stopping the Codex backend as a standard user, verifying all 1,412 files in the portable ZIP, and starting the graphical installer from a standard account, launching from the Start Menu, and uninstalling. The original test scope excluded four Codex checks and 30 T3 Code checks. The diagnostics page may display a process name as `Program` when its path contains spaces.

## Package availability

The rc.7 prerelease provides a Windows 7 SP1 x64 installer and a portable ZIP. The same EXE passed clean installation and an in-place upgrade. The **+ menu** adds project selection, plan mode, Codex goals, office tools, browser and sketch shortcuts, history and selection quoting, and Git review.

The [v0.1.0-rc.4 prerelease](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.4) includes the privacy fixes. The bundled runtime on Windows 7 SP1 x64 sent zero events to a controlled telemetry receiver and passed conversation deletion, cleanup of previously deleted records, and restart checks.

The [v0.1.0-rc.2 prerelease](https://github.com/sunnyforestlab/codex-t3-win7/releases/tag/v0.1.0-rc.2) passed an in-place upgrade and a clean installation on two Windows 7 SP1 x64 VMs. Tests verified migration of a saved provider, independently routed duplicate model names to two controlled endpoints, and covered native folder selection and uninstall. Official authentication tests used controlled credentials. The release includes checksums, update details, and the standalone Chromium credits.
