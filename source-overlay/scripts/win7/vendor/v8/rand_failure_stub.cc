#include <windows.h>

static BOOLEAN WINAPI FailRandom(PVOID, ULONG) { return FALSE; }

// 只链接到失败注入测试程序，绝不放入交付的 V8 归档。
extern "C" {
BOOLEAN (WINAPI* __imp_SystemFunction036)(PVOID, ULONG) = FailRandom;
}
