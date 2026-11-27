#![cfg(all(windows, target_vendor = "win7", not(target_arch = "x86")))]

windows_link::link!("api-ms-win-core-apiquery-l2-1-0.dll" "system" fn IsApiSetImplemented(contract: *const u8) -> i32);
windows_link::link!(@optional_bool "kernelbase.dll" "system" fn codex_missing_system_function() -> i32;);
windows_link::link!("kernel32.dll" "system" fn GetLastError() -> u32);

#[test]
fn unavailable_symbol_reports_failure_and_error() {
    assert_eq!(unsafe { codex_missing_system_function() }, 0);
    assert_eq!(unsafe { GetLastError() }, 120);
}

#[test]
fn unknown_api_contract_is_never_supported() {
    assert_eq!(unsafe { IsApiSetImplemented(b"codex-nonexistent-contract\0".as_ptr()) }, 0);
}
