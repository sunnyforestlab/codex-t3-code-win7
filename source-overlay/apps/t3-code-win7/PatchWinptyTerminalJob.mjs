export function patchWinptyTerminalJob(source) {
  const inputUsesCrLf = source.includes('\r\n');
  if (inputUsesCrLf) source = source.replaceAll('\r\n', '\n');
  function replace(anchor, replacement) {
    if (source.split(anchor).length !== 2) {
      throw new Error('T3 winpty 进程回收补丁与固定适配器不匹配。');
    }
    source = source.replace(anchor, () => replacement);
  }

  const binding = "    closeHandle: kernel32.func('int CloseHandle(void *handle)'),";
  replace(binding, [
    binding,
    "    agentProcess: winpty.func('void *winpty_agent_process(void *wp)'),",
    "    setAgentBreakaway: winpty.func('void codex_winpty_config_set_agent_breakaway(void *cfg, int enabled)'),",
    "    currentProcess: kernel32.func('void *GetCurrentProcess(void)'),",
    "    isProcessInJob: kernel32.func('int IsProcessInJob(void *process, void *job, _Out_ int *inJob)'),",
    "    queryJob: kernel32.func('int QueryInformationJobObject(void *job, int infoClass, void *limits, uint32_t size, void *returnedSize)'),",
    "    createJob: kernel32.func('void *CreateJobObjectW(void *attributes, void *name)'),",
    "    setJob: kernel32.func('int SetInformationJobObject(void *job, int infoClass, void *limits, uint32_t size)'),",
    "    assignJob: kernel32.func('int AssignProcessToJobObject(void *job, void *process)'),",
  ].join('\n'));

  replace('class WinptyTerminal {', `// x64 的 JOBOBJECT_EXTENDED_LIMIT_INFORMATION 为 144 字节，LimitFlags 偏移为 16。
const JOB_LIMITS_CLASS = 9
const JOB_LIMITS_SIZE = 144
const JOB_FLAGS_OFFSET = 16
const JOB_BREAKAWAY_OK = 0x0800
const JOB_SILENT_BREAKAWAY_OK = 0x1000
const JOB_KILL_ON_CLOSE = 0x2000

function agentBreakawayRequired(api) {
  const inJob = [0]
  if (!api.isProcessInJob(api.currentProcess(), null, inJob)) {
    throw new Error('winpty: IsProcessInJob failed')
  }
  if (!inJob[0]) return false
  const limits = Buffer.alloc(JOB_LIMITS_SIZE)
  if (!api.queryJob(null, JOB_LIMITS_CLASS, limits, limits.length, null)) {
    throw new Error('winpty: QueryInformationJobObject failed')
  }
  // Win7 不支持嵌套 Job。只遵循外层明确允许的规则，随后立即进入专用 Job。
  const flags = limits.readUInt32LE(JOB_FLAGS_OFFSET)
  if (flags & JOB_SILENT_BREAKAWAY_OK) return false
  if (flags & JOB_BREAKAWAY_OK) return true
  throw new Error('winpty: enclosing Windows 7 Job does not permit a dedicated terminal Job')
}

function ownWinptyAgent(api, session) {
  const job = api.createJob(null, null)
  if (job === null) throw new Error('winpty: CreateJobObjectW failed')
  try {
    const limits = Buffer.alloc(JOB_LIMITS_SIZE)
    limits.writeUInt32LE(JOB_KILL_ON_CLOSE, JOB_FLAGS_OFFSET)
    if (!api.setJob(job, JOB_LIMITS_CLASS, limits, limits.length)) {
      throw new Error('winpty: SetInformationJobObject failed')
    }
    // 在 agent 启动 Shell 前绑定，使 Shell 和后代继承同一个独立的 Job。
    if (!api.assignJob(job, api.agentProcess(session))) {
      throw new Error('winpty: AssignProcessToJobObject failed')
    }
    return job
  } catch (error) {
    api.closeHandle(job)
    throw error
  }
}

class WinptyTerminal {`);
  replace('    this._exited = false', `    this._exited = false
    this._job = null
    this._processHandle = null`);
  replace('      const openErr = [null]', `      if (agentBreakawayRequired(api)) api.setAgentBreakaway(config, 1)
      const openErr = [null]`);
  replace('      const cmdline = [file, ...args]', `      this._job = ownWinptyAgent(api, this._wp)
      const cmdline = [file, ...args]`);
  const ioStart = `    } catch (error) {
      api.free(this._wp)
      this._wp = null
      throw error
    }

    // CONIN`;
  const ioEnd = '    }, EXIT_POLL_MS)';
  const ioBodyStart = source.indexOf(ioStart) + ioStart.length;
  const ioBody = source.slice(ioBodyStart, source.indexOf(ioEnd, ioBodyStart));
  const indentedIoBody = ioBody.split('\n').map((line) => line ? '  ' + line : line).join('\n');
  replace(ioStart + ioBody + ioEnd, '      // CONIN' + indentedIoBody + `      }, EXIT_POLL_MS)
    } catch (error) {
      this._closeSession()
      if (this._processHandle !== null) api.closeHandle(this._processHandle)
      this._processHandle = null
      this._input?.destroy()
      this._output?.destroy()
      throw error
    }`);
  replace(`  /** Close the winpty console, which terminates every process attached to it; the signal name is not mapped. */
  kill(_signal) {
    if (this._exited || this._wp === null) return
    this._api.free(this._wp)
    this._wp = null
  }`, `  kill(_signal) {
    if (!this._exited) this._closeSession()
  }

  _closeSession() {
    // 关闭此终端的 Job，回收已脱离隐藏控制台但仍属于该终端的后代。
    if (this._job !== null) {
      this._api.closeHandle(this._job)
      this._job = null
    }
    if (this._wp !== null) {
      this._api.free(this._wp)
      this._wp = null
    }
  }`);
  replace('    if (this._exited) return\n    const err = [null]', '    if (this._exited || this._wp === null) return\n    const err = [null]');
  replace('    if (this._wp !== null) { this._api.free(this._wp); this._wp = null }', '    this._closeSession()');
  return inputUsesCrLf ? source.replaceAll('\n', '\r\n') : source;
}
