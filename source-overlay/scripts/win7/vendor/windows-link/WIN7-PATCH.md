# windows-link 0.2.1 本地兼容补丁

- 来源：锁文件中的 crates.io `windows-link 0.2.1`，原始包 SHA-256 为 `f0805222e57f7521d6a62e36fa9163bc891acd422f971defe97d64e70d0a4fe5`。
- 保留原版源码、说明及 MIT / Apache-2.0 许可证；独立使用时移除 `Cargo.toml` 中上游仓库的 workspace lint 继承。
- 在非 x86 Windows 宏中匹配 `combase.dll!CoTaskMemFree`：Win7 target 将其绑定到 `ole32.dll`；非 Win7 target 维持原来的 combase 绑定。
- 对 `IsApiSetImplemented` 与 `DeriveCapabilitySidsFromName` 两个可选 BOOL 接口，仅 Win7 target 从常驻 kernelbase 查询函数地址；不存在时返回 FALSE 并设置系统错误 120。不会返回成功、生成假的 capability SID 或关闭 SDK 的安全检测。
- 其他函数与平台沿用原版宏。没有为 `RoInitialize`、`RoGetActivationFactory` 或其他 WinRT API 伪造实现，也没有修改权限隔离规则。
- `tests/com_memory.rs` 验证真实的 COM 内存分配/释放；还必须核对最终程序导入表，不能仅凭该测试宣称所有 WinRT 依赖消失。
- `tests/optional_apis.rs` 验证不存在的函数与 API 合约不会被当成可用；宏同时兼容签名 token 内带分号和不带分号的调用。
- 后续更新上游时，先比较锁定版本与原始包，再重放这些精确匹配的兼容修正并在 Win7 上回归；不扩大为通用的 WinRT 空实现。
