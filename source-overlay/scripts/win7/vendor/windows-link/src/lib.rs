#![doc = include_str!("../readme.md")]
#![no_std]

/// Defines an external function to import.
#[cfg(all(windows, target_arch = "x86"))]
#[macro_export]
macro_rules! link {
    ($library:literal $abi:literal $($link_name:literal)? fn $($function:tt)*) => (
        #[link(name = $library, kind = "raw-dylib", modifiers = "+verbatim", import_name_type = "undecorated")]
        extern $abi {
            $(#[link_name=$link_name])?
            pub fn $($function)*;
        }
    )
}

/// Defines an external function to import.
#[cfg(all(windows, not(target_arch = "x86")))]
#[macro_export]
macro_rules! link {
    // Win7 的经典 COM 释放函数位于 ole32；其他 WinRT 函数仍保留原绑定。
    ("combase.dll" $abi:literal fn CoTaskMemFree $($signature:tt)*) => (
        #[cfg(target_vendor = "win7")]
        $crate::link!("ole32.dll" $abi fn CoTaskMemFree $($signature)*);
        #[cfg(not(target_vendor = "win7"))]
        $crate::link!("combase.dll" $abi "CoTaskMemFree" fn CoTaskMemFree $($signature)*);
    );
    // 可选的新系统能力只在使用时查询；缺少接口返回 FALSE，并保留明确的系统错误。
    ("api-ms-win-core-apiquery-l2-1-0.dll" $abi:literal fn IsApiSetImplemented $($signature:tt)*) => (
        #[cfg(target_vendor = "win7")]
        $crate::link!(@optional_bool "kernelbase.dll" $abi fn IsApiSetImplemented $($signature)*);
        #[cfg(not(target_vendor = "win7"))]
        $crate::link!("api-ms-win-core-apiquery-l2-1-0.dll" $abi "IsApiSetImplemented" fn IsApiSetImplemented $($signature)*);
    );
    ("api-ms-win-security-base-l1-2-2.dll" $abi:literal fn DeriveCapabilitySidsFromName $($signature:tt)*) => (
        #[cfg(target_vendor = "win7")]
        $crate::link!(@optional_bool "kernelbase.dll" $abi fn DeriveCapabilitySidsFromName $($signature)*);
        #[cfg(not(target_vendor = "win7"))]
        $crate::link!("api-ms-win-security-base-l1-2-2.dll" $abi "DeriveCapabilitySidsFromName" fn DeriveCapabilitySidsFromName $($signature)*);
    );
    (@optional_bool $library:literal $abi:literal fn $function:ident($($argument:ident: $kind:ty),* $(,)?) -> $result:ty $(;)?) => (
        pub unsafe extern $abi fn $function($($argument: $kind),*) -> $result {
            let address = unsafe {
                $crate::__resolve_loaded_system_symbol(
                    concat!($library, "\0").as_bytes(),
                    concat!(stringify!($function), "\0").as_bytes(),
                )
            };
            if let Some(address) = address {
                let function: unsafe extern $abi fn($($kind),*) -> $result =
                    unsafe { core::mem::transmute(address) };
                unsafe { function($($argument),*) }
            } else {
                $crate::__set_unsupported_error();
                // 仅用于上面两个 BOOL 接口；全零对 i32 与透明 BOOL 包装均表示失败。
                unsafe { core::mem::zeroed() }
            }
        }
    );
    ($library:literal $abi:literal $($link_name:literal)? fn $($function:tt)*) => (
        #[link(name = $library, kind = "raw-dylib", modifiers = "+verbatim")]
        extern $abi {
            $(#[link_name=$link_name])?
            pub fn $($function)*;
        }
    )
}

#[doc(hidden)]
#[cfg(all(windows, target_vendor = "win7", not(target_arch = "x86")))]
pub unsafe fn __resolve_loaded_system_symbol(
    library: &[u8],
    name: &[u8],
) -> Option<unsafe extern "system" fn() -> isize> {
    link!("kernel32.dll" "system" fn GetModuleHandleA(name: *const u8) -> *mut core::ffi::c_void);
    link!("kernel32.dll" "system" fn GetProcAddress(module: *mut core::ffi::c_void, name: *const u8) -> Option<unsafe extern "system" fn() -> isize>);
    // 调用者仅传入编译期固定的系统 DLL 名与 NUL 结尾函数名，不加载磁盘上的额外 DLL。
    let module = unsafe { GetModuleHandleA(library.as_ptr()) };
    if module.is_null() {
        None
    } else {
        unsafe { GetProcAddress(module, name.as_ptr()) }
    }
}

#[doc(hidden)]
#[cfg(all(windows, target_vendor = "win7", not(target_arch = "x86")))]
pub fn __set_unsupported_error() {
    link!("kernel32.dll" "system" fn SetLastError(error: u32));
    unsafe { SetLastError(120) };
}

/// Defines an external function to import.
#[cfg(not(windows))]
#[macro_export]
macro_rules! link {
    ($library:literal $abi:literal $($link_name:literal)? fn $($function:tt)*) => (
        extern $abi {
            pub fn $($function)*;
        }
    )
}
