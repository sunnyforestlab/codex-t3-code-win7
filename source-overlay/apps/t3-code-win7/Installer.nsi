Unicode true
RequestExecutionLevel admin
; 分开压缩各文件，当前便携包解压后超过 2 GiB。
SetCompressor zlib
!define PRODUCT_NAME "Codex T3 Win 7"
!define PRODUCT_PUBLISHER "sunnyforestlab"
!define PRODUCT_URL "https://github.com/sunnyforestlab"
Name "${PRODUCT_NAME}"
VIProductVersion "${T3_VERSION}.0"
VIAddVersionKey /LANG=1033 "ProductName" "${PRODUCT_NAME}"
VIAddVersionKey /LANG=1033 "FileDescription" "${PRODUCT_NAME} Setup"
VIAddVersionKey /LANG=1033 "CompanyName" "${PRODUCT_PUBLISHER}"
VIAddVersionKey /LANG=1033 "Comments" "${PRODUCT_URL}"
VIAddVersionKey /LANG=1033 "FileVersion" "${T3_VERSION}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "T3 Code and Codex contributors"
SetFont "Segoe UI" 9
InstallColors /windows
ShowInstDetails hide
ShowUninstDetails hide
OutFile "${OUTPUT_FILE}"
; Preserve the selected path in Browse instead of appending the default folder name.
InstallDir "$PROGRAMFILES64\${PRODUCT_NAME}\"
ManifestSupportedOS Win7
!include "LogicLib.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "FileFunc.nsh"
!include "nsDialogs.nsh"
!include "MUI2.nsh"
!include "${__FILEDIR__}\InstallerProcesses.nsh"
!include "${REMOVE_LIST}"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\T3CodeWin7"
!define SERVICE_NAME "CodexSandboxService"
!define SERVICE_PARAMETERS "SYSTEM\CurrentControlSet\Services\${SERVICE_NAME}\Parameters"
!define SERVICE_EXE "$INSTDIR\resources\runtime\bin\codex-windows-sandbox-service.exe"
!define PRODUCT_LINK "${PRODUCT_NAME}.lnk"

!ifndef APP_ICON
    !define APP_ICON "${__FILEDIR__}\assets\t3-code-win7.ico"
!endif
!define MUI_ICON "${APP_ICON}"
!define MUI_UNICON "${APP_ICON}"
!define MUI_BGCOLOR "F8FBF9"
!define MUI_TEXTCOLOR "14332C"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${__FILEDIR__}\assets\installer-sidebar.bmp"

Var AuthorizedSid
Var DesktopSid
Var DesktopAccount
Var DesktopToken
Var InstallScope
Var AllUsersRadio
Var CurrentUserRadio
Var ShortcutStartMenu
Var ShortcutDesktop
Var ScmHandle
Var ServiceHandle
Var ServiceError
Var ServiceStatus
Var ServiceWin32ExitCode
Var ServiceSpecificExitCode
Var InstallFailureCode
Var SetupMutex
Var UpgradeMutex
Var PreviousInstall
Var RemovedInstall

; Chromium can create an empty Dictionaries directory after installation.
; Walk only ordinary directories in the previously verified installation.
!macro RemoveEmptyBrowserFolders root
    Push $0
    !define EmptyBrowserEnd "empty_browser_done_${__LINE__}"
    !insertmacro CheckBrowserDirectory "${root}"
    !insertmacro CheckBrowserDirectory "${root}\resources"
    !insertmacro CheckBrowserDirectory "${root}\resources\runtime"
    !insertmacro CheckBrowserDirectory "${root}\resources\runtime\chromium"
    !insertmacro CheckBrowserDirectory "${root}\resources\runtime\chromium\Chrome-bin"
    !insertmacro CheckBrowserDirectory "${root}\resources\runtime\chromium\Chrome-bin\Dictionaries"
    RMDir "${root}\resources\runtime\chromium\Chrome-bin\Dictionaries"
    RMDir "${root}\resources\runtime\chromium\Chrome-bin"
    RMDir "${root}\resources\runtime\chromium"
    RMDir "${root}\resources\runtime"
    RMDir "${root}\resources"
    RMDir "${root}"
${EmptyBrowserEnd}:
    !undef EmptyBrowserEnd
    Pop $0
    ClearErrors
!macroend
!macro CheckBrowserDirectory path
    System::Call 'kernel32::GetFileAttributesW(w "${path}") i.r0'
    IntOp $0 $0 & 0x410
    IntCmp $0 0x10 +1 ${EmptyBrowserEnd} ${EmptyBrowserEnd}
!macroend
Var PreviousUninstaller
Var CreatedDesktopShortcut
Var CreatedStartMenuShortcut

!define MUI_WELCOMEPAGE_TITLE "Install ${PRODUCT_NAME}"
!define MUI_WELCOMEPAGE_TEXT "Version ${T3_VERSION}$\r$\nBy ${PRODUCT_PUBLISHER}$\r$\n$\r$\nSetup installs the desktop app, bundled Codex, and the Codex Sandbox Service. Click Next to choose the installation folder."
!insertmacro MUI_PAGE_WELCOME
!define MUI_DIRECTORYPAGE_TEXT_TOP "Use the default installation folder, or click Browse to choose a folder under Program Files."
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE ValidateInstallDirectoryPage
!insertmacro MUI_PAGE_DIRECTORY
Page custom ShowInstallScope
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "${PRODUCT_NAME} is installed"
!define MUI_FINISHPAGE_TEXT "Open ${PRODUCT_NAME} from the desktop or the Start menu. Click Finish to close setup."
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!insertmacro T3InstallerProcessFunctions ""
!insertmacro T3InstallerProcessFunctions "un."

