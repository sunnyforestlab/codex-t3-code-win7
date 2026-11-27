#include <windows.h>
#include <intrin.h>
#include <cstddef>

extern "C" __declspec(dllimport) BOOLEAN WINAPI SystemFunction036(PVOID, ULONG);
#pragma comment(lib, "advapi32.lib")

namespace partition_alloc::internal::base {

void RandBytes(void* output, size_t output_length) {
  // 只替换 Win7 归档中的这一对象；沿用 DSH 的系统 CSPRNG 与分块边界。
  // 不使用可预测的种子、不把失败当成功，也不改 V8 沙箱或指针压缩配置。
  auto* bytes = static_cast<unsigned char*>(output);
  while (output_length != 0) {
    ULONG chunk = output_length > 0x10000000 ? 0x10000000 : static_cast<ULONG>(output_length);
    if (!SystemFunction036(bytes, chunk)) {
      // 分配器在 main 前就会取随机数；失败必须立即终止，不能继续使用弱字节。
      TerminateProcess(GetCurrentProcess(), ERROR_GEN_FAILURE);
      __fastfail(FAST_FAIL_FATAL_APP_EXIT);
    }
    bytes += chunk;
    output_length -= chunk;
  }
}

}
