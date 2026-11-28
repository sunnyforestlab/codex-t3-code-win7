!ifndef T3_INSTALLER_PROCESSES_NSH
!define T3_INSTALLER_PROCESSES_NSH

!include "LogicLib.nsh"

!macro T3InstallerProcessFunctions Prefix

; Push the verified installation root. Pop 0 on success or 1 if canceled or blocked.
Function ${Prefix}StopInstalledProcesses
    Exch $R0
    Push $R1
    Push $R2
    Push $R3
    Push $R4
    Push $R5
    Push $R6
    Push $R7
    Push $R8
    Push $R9

    StrCpy $R1 "$R0\T3 Code Win7.exe"
    StrCpy $R2 "$R0\resources\"
    StrCpy $R3 "$R0\resources\runtime\bin\codex-windows-sandbox-service.exe"
    StrCpy $R9 "$R0\T3 Code Launcher.exe"
    StrLen $R4 $R1
    StrLen $R5 $R2
    StrLen $R6 $R3
    StrCpy $R7 0
    Call ${Prefix}ScanInstalledProcesses
    Pop $R0
    ${If} $R0 = 1
        StrCpy $R0 1
        ${IfNot} ${Silent}
            MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "${PRODUCT_NAME} or one of its bundled tools is still running. Force it to close and continue? Unsaved work may be lost." /SD IDNO IDNO done
            Push $0
            StrCpy $0 0
stop_again:
            IntOp $0 $0 + 1
            StrCpy $R7 1
            Call ${Prefix}ScanInstalledProcesses
            Pop $R0
            ${If} $R0 = 0
                ; A child may have started while its parent was being stopped.
                StrCpy $R7 0
                Call ${Prefix}ScanInstalledProcesses
                Pop $R0
                ${If} $R0 = 1
                ${AndIf} $0 < 3
                    Goto stop_again
                ${EndIf}
            ${EndIf}
            Pop $0
            ${If} $R0 != 0
                MessageBox MB_OK|MB_ICONSTOP "Setup could not close every running ${PRODUCT_NAME} process. Close the app and its bundled tools, then retry." /SD IDOK
            ${EndIf}
        ${Else}
            DetailPrint "Close the running ${PRODUCT_NAME} processes before silent setup."
        ${EndIf}
    ${ElseIf} $R0 != 0
        MessageBox MB_OK|MB_ICONSTOP "Setup could not check for running ${PRODUCT_NAME} processes. Try again." /SD IDOK
    ${EndIf}
done:
    ${If} $R0 != 0
        StrCpy $R0 1
    ${EndIf}
    Pop $R9
    Pop $R8
    Pop $R7
    Pop $R6
    Pop $R5
    Pop $R4
    Pop $R3
    Pop $R2
    Pop $R1
    Exch $R0
FunctionEnd

; $R1-$R6 and $R9 contain path filters. $R7 is 0 to detect and 1 to terminate.
; Returns 0 for no remaining work, 1 for found, or 2 for API failure.
Function ${Prefix}ScanInstalledProcesses
    Push $0
    Push $1
    Push $2
    Push $3
    Push $4
    Push $5
    Push $6
    Push $7
    Push $8
    Push $9

    StrCpy $9 2
    System::Call 'kernel32::CreateToolhelp32Snapshot(i 0x2, i 0) p.r0'
    StrCmp $0 -1 scan_done
    ; The Unicode NSIS x86 stub uses the 556-byte PROCESSENTRY32W layout.
    System::Alloc 556
    Pop $1
    StrCmp $1 0 close_snapshot
    System::Call '*$1(i 556)'
    System::Call 'kernel32::Process32FirstW(p r0, p r1) i.r2 ?e'
    Pop $8

process_next:
    StrCmp $2 0 end_snapshot
    System::Call '*$1(i, i, i .r3)'
    StrCmp $3 0 next_process
    StrCpy $4 0x1000 ; PROCESS_QUERY_LIMITED_INFORMATION
    ${If} $R7 = 1
        StrCpy $4 0x101001 ; QUERY_LIMITED_INFORMATION | SYNCHRONIZE | TERMINATE
    ${EndIf}
    System::Call 'kernel32::OpenProcess(i r4, i 0, i r3) p.r5'
    StrCpy $6 1
    ${If} $5 = 0
    ${AndIf} $R7 = 1
        ; If it is a matching process, report inability to open it for termination.
        System::Call 'kernel32::OpenProcess(i 0x1000, i 0, i r3) p.r5'
        StrCpy $6 0
    ${EndIf}
    StrCmp $5 0 next_process
    StrCpy $7 ${NSIS_MAX_STRLEN}
    System::Call 'kernel32::QueryFullProcessImageNameW(p r5, i 0, w .r4, *i r7 r7) i.r8'
    StrCmp $8 0 close_process
    StrLen $7 $4

    System::Call 'kernel32::CompareStringOrdinal(w r4, i r7, w R1, i R4, i 1) i.r8'
    StrCmp $8 2 found_process
    System::Call 'kernel32::CompareStringOrdinal(w r4, i -1, w R9, i -1, i 1) i.r8'
    StrCmp $8 2 found_process
    IntCmp $7 $R5 close_process close_process
    System::Call 'kernel32::CompareStringOrdinal(w r4, i R5, w R2, i R5, i 1) i.r8'
    StrCmp $8 2 0 close_process
    System::Call 'kernel32::CompareStringOrdinal(w r4, i r7, w R3, i R6, i 1) i.r8'
    StrCmp $8 2 close_process ; Managed separately through the Service Control Manager.

found_process:
    ${If} $R7 = 0
        StrCpy $9 1
        Goto close_process_and_end
    ${EndIf}
    StrCmp $6 0 close_process_and_end
    ; Its image was queried through this same handle. A recycled PID cannot change the target.
    System::Call 'kernel32::TerminateProcess(p r5, i 1) i.r8'
    ; Also accepts a process that exited by itself after the image query.
    System::Call 'kernel32::WaitForSingleObject(p r5, i 5000) i.r8'
    StrCmp $8 0 close_process close_process_and_end

close_process:
    System::Call 'kernel32::CloseHandle(p r5)'
next_process:
    System::Call 'kernel32::Process32NextW(p r0, p r1) i.r2 ?e'
    Pop $8
    Goto process_next
end_snapshot:
    StrCmp $8 18 0 free_entry ; ERROR_NO_MORE_FILES
    StrCpy $9 0
    Goto free_entry
close_process_and_end:
    System::Call 'kernel32::CloseHandle(p r5)'
free_entry:
    System::Free $1
close_snapshot:
    System::Call 'kernel32::CloseHandle(p r0)'
scan_done:
    StrCpy $R8 $9
    Pop $9
    Pop $8
    Pop $7
    Pop $6
    Pop $5
    Pop $4
    Pop $3
    Pop $2
    Pop $1
    Pop $0
    Push $R8
FunctionEnd
!macroend

!endif