!macro ClaimSetupMutex Prefix
Function ${Prefix}ClaimSetupMutex
    ; 同一个产品的两次安装/卸载可以发生在不同登录会话。
    System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Global\T3CodeWin7Setup") p.r0 ?e'
    Pop $1
    StrCpy $SetupMutex $0
    ${If} $SetupMutex == 0
    ${OrIf} $1 = 183 ; ERROR_ALREADY_EXISTS
        MessageBox MB_ICONSTOP "Cannot open the ${PRODUCT_NAME} setup lock ($1). Close any other setup window and retry." /SD IDOK
        SetErrorLevel 1
        !if "${Prefix}" == ""
        Quit
        !else
        Abort
        !endif
    ${EndIf}
    ; Windows 会在安装器进程退出时关闭此句柄。
FunctionEnd
!macroend
!insertmacro ClaimSetupMutex ""
!insertmacro ClaimSetupMutex "un."

Function ReadPreviousInstall
    ReadRegStr $PreviousInstall HKLM "${UNINSTALL_KEY}" "InstallLocation"
    ReadRegStr $0 HKLM "${UNINSTALL_KEY}" "UninstallString"
    ${If} $PreviousInstall == ""
    ${AndIf} $0 == ""
        Return
    ${EndIf}
    ${GetParent} "$PreviousInstall" $1
    ${If} $1 != "$PROGRAMFILES64"
    ${OrIf} $0 != '$\"$PreviousInstall\Uninstall.exe$\"'
        MessageBox MB_ICONSTOP "Setup could not verify the previous installation. Uninstall it from Control Panel before trying again." /SD IDOK
        SetErrorLevel 1
        Quit
    ${EndIf}
FunctionEnd

Function RemovePreviousInstall
    ; 只运行受保护目录内的固定文件。注册表用于核验所属安装，不能指定命令。
    System::Call 'kernel32::GetFileAttributesW(w "$PreviousInstall") i.r1'
    IntOp $1 $1 & 0x410 ; FILE_ATTRIBUTE_REPARSE_POINT | FILE_ATTRIBUTE_DIRECTORY
    IntCmp $1 0x10 valid_previous_dir invalid_previous invalid_previous
valid_previous_dir:
    System::Call 'kernel32::GetFileAttributesW(w "$PreviousInstall\Uninstall.exe") i.r1'
    IntOp $1 $1 & 0x410
    StrCmp $1 0 0 invalid_previous

    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "A previous version is installed. Uninstall it before installing ${PRODUCT_NAME}?" /SD IDNO IDYES confirmed_previous
    SetErrorLevel 1
    Quit
confirmed_previous:
    Push "$PreviousInstall"
    Call StopInstalledProcesses
    Pop $0
    ${If} $0 <> 0
        SetErrorLevel 1
        Quit
    ${EndIf}
    DetailPrint "Uninstalling the previous version..."
    ; NSIS 卸载器使用独立副本，_?= 禁止二次复制并使 ExecWait 得到实际卸载退出码。
    ; 副本放在 Program Files，确保它继承受保护的目录权限并允许旧卸载器删除原件。
    ClearErrors
    GetTempFileName $PreviousUninstaller "$PROGRAMFILES64"
    IfErrors stage_previous_failed
    System::Call 'kernel32::CopyFileW(w "$PreviousInstall\Uninstall.exe", w "$PreviousUninstaller", i 0) i.r1'
    StrCmp $1 0 stage_previous_cleanup
    ; 旧卸载器需要自行取得原锁。独立升级锁仍阻挡采用本流程的新安装器。
    System::Call 'kernel32::CloseHandle(p $SetupMutex) i.r1'
    StrCmp $1 0 stage_previous_cleanup
    ClearErrors
    ExecWait '"$PreviousUninstaller" /S _?=$PreviousInstall' $R1
    IfErrors launch_previous_failed
    Delete "$PreviousUninstaller"
    ${If} $R1 != 0
        MessageBox MB_ICONSTOP "The previous version was not uninstalled ($R1). Setup will close." /SD IDOK
        SetErrorLevel $R1
        Quit
    ${EndIf}
    Call ClaimSetupMutex
    StrCpy $RemovedInstall "$PreviousInstall"
    Call ReadPreviousInstall
    ${If} $PreviousInstall != ""
        MessageBox MB_ICONSTOP "The previous installation is still present. Setup will close." /SD IDOK
        SetErrorLevel 1
        Quit
    ${EndIf}
    !insertmacro RemoveEmptyBrowserFolders "$RemovedInstall"
    Return

invalid_previous:
    MessageBox MB_ICONSTOP "Setup could not verify the previous installation. Uninstall it from Control Panel before trying again." /SD IDOK
    SetErrorLevel 1
    Quit
stage_previous_cleanup:
    Delete "$PreviousUninstaller"
stage_previous_failed:
    MessageBox MB_ICONSTOP "Setup could not prepare the previous uninstaller. Setup will close." /SD IDOK
    SetErrorLevel 1
    Quit
