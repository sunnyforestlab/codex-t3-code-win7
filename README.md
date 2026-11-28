# Codex + T3 Code Desktop: An All-in-One Port for Windows 7 SP1 x64

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

This community port brings the **T3 Code 0.1.10 desktop app and Codex CLI 0.171.0 backend** to **Windows 7 SP1 x64**. In T3's Model configuration panel, you can add a model provider, select a model, and ask Codex to run commands and edit project files in the sandbox. The desktop app's local proxy supports two streaming interfaces. It can forward Responses requests directly or translate them to Chat Completions and convert the replies and tool calls back to the format Codex uses.

**To our knowledge, this is the earliest documented port to pass runtime validation of Codex’s classic elevated sandbox (`elevated`) on Windows 7 SP1 x64.** All eight targeted checks passed in a virtual machine. Codex used a dedicated restricted account to write inside the workspace and was blocked from writing to a test directory outside it. The checks also covered Chinese input in the interactive terminal, network policy, child process cleanup after cancellation or timeout, and sandbox installation, removal, and reinstallation. The historical r05 candidate used the same sandbox runtime files as the tested build, so those results also apply to r05.

## Changes in this port

- **Model configuration by environment.** In T3, open **Settings → Providers → Model configuration** to enter the upstream endpoint, model ID, and optional API key. The bundled Codex CLI and a separately installed DeepSeek Harness can use the local proxy with Responses passthrough or Chat Completions translation. For Claude Code running in a connected remote T3 environment, the same panel supports configuring an Anthropic Messages-compatible upstream. [Model configuration details](source-overlay/apps/t3-code-win7/README.md#模型配置)
- **Text conversation handoff.** Use `T3.cmd thread export` to save a completed text conversation as JSON, then use `T3.cmd thread import` to resume it on another computer or in a different project. The handoff preserves the conversation title, messages, and their order.
- **Windows 7 desktop, service, and tool compatibility.** The port adapts Electron resource loading, WinPTY and PowerShell paths in the integrated terminal, Git worktree switching, workspace file search, and the runtimes for browser and HTML previews. It also fixes resource sampling on the desktop diagnostics page.
- **Codex backend and packaging.** The port adapts the standalone CLI, classic console TUI, and background control channel. It integrates the Codex sandbox service on Windows 7 and provides build entry points for the NSIS installer and portable package.

## Installation and first run

**One installer for T3 Code and Codex CLI.** The Windows 7 SP1 x64 installer contains the ported T3 desktop app and server, Codex CLI, the sandbox service, and Windows 7-compatible builds of Electron, PowerShell, and the search tools. See [Package availability](#package-availability) for the current release status.

1. **Install.** Run the EXE and grant administrator access when Windows prompts you. The installer deploys the bundled components, registers the Codex sandbox service, and creates a Start Menu shortcut.
2. **Launch.** Open **T3 Code Win7** from the Start Menu. The r05 test on Windows 7 SP1 x64 verified that a standard user could start installation, obtain administrator approval, and open the welcome screen from the shortcut as a standard user.
3. **Connect a model.** For a custom model, open **Settings → Providers → Model configuration** and enter a reachable endpoint, the model ID, and any API key your provider requires. Save the configuration and select the model to start a conversation. Codex is included. If you choose local DeepSeek Harness or remote Claude Code, install it separately in the corresponding environment.

## Get the source

To build the port, check out the pinned upstream revisions and apply the Windows 7 changes on a modern Windows build machine. The build uses the upstream T3 installer to extract the desktop and server files, which are included in the assembled package. [Build instructions and pinned inputs (Chinese)](BUILD.md)

## Historical r05 validation

On November 26, 2026, the W7-A07 r05 candidate passed the following checks within the defined test scope. Validation results for packages rebuilt from the current source will be reported separately.

| Product | Retested on r05 | Prior results carried over for unchanged execution paths | Total passed |
| --- | ---: | ---: | ---: |
| Codex CLI | 1 | 88 | 89/89 |
| T3 Code | 2 | 122 | 124/124 |

The three direct checks covered starting and stopping the Codex backend as a standard user, verifying all 1,412 files in the portable ZIP, and starting the graphical installer from a standard account, launching from the Start Menu, and uninstalling. The original test scope excluded four Codex checks and 30 T3 Code checks. The diagnostics page may display a process name as `Program` when its path contains spaces.

## Package availability

The `v0.1.0-rc.1` installer candidate passed targeted checks on two Windows 7 SP1 x64 virtual machines. The checks covered directory selection, per-user and all-users shortcuts, first launch, uninstall, API key visibility, and Responses routing with controlled upstream errors. The installer is available as [prerelease `v0.1.0-rc.1`](https://github.com/sunnyforestlab/codex-t3-code-win7/releases/tag/v0.1.0-rc.1). The release page includes checksums, the standalone Chromium credits, and the current status of the Electron notices and build source. DeepSeek Harness is installed separately. Its Windows 7 ACP routing still needs separate validation.
