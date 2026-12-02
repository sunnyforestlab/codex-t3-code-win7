# Codex + T3 Code Desktop

[English](README.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [日本語](README.ja.md)

**An integrated AI coding workbench targeting x64 Windows, from Windows 7 SP1 through Windows 11.** The community-maintained `codex-t3-desktop` distribution bundles the T3 Code 0.1.10 desktop and server, Codex CLI 0.171.0, a local model proxy, and the classic elevated sandbox. Open a project, choose a model, and use the same Codex thread to run commands, edit files and review changes.

**[Download v0.1.0-rc.7 — Windows x64 installer, portable ZIP and SHA-256 checksums](https://github.com/sunnyforestlab/codex-t3-desktop/releases/tag/v0.1.0-rc.7)**

The rc.7 installer passed a clean install and an in-place upgrade on Windows 7 SP1 x64. Its 1,428 product files matched the portable ZIP byte for byte. Windows 10 and 11 x64 are also project targets. Equivalent desktop installation and sandbox test results for those systems are pending.

## Screenshots from Windows 7

| Expanded + menu | Pause an active Codex goal |
| --- | --- |
| ![T3 Code composer with the + menu expanded](docs/screenshots/composer-plus-menu-win7.png) | ![Codex pursuing a goal with the pause action visible](docs/screenshots/codex-goal-win7.png) |

| Approve a PowerShell command | Codex clicks a button on a test page |
| --- | --- |
| ![A PowerShell command waiting for approval](docs/screenshots/powershell-approval-win7.png) | ![In-app browser showing the clicked button and the Codex click receipt](docs/screenshots/codex-browser-win7.png) |

## Connect a model

Open **Settings → Model providers**. Under **Official**, choose ChatGPT sign-in or an OpenAI API key. Under **Third-party providers**, enter the provider’s base URL, model name and API key if required. The built-in proxy handles routing locally, so you can use the desktop and bundled Codex CLI without deploying a separate relay.

- **Route by provider.** HTTP and HTTPS endpoints can use hostnames, LAN or public IPv4 addresses, or IPv6. The settings panel and runtime apply the same rules. Providers can expose the same model name and route it to different endpoints.
- **Stream with either protocol.** The proxy passes Responses requests through or translates them to Chat Completions, streaming replies and tool calls back in the format Codex expects.
- **Configure other backends.** A separately installed DeepSeek Harness can use the local proxy. For Claude Code running in a connected remote T3 environment, the same panel accepts an Anthropic Messages-compatible upstream. [Model provider guide](source-overlay/apps/t3-code-win7/README.md#模型供应商)

## Work from the composer

The **+ menu** sits beside the attachment button. Switch projects, toggle plan mode, manage a Codex goal or open Git review for the selected worktree. You can also open a browser tab, sketch or annotate an image, preview a previous message, or quote selected code and terminal output. Quotes go into the editable draft. Code references retain the filename and available line numbers.

- **Office tools.** Read DOCX, XLSX and PPTX files and save text edits to a copy. Export local HTML to PDF or fill an Office template with different sets of values.
- **Simplified Chinese.** Common screens, settings and session actions are localized. Search settings and shortcuts in Chinese or English. The command palette waits for the input method to finish composing before it executes the selection.
- **Codex sessions and review.** Resume a CLI thread in T3 and recover pending approvals after reconnecting. Review uncommitted changes or compare against a branch in the selected worktree. Open a finding at its file and line, then add it to a fix draft for confirmation.
- **Text handoff.** Export a completed text conversation with `T3.cmd thread export`. Import it into another project or computer with `T3.cmd thread import` to continue with its title and ordered messages.

## Windows compatibility and sandbox

**To our knowledge, this is the earliest documented community port to pass runtime validation of Codex’s classic elevated sandbox (`elevated`) on Windows 7 SP1 x64.** Eight checks passed in a Win7 VM. The historical r05 candidate carried the results forward for byte-identical sandbox runtime files.

| Operation | Verified on Windows 7 SP1 x64 |
| --- | --- |
| Install | Initialize the classic elevated sandbox. |
| Run inside the workspace | Execute commands under a dedicated restricted account and write an allowed file. |
| Enforce the workspace boundary | Deny a write to a test directory outside the workspace. |
| Use the interactive terminal | Send and receive Chinese text through WinPTY. |
| Apply network policy | Exercise blocked network access, proxy-only access and local binding. |
| Cancel a command | Clean up its descendant processes after cancellation. |
| Time out a command | Clean up its descendant processes after timeout. |
| Reinstall | Uninstall the sandbox and initialize it again. |

The port also adapts Electron resource loading, integrated PowerShell and WinPTY, worktree switching, workspace search, browser and HTML previews, and process sampling in desktop diagnostics. [Codex and T3 feature coverage](CAPABILITIES.md)

## Local privacy

T3’s built-in usage telemetry and T3 Connect trace exporter are disabled. Deleting a conversation clears its messages, search entries and related T3 records. An upgrade also cleans up content left by earlier deletions. In rc.6, synthetic conversation markers were absent from the active SQLite database and its write-ahead log after shutdown and restart, while a neighboring conversation remained intact. Codex CLI maintains its native session history separately.

## Install and launch

1. **Install or extract.** Run the EXE and accept the Windows administrator prompt to install the components, register the sandbox service and create the Start menu shortcut. For the portable edition, extract the full ZIP into a folder.
2. **Launch T3.** In rc.7, the Start menu shortcut is **Codex T3 Win 7**. For the portable edition, open `Launch.cmd` in the extracted folder.
3. **Start a session.** Configure a provider, open a project and select a model under its source in the chat picker. Follow the Codex setup prompt if this is the first time using the elevated sandbox.

## Build and license

The build guide lists the pinned upstream revisions, prerequisites, patches and source overlay for a modern Windows build host. Some inputs used for the rc.7 package still need to be published before the public snapshot can reproduce it. [Build instructions](BUILD.md)

This repository uses Apache-2.0. T3 Code, Codex CLI and bundled third-party components retain their respective licenses and notices. [License](LICENSE) · [Notices](NOTICE) · [Third-party components](THIRD_PARTY.md)