launch_previous_failed:
    Delete "$PreviousUninstaller"
    MessageBox MB_ICONSTOP "Setup could not start the previous uninstaller. Setup will close." /SD IDOK
    SetErrorLevel 1
    Quit
FunctionEnd

Function .onInit
    SetShellVarContext all
    SetRegView 64
    ${IfNot} ${RunningX64}
    ${OrIfNot} ${AtLeastWin7}
        MessageBox MB_ICONSTOP "${PRODUCT_NAME} requires Windows 7 SP1 or later and an x64 system." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    ${If} ${IsWin7}
    ${AndIfNot} ${AtLeastServicePack} 1
        MessageBox MB_ICONSTOP "${PRODUCT_NAME} requires Windows 7 Service Pack 1." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Global\T3CodeWin7Upgrade") p.r0 ?e'
    Pop $1
    StrCpy $UpgradeMutex $0
    ${If} $UpgradeMutex == 0
    ${OrIf} $1 = 183 ; ERROR_ALREADY_EXISTS
        MessageBox MB_ICONSTOP "Another ${PRODUCT_NAME} setup is running. Close it and try again." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    Call ClaimSetupMutex
    Call ReadPreviousInstall
    ; Keep the Browse convention in InstallDir while displaying a normalized default.
    StrCmp $INSTDIR "$PROGRAMFILES64\${PRODUCT_NAME}\" 0 +2
    StrCpy $INSTDIR "$PROGRAMFILES64\${PRODUCT_NAME}"
    ${If} $PreviousInstall != ""
    ${AndIf} ${Silent}
        SetErrorLevel 1
        Abort
    ${EndIf}
    ${GetParameters} $0
    ${GetOptions} $0 "/SANDBOXUSERSID=" $AuthorizedSid
    Call ValidateSandboxAuthorization
    ${If} ${Errors}
        MessageBox MB_ICONSTOP "Enter a Windows user SID as shown by whoami /user." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    Call ReadDesktopAccount
    StrCpy $InstallScope "all"
    ${If} $PreviousInstall != ""
        ReadRegStr $1 HKLM "${SERVICE_PARAMETERS}" "AuthorizedUserSid"
        ${If} $1 != ""
            StrCpy $AuthorizedSid $1
        ${EndIf}
        ReadRegStr $1 HKLM "${UNINSTALL_KEY}" "ShortcutUserSid"
        ${If} $1 != ""
        ${AndIf} $1 == $DesktopSid
            StrCpy $InstallScope "current"
        ${EndIf}
    ${EndIf}
    ${If} $AuthorizedSid == ""
        StrCpy $AuthorizedSid $DesktopSid
    ${EndIf}
FunctionEnd

Function ValidateInstallDirectory
    ; Win32 只规范化路径，不要求目标已存在。NSIS 的 GetFullPathName
    ; 会尝试获取长文件名，因此不适合尚未创建的目录。
    System::Call 'kernel32::GetFullPathNameW(w "$INSTDIR", i ${NSIS_MAX_STRLEN}, w .r0, p 0) i.r2'
    IntCmp $2 0 invalid_destination invalid_destination
    IntCmp $2 ${NSIS_MAX_STRLEN} invalid_destination 0 invalid_destination
    ; The native directory page may return a trailing separator.
    StrCpy $2 $0 1 -1
    StrCmp $2 "\" 0 +2
    StrCpy $0 $0 -1
    ${GetParent} "$0" $1
    StrCmp $1 "$PROGRAMFILES64" 0 invalid_destination
    StrCpy $2 $0 1 -1
    StrCmp $2 "." invalid_destination
    StrCmp $2 " " invalid_destination
    StrCmp $2 "\" invalid_destination
    StrCpy $INSTDIR $0
    StrCmp $INSTDIR $PreviousInstall valid_destination
    ; 新路径必须由安装器在 Program Files 下创建，继承该目录的受保护权限。
    System::Call 'kernel32::GetFileAttributesW(w "$INSTDIR") i.r1 ?e'
    Pop $2
    StrCmp $1 -1 0 invalid_destination
    StrCmp $2 2 valid_destination
invalid_destination:
    MessageBox MB_ICONSTOP "Choose a new folder directly inside Program Files, or keep the current installation folder." /SD IDOK
    SetErrors
    Return
valid_destination:
    ClearErrors
FunctionEnd

Function ValidateInstallDirectoryPage
    Call ValidateInstallDirectory
    IfErrors 0 +2
    Abort
FunctionEnd

Function ShowInstallScope
    !insertmacro MUI_HEADER_TEXT "Installation options" "Choose who gets desktop and Start menu shortcuts."
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
        Abort
    ${EndIf}
    ${NSD_CreateRadioButton} 0 10u 100% 14u "Install for all users of this computer"
    Pop $AllUsersRadio
    ${NSD_CreateRadioButton} 0 32u 100% 14u "Install just for me (current user)"
    Pop $CurrentUserRadio
    ${NSD_OnClick} $AllUsersRadio SelectAllUsers
    ${NSD_OnClick} $CurrentUserRadio SelectCurrentUser
    ${If} $DesktopSid == ""
        EnableWindow $CurrentUserRadio 0
    ${EndIf}
    ${If} $InstallScope == "current"
        ${NSD_Check} $CurrentUserRadio
    ${Else}
        ${NSD_Check} $AllUsersRadio
    ${EndIf}
    StrCpy $0 "Elevated sandbox access is assigned to the current Windows account."
    ${If} $AuthorizedSid == ""
        StrCpy $0 "Setup could not detect a signed-in account for elevated sandbox access."
    ${ElseIf} $AuthorizedSid != $DesktopSid
        StrCpy $0 "Elevated sandbox access stays with the previously authorized Windows account."
    ${ElseIf} $DesktopAccount != ""
        StrCpy $0 "Elevated sandbox access is assigned to $DesktopAccount."
    ${EndIf}
    ${NSD_CreateLabel} 0 57u 100% 30u "$0"
    Pop $0
    nsDialogs::Show
