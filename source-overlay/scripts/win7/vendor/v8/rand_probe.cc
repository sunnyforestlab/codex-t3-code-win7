#include <windows.h>
#include <cstddef>
#include <cstring>

namespace partition_alloc::internal::base {
void RandBytes(void*, size_t);
}

DWORD WINAPI Generate(LPVOID) {
  unsigned char first[4096] = {};
  unsigned char second[4096] = {};
  partition_alloc::internal::base::RandBytes(first, sizeof(first));
  partition_alloc::internal::base::RandBytes(second, sizeof(second));
  return std::memcmp(first, second, sizeof(first)) == 0 ? 1 : 0;
}

int main() {
  // 零长调用不要求有效输出地址；并发调用通过句柄完成事件同步，不依赖固定等待。
  partition_alloc::internal::base::RandBytes(nullptr, 0);
  HANDLE workers[8] = {};
  for (auto& worker : workers) {
    worker = CreateThread(nullptr, 0, Generate, nullptr, 0, nullptr);
    if (worker == nullptr) return 2;
  }
  if (WaitForMultipleObjects(8, workers, TRUE, INFINITE) != WAIT_OBJECT_0) return 3;
  int outcome = 0;
  for (auto worker : workers) {
    DWORD code = 1;
    if (!GetExitCodeThread(worker, &code) || code != 0) outcome = 4;
    CloseHandle(worker);
  }
  return outcome;
}
