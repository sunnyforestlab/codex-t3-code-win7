Unicode true
RequestExecutionLevel admin
; 分开压缩各文件，当前便携包解压后超过 2 GiB。
SetCompressor zlib
Name "T3 Code Win7"
OutFile "${OUTPUT_FILE}"
InstallDir "$PROGRAMFILES64\T3 Code Win7"
ManifestSupportedOS Win7
!include "LogicLib.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "FileFunc.nsh"
!include "nsDialogs.nsh"
!include "${REMOVE_LIST}"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\T3CodeWin7"
!define SERVICE_NAME "CodexSandboxService"
!define SERVICE_PARAMETERS "SYSTEM\CurrentControlSet\Services\${SERVICE_NAME}\Parameters"
!define SERVICE_EXE "$INSTDIR\resources\runtime\bin\codex-windows-sandbox-service.exe"

Var AuthorizedSid
Var SidInput
Var ScmHandle
Var ServiceHandle
Var ServiceError
Var ServiceStatus
Var ServiceWin32ExitCode
Var ServiceSpecificExitCode
Var InstallFailureCode
Var SetupMutex

Page custom ShowSandboxAuthorization SaveSandboxAuthorization
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

!macro ClaimSetupMutex Prefix
Function ${Prefix}ClaimSetupMutex
    ; 同一个产品的两次安装/卸载可以发生在不同登录会话。
    System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Global\T3CodeWin7Setup") p.r0 ?e'
    Pop $1
    StrCpy $SetupMutex $0
    ${If} $SetupMutex == 0
    ${OrIf} $1 = 183 ; ERROR_ALREADY_EXISTS
        MessageBox MB_ICONSTOP "Cannot open the T3 Code Win7 setup lock ($1). Close any other setup window and retry." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    ; Windows 会在安装器进程退出时关闭此句柄。
FunctionEnd
!macroend
!insertmacro ClaimSetupMutex ""
!insertmacro ClaimSetupMutex "un."

Function .onInit
    SetShellVarContext all
    SetRegView 64
    ; LocalSystem 加载的文件固定安装在受保护的 Program Files，覆盖命令行 /D。
    StrCpy $INSTDIR "$PROGRAMFILES64\T3 Code Win7"
    ${IfNot} ${RunningX64}
    ${OrIfNot} ${AtLeastWin7}
        MessageBox MB_ICONSTOP "T3 Code Win7 requires Windows 7 SP1 or later and an x64 system." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    ${If} ${IsWin7}
    ${AndIfNot} ${AtLeastServicePack} 1
        MessageBox MB_ICONSTOP "T3 Code Win7 requires Windows 7 Service Pack 1." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    Call ClaimSetupMutex
    ; GetFileAttributesW 也能发现指向不存在目标的重解析点，拒绝占用的安装路径。
    StrCpy $0 $INSTDIR
    System::Call 'kernel32::GetFileAttributesW(w r0) i.r1 ?e'
    Pop $2
    ${If} $1 != -1
        Goto existing
    ${EndIf}
    ${If} $2 != 2 ; ERROR_FILE_NOT_FOUND
        MessageBox MB_ICONSTOP "Cannot check the installation directory ($2)." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
    IfFileExists "$SMPROGRAMS\T3 Code Win7.lnk" existing
    ReadRegStr $0 HKLM "${UNINSTALL_KEY}" "UninstallString"
    StrCmp $0 "" available
existing:
    MessageBox MB_ICONSTOP "Uninstall the current copy of T3 Code Win7 before installing." /SD IDOK
    SetErrorLevel 1
    Abort
available:
    ${GetParameters} $0
    ${GetOptions} $0 "/SANDBOXUSERSID=" $AuthorizedSid
    Call ValidateSandboxAuthorization
    ${If} ${Errors}
        MessageBox MB_ICONSTOP "Enter a Windows user SID as shown by whoami /user." /SD IDOK
        SetErrorLevel 1
        Abort
    ${EndIf}
FunctionEnd

Function ShowSandboxAuthorization
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
        Abort
    ${EndIf}
    ${NSD_CreateLabel} 0 0 100% 42u "Authorize one Windows user to use the Codex sandbox service. In that user's session, run whoami /user and copy the SID below. Leave this field blank to install the service with no authorized user."
    Pop $0
    ${NSD_CreateText} 0 49u 100% 14u "$AuthorizedSid"
    Pop $SidInput
    nsDialogs::Show
FunctionEnd

Function SaveSandboxAuthorization
    ${NSD_GetText} $SidInput $AuthorizedSid
    Call ValidateSandboxAuthorization
    ${If} ${Errors}
        MessageBox MB_ICONSTOP "Enter a Windows user SID as shown by whoami /user."
        Abort
    ${EndIf}
FunctionEnd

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

Section "T3 Code Win7"
    Call CheckSandboxRegistration
    ${If} $ServiceError != 0
        MessageBox MB_ICONSTOP "Cannot claim the Codex Sandbox Service registration ($ServiceError)." /SD IDOK
        SetErrorLevel $ServiceError
        Abort
    ${EndIf}
    StrCpy $InstallFailureCode 1
    ClearErrors
    SetOutPath "$INSTDIR"
    IfErrors install_failed
    File /r "${PAYLOAD_DIR}\*"
    IfErrors install_failed
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    IfErrors install_failed
    ; 开始菜单沿用便携启动脚本，保留随包工具、分离的用户数据及关闭更新。
    CreateShortcut "$SMPROGRAMS\T3 Code Win7.lnk" "$SYSDIR\cmd.exe" '/d /c ""$INSTDIR\Launch.cmd""' "$INSTDIR\T3 Code Win7.exe" 0 SW_SHOWMINIMIZED
    IfErrors install_failed
    WriteRegStr HKLM "${UNINSTALL_KEY}" "DisplayName" "T3 Code Win7"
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
    Delete "$SMPROGRAMS\T3 Code Win7.lnk"
    DeleteRegKey HKLM "${UNINSTALL_KEY}"
    Delete "$INSTDIR\Uninstall.exe"
    ClearErrors
    !insertmacro RemovePayload install_cleanup_done
install_cleanup_done:
    RMDir "$INSTDIR"
    SetErrorLevel $InstallFailureCode
    Abort "T3 Code Win7 installation failed."
installed:
SectionEnd

Function un.onInit
    SetShellVarContext all
    SetRegView 64
    StrCpy $INSTDIR "$PROGRAMFILES64\T3 Code Win7"
    Call un.ClaimSetupMutex
FunctionEnd

Section "Uninstall"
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
    Delete "$SMPROGRAMS\T3 Code Win7.lnk"
    DeleteRegKey HKLM "${UNINSTALL_KEY}"
    Delete "$INSTDIR\Uninstall.exe"
    RMDir "$INSTDIR"
    Goto uninstalled

uninstall_failed:
    SetErrorLevel 1
    Abort "Close T3 Code Win7 and retry the uninstall."
uninstalled:
SectionEnd