FunctionEnd

Function SelectAllUsers
    Pop $0
    StrCpy $InstallScope "all"
FunctionEnd

Function SelectCurrentUser
    Pop $0
    StrCpy $InstallScope "current"
FunctionEnd

!macro DesktopAccountFunctions Prefix
Function ${Prefix}ReadDesktopAccount
    ; Read the shell identity so entering another administrator's UAC credentials does not change it.
    System::Call 'user32::GetShellWindow() p.r0'
    StrCmp $0 0 desktop_account_done
    System::Call 'user32::GetWindowThreadProcessId(p r0, *i .r1) i.r2'
    StrCmp $2 0 desktop_account_done
    Call ${Prefix}OpenDesktopToken
    ${If} $DesktopToken == 0
        ; A different administrator's token needs SeDebugPrivilege to query the shell user.
        Call ${Prefix}OpenDesktopTokenWithPrivilege
    ${EndIf}
    StrCmp $DesktopToken 0 desktop_account_done
    System::Alloc 80 ; TOKEN_USER and the largest Windows SID fit in 80 bytes.
    Pop $3
    StrCmp $3 0 desktop_account_close_token
    System::Call 'advapi32::GetTokenInformation(p $DesktopToken, i 1, p r3, i 80, *i .r4) i.r0' ; TokenUser
    StrCmp $0 0 desktop_account_free_buffer
    System::Call '*$3(p .r4)'
    System::Call 'advapi32::ConvertSidToStringSidW(p r4, *p .r5) i.r0'
    StrCmp $0 0 desktop_account_free_buffer
    System::Call 'kernel32::lstrcpynW(w .r6, p r5, i ${NSIS_MAX_STRLEN}) p'
    StrCpy $DesktopSid $6
    System::Call 'kernel32::LocalFree(p r5)'
    System::Call 'advapi32::LookupAccountSidW(p 0, p r4, w .r6, *i ${NSIS_MAX_STRLEN}, w .r7, *i ${NSIS_MAX_STRLEN}, *i .r8) i.r0'
    ${If} $0 != 0
        StrCpy $DesktopAccount "$7\$6"
    ${EndIf}
desktop_account_free_buffer:
    System::Free $3
    StrCmp $DesktopSid "" 0 desktop_account_done
desktop_account_close_token:
    System::Call 'kernel32::CloseHandle(p $DesktopToken)'
    StrCpy $DesktopToken 0
desktop_account_done:
FunctionEnd

; $1 holds the PID returned by GetShellWindow. Keep it intact for the privilege retry.
Function ${Prefix}OpenDesktopToken
    StrCpy $DesktopToken 0
    System::Call 'kernel32::OpenProcess(i 0x1000, i 0, i r1) p.r0' ; PROCESS_QUERY_LIMITED_INFORMATION
    StrCmp $0 0 open_desktop_token_done
    System::Call 'advapi32::OpenProcessToken(p r0, i 0xE, *p .r2) i.r3' ; TOKEN_DUPLICATE | TOKEN_IMPERSONATE | TOKEN_QUERY
    System::Call 'kernel32::CloseHandle(p r0)'
    ${If} $3 != 0
        StrCpy $DesktopToken $2
    ${EndIf}
open_desktop_token_done:
FunctionEnd

Function ${Prefix}OpenDesktopTokenWithPrivilege
    System::Call 'advapi32::OpenProcessToken(p -1, i 0x28, *p .r4) i.r0' ; TOKEN_ADJUST_PRIVILEGES | TOKEN_QUERY
    StrCmp $0 0 debug_privilege_done
    System::Call 'advapi32::LookupPrivilegeValueW(p 0, w "SeDebugPrivilege", *l .r5) i.r0'
    StrCmp $0 0 debug_privilege_close_token
    System::Call '*(i 1, l r5, i 2) p.r6' ; one LUID and SE_PRIVILEGE_ENABLED
    StrCmp $6 0 debug_privilege_close_token
    System::Alloc 16
    Pop $7
    StrCmp $7 0 debug_privilege_free_request
    System::Call 'advapi32::AdjustTokenPrivileges(p r4, i 0, p r6, i 16, p r7, *i .r8) i.r0 ?e'
    Pop $9
    StrCmp $0 0 debug_privilege_free_previous
    ${If} $9 == 0
        Call ${Prefix}OpenDesktopToken
    ${EndIf}
    ; Restore the previous privilege state before reading identity or writing any files.
    System::Call 'advapi32::AdjustTokenPrivileges(p r4, i 0, p r7, i 0, p 0, p 0) i.r0'
    ${If} $0 == 0
        SetErrorLevel 1
        Quit
    ${EndIf}
