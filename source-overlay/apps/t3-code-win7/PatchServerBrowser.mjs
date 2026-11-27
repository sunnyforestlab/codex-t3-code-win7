import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function replaceOnce(source, before, after) {
  if (source.split(before).length !== 2) throw new Error(`T3 浏览器补丁与锁定产物不符：${before.trim().split('\n')[0]}`);
  return source.replace(before, () => after);
}

function readPinned(file, sha256) {
  const source = readFileSync(file);
  if (createHash('sha256').update(source).digest('hex') !== sha256) {
    throw new Error(`T3 浏览器模块与锁定版本不符：${file}`);
  }
  return source.toString('utf8');
}

export function patchServerBrowser(scratch) {
  const serverFile = join(scratch, 'apps', 'server', 'dist', 'server-hANTJVk5.mjs');
  let server = readPinned(serverFile, '69f354758658832ecb7397a366a5c63294e9e173a91f02f6206790fb04de00f9');
  const importAnchor = 'import * as NodeOS from "node:os";';
  server = replaceOnce(server, importAnchor, `${importAnchor}
import { _n as endCdpQueue } from "./mcpResponsePayloads-Cd6Xm2kv.mjs";`);
  const previewAnchor = '// src/preview/PreviewBrowser.ts';
  server = replaceOnce(server, previewAnchor, String.raw`${previewAnchor}
const isWindows7BrowserHost = (platform) => platform === "win32" && /^6\.1(?:\.|$)/.test(NodeOS.release());`);

  // 首次使用时从发行目录读取完整 Chromium。Win7 无法运行上游下载的 157。
  const executable = 'const executable = gen(function* () {\n\t\tif (release === null)';
  server = replaceOnce(server, executable, `const executable = gen(function* () {
		if (isWindows7BrowserHost(platform) && arch === "x64" && options.release === void 0) {
			const root = path.join(path.dirname(process.execPath), "resources", "runtime", "chromium", "Chrome-bin");
			const browser = path.join(root, "chrome.exe");
			const library = path.join(root, "160.0.8166.0", "chrome.dll");
			const isFile = (file) => fs.stat(file).pipe(map((info) => info.type === "File"), orElseSucceed(() => false));
			if ((yield* isFile(browser)) && (yield* isFile(library))) return browser;
			return yield* new PreviewBrowserInstallError({ detail: "This Win7 build requires the bundled Chromium runtime." });
		}
		if (release === null)`);

  const closeBrowser = '\tyield* addFinalizer(() => disconnected ? void_ : post("Browser.close", {}).pipe(andThen(child.exitCode), timeout("2 seconds"), ignore));\n';
  server = replaceOnce(server, closeBrowser, '');
  const createBrowserContext = '\tconst { browserContextId } = yield* send("Target.createBrowserContext", {}, Struct({ browserContextId: String$1 }));';
  server = replaceOnce(server, createBrowserContext, `	yield* addFinalizer(() => {
		if (disconnected) return void_;
		if (!isWindows7BrowserHost(process.platform)) return post("Browser.close", {}).pipe(andThen(child.exitCode), timeout("2 seconds"), ignore);
		// 等关闭回复，让队列排空后结束命令管道，再等待 Chromium 退出。
		return send("Browser.close", {}, Ignored).pipe(timeout("1 second"), ignore, andThen(endCdpQueue(outgoing)), andThen(child.exitCode.pipe(timeout("2 seconds"))), ignore);
	});
${createBrowserContext}`);
  writeFileSync(serverFile, server);

  const playwrightFile = join(scratch, 'node_modules', 'playwright-core', 'lib', 'coreBundle.js');
  let playwright = readPinned(playwrightFile, '829521b67ed7be90c7d6d6098ff39f2241562d47e4ad7ccab13710924a56001d');
  const transportStart = playwright.indexOf('var init_pipeTransport2 = __esm({');
  const transportEnd = playwright.indexOf('// packages/playwright-core/src/server/transport.ts', transportStart);
  if (transportStart < 0 || transportEnd < 0) throw new Error('T3 浏览器管道入口与锁定产物不符。');
  let transport = playwright.slice(transportStart, transportEnd);
  const dispatch = '      _dispatch(buffer) {\n        let end = buffer.indexOf("\\0");';
  transport = replaceOnce(transport, dispatch, `      closeWriteAfterReply(id) {
        this._closeWriteReply = id;
      }
      _dispatchMessage(raw) {
        const closeId = this._closeWriteReply;
        if (!this.onmessage && closeId === void 0) return;
        const message = JSON.parse(raw);
        if (closeId !== void 0 && message.id === closeId) {
          this._closeWriteReply = void 0;
          // Chromium 160 在 Win7 上收到命令管道 EOF 后才退出。
          if (!message.error) this._pipeWrite.end();
        }
        this.onmessage?.call(null, message);
      }
${dispatch}`);
  transport = replaceOnce(transport, `        setImmediate(() => {
          if (this.onmessage)
            this.onmessage.call(null, JSON.parse(message));
        });`, '        setImmediate(() => this._dispatchMessage(message));');
  transport = replaceOnce(transport, `          setImmediate(() => {
            if (this.onmessage)
              this.onmessage.call(null, JSON.parse(message2));
          });`, '          setImmediate(() => this._dispatchMessage(message2));');
  playwright = playwright.slice(0, transportStart) + transport + playwright.slice(transportEnd);
  const closeMessage = '        const message = { method: "Browser.close", id: kBrowserCloseMessageId, params: {} };';
  playwright = replaceOnce(playwright, closeMessage, String.raw`${closeMessage}
        if (process.platform === "win32" && /^6\.1(?:\.|$)/.test(require("node:os").release())) {
          transport.closeWriteAfterReply?.(message.id);
        }`);
  writeFileSync(playwrightFile, playwright);
}
