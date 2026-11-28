#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0601
#include <windows.h>
#include <shellapi.h>

static WCHAR installationDirectory[MAX_PATH];
static WCHAR desktopExecutable[MAX_PATH];
static WCHAR commandLine[32767];
static const WCHAR desktopName[] = L"T3 Code Win7.exe";
static STARTUPINFOW startup;
static PROCESS_INFORMATION process;

static DWORD holdSystemAwake(const WCHAR *argument)
{
    DWORD pid = 0;
    while (*argument) {
        if (*argument < L'0' || *argument > L'9') {
            return ERROR_INVALID_PARAMETER;
        }
        DWORD digit = (DWORD)(*argument++ - L'0');
        if (pid > (MAXDWORD - digit) / 10) {
            return ERROR_INVALID_PARAMETER;
        }
        pid = pid * 10 + digit;
    }
    if (!pid || pid == GetCurrentProcessId()) {
        return ERROR_INVALID_PARAMETER;
    }

    HANDLE server = OpenProcess(SYNCHRONIZE, FALSE, pid);
    if (!server) {
        return GetLastError();
    }
    // Execution state belongs to the calling thread and is released when that thread exits.
    const EXECUTION_STATE previous = SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED);
    DWORD result = ERROR_GEN_FAILURE;
    if (previous) {
        result = WaitForSingleObject(server, INFINITE) == WAIT_OBJECT_0 ? ERROR_SUCCESS : GetLastError();
        SetThreadExecutionState(ES_CONTINUOUS);
    }
    CloseHandle(server);
    return result;
}

static void launchFailed(void)
{
    MessageBoxW(NULL, L"Codex T3 Win 7 could not start.", L"Codex T3 Win 7", MB_OK | MB_ICONERROR);
    ExitProcess(1);
}

void WINAPI LaunchDesktop(void)
{
    int argc;
    WCHAR **argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (argv) {
        if (argc > 1 && !lstrcmpW(argv[1], L"--keep-awake")) {
            const DWORD result = argc == 3 ? holdSystemAwake(argv[2]) : ERROR_INVALID_PARAMETER;
            LocalFree(argv);
            ExitProcess(result);
        }
        LocalFree(argv);
    }

    DWORD length = GetModuleFileNameW(NULL, installationDirectory, ARRAYSIZE(installationDirectory));
    if (!length || length >= ARRAYSIZE(installationDirectory)) {
        launchFailed();
    }
    while (length > 0 && installationDirectory[length - 1] != L'\\') {
        --length;
    }
    if (!length) {
        launchFailed();
    }
    installationDirectory[length] = L'\0';

    if (length + ARRAYSIZE(desktopName) > ARRAYSIZE(desktopExecutable)) {
        launchFailed();
    }
    lstrcpyW(desktopExecutable, installationDirectory);
    lstrcpyW(desktopExecutable + length, desktopName);

    // Replace argv[0] and preserve every remaining argument as supplied by Windows.
    const WCHAR *arguments = GetCommandLineW();
    if (*arguments == L'"') {
        for (++arguments; *arguments && *arguments != L'"'; ++arguments) {}
        if (*arguments == L'"') ++arguments;
    } else {
        while (*arguments && *arguments != L' ' && *arguments != L'\t') ++arguments;
    }
    const size_t executableLength = (size_t)lstrlenW(desktopExecutable);
    if (executableLength + (size_t)lstrlenW(arguments) + 3 > ARRAYSIZE(commandLine)) {
        launchFailed();
    }
    commandLine[0] = L'"';
    lstrcpyW(commandLine + 1, desktopExecutable);
    commandLine[executableLength + 1] = L'"';
    lstrcpyW(commandLine + executableLength + 2, arguments);

    startup.cb = sizeof(startup);
    if (!CreateProcessW(desktopExecutable, commandLine, NULL, NULL, FALSE, CREATE_NO_WINDOW,
                        NULL, installationDirectory, &startup, &process)) {
        launchFailed();
    }
    CloseHandle(process.hThread);
    CloseHandle(process.hProcess);
    ExitProcess(0);
}