debug_privilege_free_previous:
    System::Free $7
debug_privilege_free_request:
    System::Free $6
debug_privilege_close_token:
    System::Call 'kernel32::CloseHandle(p r4)'
debug_privilege_done:
FunctionEnd

; On success the caller must restore the installer token immediately after manipulating shortcuts.
Function ${Prefix}UseDesktopShortcutFolders
    ClearErrors
    System::Call 'advapi32::ImpersonateLoggedOnUser(p $DesktopToken) i.r0'
    StrCmp $0 0 desktop_shortcuts_unavailable
    ; Resolve both personal folders with the same token used to write them.
    System::Call 'shell32::SHGetFolderPathW(p 0, i 2, p $DesktopToken, i 0, w .r0) i.r1' ; CSIDL_PROGRAMS
    StrCmp $1 0 0 desktop_shortcuts_revert
    StrCpy $ShortcutStartMenu $0
    System::Call 'shell32::SHGetFolderPathW(p 0, i 16, p $DesktopToken, i 0, w .r0) i.r1' ; CSIDL_DESKTOPDIRECTORY
    StrCmp $1 0 0 desktop_shortcuts_revert
    StrCpy $ShortcutDesktop $0
    Return
desktop_shortcuts_revert:
    Call ${Prefix}RestoreInstallerToken
desktop_shortcuts_unavailable:
    SetErrors
FunctionEnd

Function ${Prefix}RestoreInstallerToken
    System::Call 'advapi32::RevertToSelf() i.r0'
    ${If} $0 == 0
        SetErrorLevel 1
        Quit
    ${EndIf}
FunctionEnd
!macroend
!insertmacro DesktopAccountFunctions ""
!insertmacro DesktopAccountFunctions "un."

Function CreateProductShortcuts
    StrCpy $ShortcutStartMenu $SMPROGRAMS
    StrCpy $ShortcutDesktop $DESKTOP
    ${If} $InstallScope == "current"
        Call UseDesktopShortcutFolders
        IfErrors shortcuts_done
    ${EndIf}
    ; Preserve existing shortcuts and remember exactly which links setup created.
    ${IfNot} ${FileExists} "$ShortcutStartMenu\${PRODUCT_LINK}"
        CreateShortcut "$ShortcutStartMenu\${PRODUCT_LINK}" "$INSTDIR\T3 Code Launcher.exe" "" "$INSTDIR\T3 Code Win7.exe"
        IfErrors shortcuts_restore
        StrCpy $CreatedStartMenuShortcut 1
    ${EndIf}
    ${IfNot} ${FileExists} "$ShortcutDesktop\${PRODUCT_LINK}"
        CreateShortcut "$ShortcutDesktop\${PRODUCT_LINK}" "$INSTDIR\T3 Code Launcher.exe" "" "$INSTDIR\T3 Code Win7.exe"
        IfErrors shortcuts_restore
        StrCpy $CreatedDesktopShortcut 1
    ${EndIf}
shortcuts_restore:
    ${If} $InstallScope == "current"
        Call RestoreInstallerToken
    ${EndIf}
shortcuts_done:
FunctionEnd

!macro RemoveProductShortcutsFunction Prefix
Function ${Prefix}RemoveProductShortcuts
    StrCpy $ShortcutStartMenu $SMPROGRAMS
    StrCpy $ShortcutDesktop $DESKTOP
    ${If} $InstallScope == "current"
        Call ${Prefix}UseDesktopShortcutFolders
        IfErrors shortcuts_remove_done
    ${EndIf}
    ${If} $CreatedDesktopShortcut = 1
        Delete "$ShortcutDesktop\${PRODUCT_LINK}"
    ${EndIf}
    ${If} $CreatedStartMenuShortcut = 1
        Delete "$ShortcutStartMenu\${PRODUCT_LINK}"
    ${EndIf}
    ${If} $InstallScope == "current"
        Call ${Prefix}RestoreInstallerToken
    ${EndIf}
shortcuts_remove_done:
FunctionEnd
!macroend
!insertmacro RemoveProductShortcutsFunction ""
!insertmacro RemoveProductShortcutsFunction "un."

Function ValidateSandboxAuthorization
    ClearErrors
    ${If} $AuthorizedSid == ""
        Return
    ${EndIf}
    ; 要求标准文本形式，便于服务用从令牌取得的 SID 核对身份。
    StrCpy $R0 $AuthorizedSid
    System::Call 'advapi32::ConvertStringSidToSidW(w R0, *p .r0) i.r1'
    ${If} $1 <> 0
        System::Call 'advapi32::ConvertSidToStringSidW(p r0, *p .r1) i.r2'
        System::Call 'kernel32::LocalFree(p r0)'
        ${If} $2 <> 0
            System::Call 'kernel32::lstrcpynW(w .r3, p r1, i ${NSIS_MAX_STRLEN}) p'
            System::Call 'kernel32::LocalFree(p r1)'
            StrCmpS $AuthorizedSid $3 sid_valid
        ${EndIf}
    ${EndIf}
    SetErrors
sid_valid:
FunctionEnd

