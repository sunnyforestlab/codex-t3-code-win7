import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pickerChannel = 't3-win7:composer-attachment-picker';

function replace(source, before, after) {
  if (source.split(before).length !== 2) throw new Error('T3 attachment picker patch does not match the pinned release.');
  return source.replace(before, () => after);
}

function patchFile(path, edit) {
  writeFileSync(path, edit(readFileSync(path, 'utf8')));
}

// This function runs in the packaged Electron main process.
function installAttachmentPicker(electron, fs, path, resolveMimeType, channel, stateDir) {
  const maximumFileBytes = 50 * 1024 * 1024;
  const maximumSelections = 100;
  const statePath = path.join(stateDir, 'composer-attachment-directory.json');
  const selections = new WeakMap();
  let pickerOpen = false;

  async function validDirectory(value) {
    if (typeof value !== 'string' || !path.isAbsolute(value)) return undefined;
    const stat = await fs.stat(value).catch(() => null);
    return stat?.isDirectory() ? value : undefined;
  }

  async function defaultDirectory(workspace) {
    let remembered;
    try { remembered = JSON.parse(await fs.readFile(statePath, 'utf8')); } catch { /* A missing preference is normal. */ }
    const rememberedDirectory = await validDirectory(remembered);
    if (rememberedDirectory) return rememberedDirectory;
    if (workspace && typeof workspace.environmentId === 'string' && workspace.environmentId) {
      const hostId = await fs.readFile(path.join(stateDir, 'environment-id'), 'utf8').catch(() => '');
      if (workspace.environmentId === hostId.trim()) {
        const directory = await validDirectory(workspace.workingDirectory) ?? await validDirectory(workspace.projectDirectory);
        if (directory) return directory;
      }
    }
    return validDirectory(electron.app.getPath('documents'));
  }

  async function remember(directory) {
    const temporaryPath = statePath + '.tmp';
    try {
      await fs.mkdir(stateDir, { recursive: true });
      await fs.writeFile(temporaryPath, JSON.stringify(directory), 'utf8');
      await fs.rename(temporaryPath, statePath);
    } catch {
      await fs.rm(temporaryPath, { force: true }).catch(() => {});
    }
  }

  electron.ipcMain.handle(channel, async (event, action, value) => {
    const frame = event.senderFrame;
    if (!frame || frame !== event.sender.mainFrame) return null;
    let page;
    try { page = new URL(frame.url); } catch { return null; }
    if (page.protocol !== 't3code:' || page.host !== 'app') return null;

    if (action === 'pick') {
      const owner = electron.BrowserWindow.fromWebContents(event.sender);
      if (!owner || pickerOpen || selections.get(event.sender)?.reading) return null;
      selections.delete(event.sender);
      pickerOpen = true;
      try {
        const result = await electron.dialog.showOpenDialog(owner, {
          defaultPath: await defaultDirectory(value), properties: ['openFile', 'multiSelections'],
        });
        if (result.canceled || result.filePaths.length === 0) return null;
        await remember(path.dirname(result.filePaths[0]));
        const remaining = result.filePaths.slice(0, maximumSelections);
        selections.set(event.sender, { frame, remaining, reading: false });
        return { count: remaining.length, overflow: result.filePaths.length > maximumSelections };
      } finally {
        pickerOpen = false;
      }
    }

    if (action !== 'read') return null;
    const selection = selections.get(event.sender);
    if (!selection || selection.frame !== frame || selection.reading || selection.remaining.length === 0) return null;
    const selectedPath = selection.remaining.shift();
    selection.reading = true;
    let handle;
    try {
      handle = await fs.open(selectedPath, 'r');
      const stat = await handle.stat();
      const name = path.basename(selectedPath);
      if (!stat.isFile()) return { error: 'unreadable', name };
      if (stat.size > maximumFileBytes) return { error: 'tooLarge', name };
      const bytes = Buffer.allocUnsafe(stat.size);
      let offset = 0;
      while (offset < bytes.length) {
        const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
        if (bytesRead === 0) break;
        offset += bytesRead;
      }
      return { bytes: new Uint8Array(bytes.subarray(0, offset)), name,
        type: resolveMimeType(selectedPath), lastModified: stat.mtimeMs };
    } catch {
      return { error: 'unreadable', name: path.basename(selectedPath) };
    } finally {
      await handle?.close().catch(() => {});
      selection.reading = false;
      if (selection.remaining.length === 0) selections.delete(event.sender);
    }
  });
}

export function patchAttachmentPickerDesktop(scratch) {
  const directory = join(scratch, 'apps/desktop/dist-electron');
  const channel = JSON.stringify(pickerChannel);
  patchFile(join(directory, 'preload.cjs'), (source) => source + '\n' +
    `if (process.platform === "win32") electron.contextBridge.exposeInMainWorld("t3Win7AttachmentPicker", {\n` +
    `  pick: (workspace) => electron.ipcRenderer.invoke(${channel}, "pick", workspace),\n` +
    `  read: () => electron.ipcRenderer.invoke(${channel}, "read"),\n` +
    '});\n');

  patchFile(join(directory, 'main.cjs'), (source) => {
    const startup = '\tyield* logStartupInfo("app ready");';
    return replace(source, startup, startup + '\n' +
      '\tif (process.platform === "win32") (' + installAttachmentPicker.toString() +
      `)(electron, node_fs_promises, node_path, (filePath) => getOrElse(getType(filePath), () => ""), ${channel}, environment.stateDir);`);
  });
}

