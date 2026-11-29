# 第三方声明

本项目提供面向 Windows 7 的社区移植。Codex 上游固定为 OpenAI Codex `ccf9be8cc458bd6b8336fe84d68d8893f2691a5e`，按 Apache-2.0 提供。见原始 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)。Win7 对上游源码的修改集中在 [Codex 补丁](patches/codex-win7-r05.patch)。补丁接触的 WezTerm 派生源码保留 Wez Furlong 的原始 MIT 许可头。见 [WezTerm MIT 许可](licenses/WezTerm.txt)。

- `windows-link` 0.2.1 的本地修改附原始 [MIT](source-overlay/scripts/win7/vendor/windows-link/license-mit) 及 [Apache-2.0](source-overlay/scripts/win7/vendor/windows-link/license-apache-2.0) 许可。
- WinPTY 0.4.3 使用固定上游提交 `3e1ab962d5262dd76159870c6dc0724927ca6a9d`。Win7 修改以补丁保存，保留上游 [MIT 许可](source-overlay/scripts/win7/vendor/winpty/LICENSE)。
- 本地模型协议代理包含 `lidge-jun/opencodex` 提交 `f3a47c67597ee4dfde47405fde21cbbe008ed91d` 的派生逻辑，保留 [OpenCodex MIT 许可](source-overlay/apps/t3-code-win7-proxy/LICENSE.OpenCodex)。
- T3 Code 桌面包与资源监视器来自固定上游提交，附 [T3 Code MIT 许可](licenses/T3-Code.txt)。桌面原始二进制、DSH Win7 运行时、定制 Chromium、PowerShell、ripgrep、NSIS 与构建工具由构建者另行取得。来源和版本见 [构建说明](BUILD.md) 及对应的基线文件与脚本。

二进制发行需要核对实际载荷对应的第三方声明。现有 r05 桌面候选中的 Electron/Chromium credits 为示例文件，须从对应的定制运行时构建生成完整声明并核对实际打入的依赖和 Win7 补丁。补齐声明后应重新计算发布摘要、校验载荷并复测安装、首次启动和卸载。

启用服务端浏览器的构建还会携带社区 Chromium 160.0.8166.0。[预发行版 `v0.1.0-rc.1`](https://github.com/sunnyforestlab/codex-t3-code-win7/releases/tag/v0.1.0-rc.1)的附件 `Chromium-160.0.8166.0-CREDITS.html` 提取自该版安装包内独立 Chromium 的 `resources.pak`。该页面覆盖浏览器内置声明，额外随包组件的声明另行核对。Electron 内嵌 Chromium 152 的定制构建声明仍待补齐。
- 会话内容清理补丁回移植自 [T3 Code #42119](https://github.com/pingdotgg/t3code/pull/42119)（91f0b32e2db2cb8abca5fdd33c33609a0f57b15e），适用同一份 T3 Code MIT 许可。