!macro QuerySandboxStatus Prefix
Function ${Prefix}QuerySandboxStatus
    System::Call '*(i 0, i 0, i 0, i 0, i 0, i 0, i 0) p.r0'
    System::Call 'advapi32::QueryServiceStatus(p $ServiceHandle, p r0) i.r1 ?e'
    Pop $ServiceError
    ${If} $1 <> 0
        System::Call '*$0(i, i .r2, i, i .r3, i .r4)'
        StrCpy $ServiceError 0
        StrCpy $ServiceStatus $2
        StrCpy $ServiceWin32ExitCode $3
        StrCpy $ServiceSpecificExitCode $4
    ${EndIf}
    System::Free $0
FunctionEnd
!macroend
!insertmacro QuerySandboxStatus ""
!insertmacro QuerySandboxStatus "un."

!macro RemoveSandboxRegistration Prefix
Function ${Prefix}RemoveSandboxRegistration
    ; 先停止服务后删除注册，避免卸载时仍有服务进程持有程序文件。
    StrCpy $9 0
wait_stopped:
    Call ${Prefix}QuerySandboxStatus
    ${If} $ServiceError <> 0
        Return
    ${EndIf}
    ${If} $ServiceStatus = 1 ; SERVICE_STOPPED
        System::Call 'advapi32::DeleteService(p $ServiceHandle) i.r0 ?e'
        Pop $ServiceError
        ${If} $0 <> 0
            StrCpy $ServiceError 0
        ${EndIf}
        Return
    ${EndIf}
    ${If} $ServiceStatus != 2 ; SERVICE_START_PENDING
    ${AndIf} $ServiceStatus != 3 ; SERVICE_STOP_PENDING
        System::Call '*(i 0, i 0, i 0, i 0, i 0, i 0, i 0) p.r0'
        System::Call 'advapi32::ControlService(p $ServiceHandle, i 1, p r0) i.r1 ?e'
        Pop $ServiceError
        System::Free $0
        ${If} $1 = 0
        ${AndIf} $ServiceError <> 1061 ; ERROR_SERVICE_CANNOT_ACCEPT_CTRL
        ${AndIf} $ServiceError <> 1062 ; ERROR_SERVICE_NOT_ACTIVE
            Return
        ${EndIf}
    ${EndIf}
    ${If} $9 >= 120
        StrCpy $ServiceError 1460 ; ERROR_TIMEOUT
        Return
    ${EndIf}
    Sleep 250
    IntOp $9 $9 + 1
    Goto wait_stopped
FunctionEnd
!macroend
!insertmacro RemoveSandboxRegistration ""
!insertmacro RemoveSandboxRegistration "un."

Function InstallSandboxService
    ; SCM 路径需自行加引号，服务默认以 LocalSystem 身份自动启动。
    StrCpy $8 '$\"${SERVICE_EXE}$\" --service'
    System::Call 'advapi32::OpenSCManagerW(p 0, p 0, i 3) p.r0 ?e'
    Pop $ServiceError
    StrCpy $ScmHandle $0
    ${If} $ScmHandle == 0
        Return
    ${EndIf}
    ; DELETE | SERVICE_QUERY_STATUS | SERVICE_START | SERVICE_STOP
    System::Call 'advapi32::CreateServiceW(p $ScmHandle, w "${SERVICE_NAME}", w "Codex Sandbox Service", i 0x10034, i 0x10, i 2, i 1, w r8, p 0, p 0, p 0, p 0, p 0) p.r0 ?e'
    Pop $ServiceError
    StrCpy $ServiceHandle $0
    ${If} $ServiceHandle == 0
        Return
    ${EndIf}
    ${If} $AuthorizedSid != ""
        ClearErrors
        WriteRegStr HKLM "${SERVICE_PARAMETERS}" "AuthorizedUserSid" "$AuthorizedSid"
        ${If} ${Errors}
            StrCpy $InstallFailureCode 1
            StrCpy $ServiceError "writing authorized user SID"
            Return
        ${EndIf}
    ${EndIf}
    System::Call 'advapi32::StartServiceW(p $ServiceHandle, i 0, p 0) i.r0 ?e'
    Pop $ServiceError
    ${If} $0 = 0
        Return
    ${EndIf}
    StrCpy $9 0
wait_running:
    Call QuerySandboxStatus
    ${If} $ServiceError <> 0
        Return
    ${EndIf}
    ${If} $ServiceStatus = 4 ; SERVICE_RUNNING
        Return
    ${EndIf}
    ${If} $ServiceStatus != 2 ; SERVICE_START_PENDING
        StrCpy $InstallFailureCode $ServiceWin32ExitCode
        ${If} $InstallFailureCode = 0
            StrCpy $InstallFailureCode 1062 ; ERROR_SERVICE_NOT_ACTIVE
        ${EndIf}
        StrCpy $ServiceError "SCM state $ServiceStatus, exit codes $ServiceWin32ExitCode/$ServiceSpecificExitCode"
        Return
    ${EndIf}
    ${If} $9 >= 120
        StrCpy $ServiceError 1460 ; ERROR_TIMEOUT
        Return
    ${EndIf}
    Sleep 250
    IntOp $9 $9 + 1
    Goto wait_running
FunctionEnd

