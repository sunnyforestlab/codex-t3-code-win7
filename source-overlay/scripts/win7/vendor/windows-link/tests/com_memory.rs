#![cfg(windows)]

windows_link::link!("ole32.dll" "system" fn CoTaskMemAlloc(size: usize) -> *mut core::ffi::c_void);
windows_link::link!("combase.dll" "system" fn CoTaskMemFree(memory: *const core::ffi::c_void));

#[test]
fn classic_com_memory_round_trip() {
    // 按上游 combase 绑定形式调用，验证 Win7 补丁真实使用 ole32 而非伪造成功。
    let memory = unsafe { CoTaskMemAlloc(32) };
    assert!(!memory.is_null());
    unsafe { CoTaskMemFree(memory) };
}