const nativePicker = `function T3Win7AttachmentPicker({addComposerAttachments, focusComposer, workspace}) {
  const input = (0,Z.useRef)(null);
  const pending = (0,Z.useRef)(false);
  const translate = useT3Win7Locale();
  async function choose() {
    const picker = window.t3Win7AttachmentPicker;
    if (!picker) { input.current?.click(); return; }
    if (pending.current) return;
    pending.current = true;
    const attachmentInput = input.current;
    const errors = [];
    try {
      const selected = await picker.pick(workspace);
      if (!selected) return;
      if (selected.overflow) errors.push(translate("You can attach up to 100 files per message."));
      const files = [];
      for (let index = 0; index < selected.count; index += 1) {
        const file = await picker.read();
        if (!file) break;
        if (file.error) {
          errors.push(file.name + " — " + translate(file.error === "tooLarge" ? "File exceeds 50 MB." : "File could not be read."));
        } else if (input.current === attachmentInput) {
          files.push(new File([file.bytes], file.name, {type: file.type, lastModified: file.lastModified}));
        }
      }
      if (input.current === attachmentInput && files.length > 0 && !await addComposerAttachments(files)) focusComposer();
    } catch {
      errors.push(translate("Could not open the attachment picker."));
    } finally {
      pending.current = false;
      if (input.current === attachmentInput && errors.length > 0) Ml.add({type:"error", title:errors.join("\\n")});
    }
  }
  return (0,$.jsxs)($.Fragment,{children:[
    (0,$.jsx)("input",{ref:input,type:"file",multiple:true,className:"hidden",onChange:e=>{
      const files=Array.from(e.currentTarget.files??[]);
      e.currentTarget.value="";
      addComposerAttachments(files).then(inserted=>{if (!inserted) focusComposer();});
    }}),
    (0,$.jsxs)(kr,{children:[
      (0,$.jsx)(We,{render:(0,$.jsx)(fr,{type:"button",variant:"ghost",size:"icon-sm",onPointerDown:EI,onClick:choose,
        "aria-label":translate("Attach files")}),children:(0,$.jsx)(Y,{className:"translate-y-px"})}),
      (0,$.jsx)(Cr,{children:translate("Attach files")})
    ]})
  ]});
}`;

export function patchAttachmentPickerWeb(scratch) {
  const assets = join(scratch, 'apps/server/dist/client/assets');
  patchFile(join(assets, '_chat-DP8lnLFE.js'), (source) => {
    const picker = source.match(/function TI\(e\)\{[^]*?(?=function EI\(e\)\{return e\.preventDefault\(\)\})/u)?.[0];
    if (!picker) throw new Error('Original T3 composer attachment picker is missing.');
    source = replace(source, picker, nativePicker);
    source = replace(source, 'gitCwd:Y,pullRequestProjectId:ae', 'gitCwd:Y,attachmentWorkspace:t3Win7AttachmentWorkspace,pullRequestProjectId:ae');
    source = replace(source, 'function VW(e){let t=(0,Q.c)(759)', 'function VW(e){let t=(0,Q.c)(760)');
    source = replace(source, 't[601]!==ll?(z_=Pu?', 't[601]!==ll||t[759]!==go?(z_=Pu?');
    source = replace(source, 't[601]=ll,t[602]=z_', 't[601]=ll,t[759]=go,t[602]=z_');
    source = replace(source, 'gitCwd:No,pullRequestProjectId:Uo?', 'gitCwd:No,attachmentWorkspace:Pa&&!go?{environmentId:Pa.environmentId,workingDirectory:No,projectDirectory:Pa.workspaceRoot}:null,pullRequestProjectId:Uo?');
    return replace(source,
      'let Uu=Hu,Wu;t[915]!==Kl||t[916]!==Ae||t[917]!==to?(Wu=to?(0,$.jsx)(TI,{addComposerAttachments:Kl,focusComposer:Ae}):null,t[915]=Kl,t[916]=Ae,t[917]=to,t[918]=Wu):Wu=t[918];',
      'let Uu=Hu,Wu=to?(0,$.jsx)(T3Win7AttachmentPicker,{addComposerAttachments:Kl,focusComposer:Ae,workspace:t3Win7AttachmentWorkspace},JSON.stringify([r,h,t3Win7AttachmentWorkspace])):null;');
  });

  const translations = {
    't3-win7:You can attach up to 100 files per message.': '每条消息最多可附加 100 个文件。',
    't3-win7:File exceeds 50 MB.': '文件超过 50 MB。',
    't3-win7:File could not be read.': '无法读取文件。',
    't3-win7:Could not open the attachment picker.': '无法打开附件选择器。',
  };
  patchFile(join(assets, 'zh-P9d3p48U.js'), (source) => replace(source, ';export{', ';Object.assign(T,' + JSON.stringify(translations) + ');export{'));
}