Function CheckSandboxRegistration
    ; 在复制文件前检查服务名，避免覆盖现有注册预期加载的程序。
    System::Call 'advapi32::OpenSCManagerW(p 0, p 0, i 1) p.r0 ?e'
    Pop $ServiceError
    ${If} $0 == 0
        Return
    ${EndIf}
    System::Call 'advapi32::OpenServiceW(p r0, w "${SERVICE_NAME}", i 1) p.r1 ?e'
    Pop $ServiceError
    System::Call 'advapi32::CloseServiceHandle(p r0)'
    ${If} $1 != 0
        System::Call 'advapi32::CloseServiceHandle(p r1)'
        StrCpy $ServiceError 1073 ; ERROR_SERVICE_EXISTS
    ${ElseIf} $ServiceError = 1060 ; ERROR_SERVICE_DOES_NOT_EXIST
        StrCpy $ServiceError 0
    ${EndIf}
FunctionEnd

Function un.RemoveSandboxService
    System::Call 'advapi32::OpenSCManagerW(p 0, p 0, i 1) p.r0 ?e'
    Pop $ServiceError
    StrCpy $ScmHandle $0
    ${If} $ScmHandle == 0
        Return
    ${EndIf}
    ; SERVICE_QUERY_CONFIG 与停止和删除所需权限。缺失服务表示可以继续重试卸载。
    System::Call 'advapi32::OpenServiceW(p $ScmHandle, w "${SERVICE_NAME}", i 0x10025) p.r0 ?e'
    Pop $ServiceError
    StrCpy $ServiceHandle $0
    ${If} $ServiceHandle == 0
        ${If} $ServiceError = 1060 ; ERROR_SERVICE_DOES_NOT_EXIST
            StrCpy $ServiceError 0
        ${EndIf}
        Return
    ${EndIf}
    System::Call 'advapi32::QueryServiceConfigW(p $ServiceHandle, p 0, i 0, *i .r0) i.r1 ?e'
    Pop $ServiceError
    ${If} $ServiceError <> 122 ; ERROR_INSUFFICIENT_BUFFER
        Return
    ${EndIf}
    System::Alloc $0
    Pop $1
    System::Call 'advapi32::QueryServiceConfigW(p $ServiceHandle, p r1, i r0, *i .r2) i.r3 ?e'
    Pop $ServiceError
    ${If} $3 = 0
        System::Free $1
        Return
    ${EndIf}
    System::Call '*$1(i, i, i, p .r2)'
    System::Call 'kernel32::lstrcpynW(w .r3, p r2, i ${NSIS_MAX_STRLEN}) p'
    System::Free $1
    ; 只删除本安装器拥有的注册，遇到同名但路径不同的服务就保留文件并报告冲突。
    ${If} $3 != '$\"${SERVICE_EXE}$\" --service'
        StrCpy $ServiceError "the SCM service points to a different installation"
        Return
    ${EndIf}
    Call un.RemoveSandboxRegistration
FunctionEnd

Section "${PRODUCT_NAME}"
    Call ValidateInstallDirectory
    ${If} ${Errors}
        SetErrorLevel 1
        Quit
    ${EndIf}
    ${If} $PreviousInstall != ""
        Call RemovePreviousInstall
    ${EndIf}
    Call ValidateInstallDirectory
    ${If} ${Errors}
        SetErrorLevel 1
        Quit
    ${EndIf}
    Call CheckSandboxRegistration
    ${If} $ServiceError != 0
        MessageBox MB_ICONSTOP "Cannot claim the Codex Sandbox Service registration ($ServiceError)." /SD IDOK
        SetErrorLevel $ServiceError
        Abort
    ${EndIf}
    StrCpy $InstallFailureCode 1
    StrCpy $CreatedDesktopShortcut 0
    StrCpy $CreatedStartMenuShortcut 0
    ; 独占创建目录。若目标在最后一次检查后出现，不向它解包或回滚。
    System::Call 'kernel32::CreateDirectoryW(w "$INSTDIR", p 0) i.r0 ?e'
    Pop $1
    ${If} $0 = 0
        MessageBox MB_ICONSTOP "Cannot create the installation folder ($1)." /SD IDOK
        SetErrorLevel $1
        Quit
    ${EndIf}
    ClearErrors
    SetOutPath "$INSTDIR"
    IfErrors install_failed
    File /r "${PAYLOAD_DIR}\*"
    IfErrors install_failed
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    IfErrors install_failed
    Call CreateProductShortcuts
    IfErrors install_failed
    WriteRegDWORD HKLM "${UNINSTALL_KEY}" "CreatedDesktopShortcut" $CreatedDesktopShortcut
    WriteRegDWORD HKLM "${UNINSTALL_KEY}" "CreatedStartMenuShortcut" $CreatedStartMenuShortcut
    ${If} $InstallScope == "current"
        WriteRegStr HKLM "${UNINSTALL_KEY}" "ShortcutUserSid" "$DesktopSid"
    ${EndIf}
    WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayName" "${PRODUCT_NAME}"
    WriteRegStr HKLM "${UNINSTALL_KEY}" "Publisher" "${PRODUCT_PUBLISHER}"
    WriteRegStr HKLM "${UNINSTALL_KEY}" "URLInfoAbout" "${PRODUCT_URL}"
    WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayVersion" "${T3_VERSION}"
    WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\T3 Code Win7.exe"
    WriteRegStr HKLM "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKLM "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegDWORD HKLM "${UNINSTALL_KEY}" "NoModify" 1
    WriteRegDWORD HKLM "${UNINSTALL_KEY}" "NoRepair" 1
    IfErrors install_failed
    DetailPrint "Installing and starting Codex Sandbox Service..."
    StrCpy $InstallFailureCode 0
    Call InstallSandboxService
    ${If} $ServiceError != 0
        ; 静默安装从进程退出码取得首个 SCM 错误，回滚不覆盖这个诊断。
        ${If} $InstallFailureCode = 0
            StrCpy $InstallFailureCode $ServiceError
        ${EndIf}
        StrCpy $7 "Cannot install or start Codex Sandbox Service ($ServiceError)."
        DetailPrint "$7"
        ${If} $ServiceHandle != 0
            ; 此句柄仅在本次 CreateService 成功时存在，安装失败不能删除既有服务。
            Call RemoveSandboxRegistration
            System::Call 'advapi32::CloseServiceHandle(p $ServiceHandle)'
        ${Else}
            StrCpy $ServiceError 0
        ${EndIf}
        ${If} $ScmHandle != 0
            System::Call 'advapi32::CloseServiceHandle(p $ScmHandle)'
        ${EndIf}
        ${If} $ServiceError != 0
            ; 停止或删除失败时保留受保护的程序文件及卸载入口供管理员重试。
            MessageBox MB_ICONSTOP "$7 SCM rollback failed ($ServiceError). Use Uninstall to retry." /SD IDOK
            SetErrorLevel $InstallFailureCode
            Abort
        ${EndIf}
        MessageBox MB_ICONSTOP "$7" /SD IDOK
        Goto install_failed
    ${EndIf}
    System::Call 'advapi32::CloseServiceHandle(p $ServiceHandle)'
    System::Call 'advapi32::CloseServiceHandle(p $ScmHandle)'
    Goto installed

install_failed:
    SetOutPath "$TEMP"
    Call RemoveProductShortcuts
    DeleteRegKey HKLM "${UNINSTALL_KEY}"
    Delete "$INSTDIR\Uninstall.exe"
    ClearErrors
    !insertmacro RemovePayload install_cleanup_done
install_cleanup_done:
    RMDir "$INSTDIR"
    SetErrorLevel $InstallFailureCode
    Abort "${PRODUCT_NAME} installation failed."
installed:
SectionEnd

Function un.onInit
    SetShellVarContext all
    SetRegView 64
    Call un.ClaimSetupMutex
    ReadRegStr $0 HKLM "${UNINSTALL_KEY}" "InstallLocation"
    ${GetParent} "$INSTDIR" $1
    ${If} $INSTDIR != $0
    ${OrIf} $1 != "$PROGRAMFILES64"
        MessageBox MB_ICONSTOP "Run the registered ${PRODUCT_NAME} uninstaller from Control Panel." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
FunctionEnd

Section "Uninstall"
    Push "$INSTDIR"
    Call un.StopInstalledProcesses
    Pop $0
    ${If} $0 <> 0
        SetErrorLevel 1
        Quit
    ${EndIf}
    SetOutPath "$TEMP"
    DetailPrint "Stopping and removing Codex Sandbox Service..."
    Call un.RemoveSandboxService
    ${If} $ServiceHandle != 0
        System::Call 'advapi32::CloseServiceHandle(p $ServiceHandle)'
    ${EndIf}
    ${If} $ScmHandle != 0
        System::Call 'advapi32::CloseServiceHandle(p $ScmHandle)'
    ${EndIf}
    ${If} $ServiceError != 0
        MessageBox MB_ICONSTOP "Cannot stop or remove Codex Sandbox Service ($ServiceError)." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    ; 检查正在使用的应用文件，允许关闭窗口后重试卸载。
    ClearErrors
    Delete "$INSTDIR\T3 Code Win7.exe"
    IfErrors uninstall_failed
    !insertmacro RemovePayload uninstall_failed
    Delete "$INSTDIR\debug.log"
    IfErrors uninstall_failed
    ReadRegDWORD $CreatedDesktopShortcut HKLM "${UNINSTALL_KEY}" "CreatedDesktopShortcut"
    ClearErrors
    ReadRegDWORD $CreatedStartMenuShortcut HKLM "${UNINSTALL_KEY}" "CreatedStartMenuShortcut"
    ${If} ${Errors}
        StrCpy $CreatedStartMenuShortcut 1 ; Older installers always created the common Start Menu link.
    ${EndIf}
    ReadRegStr $R0 HKLM "${UNINSTALL_KEY}" "ShortcutUserSid"
    StrCpy $InstallScope "all"
    ${If} $R0 != ""
        Call un.ReadDesktopAccount
        StrCpy $InstallScope "current"
    ${EndIf}
    ${If} $R0 == ""
    ${OrIf} $R0 == $DesktopSid
        ClearErrors
        Call un.RemoveProductShortcuts
        IfErrors uninstall_failed
    ${Else}
        DetailPrint "Personal shortcuts can be removed while signed in as the original Windows account."
    ${EndIf}
    DeleteRegKey HKLM "${UNINSTALL_KEY}"
    Delete "$INSTDIR\Uninstall.exe"
    RMDir "$INSTDIR"
    !insertmacro RemoveEmptyBrowserFolders "$INSTDIR"
    Goto uninstalled

uninstall_failed:
    SetErrorLevel 1
    Abort "Close ${PRODUCT_NAME} and retry the uninstall."
uninstalled:
SectionEnd
