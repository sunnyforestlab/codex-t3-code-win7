import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const bundle = (text) => text.replaceAll('§', String.fromCharCode(96));

function replaceOnce(text, before, after) {
  const matches = typeof before === 'string' ? text.split(before).length - 1 : [...text.matchAll(before)].length;
  if (matches !== 1) throw new Error('T3 Codex approval patch anchor mismatch (' + matches + '): ' + String(before).slice(0, 120));
  return text.replace(before, () => after);
}

const strings = {
  'Waiting for you': '等你处理',
  'Allow this command': '允许运行命令',
  'Allow this command for this session': '本会话内允许运行此命令',
  'Allow this terminal input': '允许输入到终端',
  'Allow this file change': '允许本次文件修改',
  'Allow these files for this session': '本会话内允许修改这些文件',
  'Grant for this turn': '授权至本回合结束',
  'Grant for this session': '授权至本会话结束',
  'Cancel turn': '取消回合',
  'Once or for this session, as selected.': '仅本次操作，或按所选选项授权至会话结束。',
  'Grant lasts until the end of the selected turn or session.': '按所选选项授权至本回合或本会话结束。',
  'Applies to this action only.': '仅限本次操作。',
  'Codex approval expired when the original request closed.': '原审批请求已关闭，授权已过期。',
  'Provider session failed before this runtime request was resolved.': '运行服务故障，原审批已过期。',
  'Provider session was closed before this runtime request was resolved.': '运行服务已关闭，原审批已过期。',
  'The server restarted before this runtime request was resolved.': '本地服务已重启，原审批已过期。',
  'The server shut down before this runtime request was resolved.': '本地服务已关闭，原审批已过期。',
};

export function patchCodexApprovals(scratch) {
  const dir = join(scratch, 'apps', 'server', 'dist');
  const assets = join(dir, 'client', 'assets');
  const serverPath = join(dir, 'server-hANTJVk5.mjs');
  const runtimePath = join(dir, 'runtimeLayer-CMUqXtti.mjs');
  const timelinePath = join(assets, 'useTimelineFollow-LhvEtkdi.js');
  const sidebarPath = join(assets, 'main-fgzYaqEM.js');
  const localePath = join(assets, 'zh-P9d3p48U.js');

  let server = readFileSync(serverPath, 'utf8');
  let runtime = readFileSync(runtimePath, 'utf8');
  let timeline = readFileSync(timelinePath, 'utf8');
  let sidebar = readFileSync(sidebarPath, 'utf8');
  const locale = readFileSync(localePath, 'utf8');
  const handlerText = readFileSync(new URL('./CodexApprovalHandlers.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n').trimEnd();
  server = replaceOnce(server,
    /\t\t\tyield\* client\.handleServerRequest\("item\/commandExecution\/requestApproval",[\s\S]+?(?=\n\t\t\tconst t3Win7McpNativeRequests = new Map\(\);)/g,
    handlerText);
  const readDecision = 'yield* succeed$3(pending.decision, requestInput.decision);';
  server = replaceOnce(server, readDecision,
    'if (pending.allowedDecisions && (pending.threadId !== requestInput.threadId || pending.providerTurnId !== requestInput.providerTurnId || !pending.allowedDecisions.has(requestInput.decision))) return yield* new ProviderAdapterRuntimeRequestResponseError({ driver: CODEX_PROVIDER, requestId: requestInput.requestId, cause: toProtocolError("The decision does not match this Codex approval.") });\n\t\t\t\t\tif (!(yield* succeed$3(pending.decision, requestInput.decision))) return yield* new ProviderAdapterRuntimeRequestResponseError({ driver: CODEX_PROVIDER, requestId: requestInput.requestId, cause: toProtocolError("This Codex approval is already closed.") });');
  runtime = replaceOnce(runtime, 'yield* session.value.respondToRuntimeRequest({\n\t\t\trequestId: input.requestId,',
    'yield* session.value.respondToRuntimeRequest({\n\t\t\tthreadId: input.threadId,\n\t\t\tproviderTurnId: request.providerTurnId,\n\t\t\trequestId: input.requestId,');
  runtime = replaceOnce(runtime, 'const CommandExecutionRequestApprovalParams = Struct({\n',
    'const CommandExecutionRequestApprovalParams = Struct({\n\tavailableDecisions: optionalKey(Union([ArraySchema(Json), Null])),\n');
  runtime = replaceOnce(runtime, '\t\tconst approvalTurnItem = context.item;\n\t\tconst resolvedNodeStatus',
    '\t\tconst approvalTurnItem = context.item;\n\t\tif (approvalTurnItem?.type === "approval_request" && approvalTurnItem.options?.some((option) => option.warning === "t3-win7-mcp-elicitation")) return yield* new OrchestratorDispatchError({ commandId: command.commandId, commandType: command.type, cause: "Respond through the MCP approval card." });\n\t\tif (approvalTurnItem?.type === "approval_request" && approvalTurnItem.appName === "Codex" && approvalTurnItem.options && !approvalTurnItem.options.some((option) => option.decision === command.decision)) return yield* new OrchestratorDispatchError({ commandId: command.commandId, commandType: command.type, cause: "This Codex approval does not offer that decision." });\n\t\tconst resolvedNodeStatus');
  runtime = replaceOnce(runtime, '\t\t\t\t\t\t...turnItem,\n\t\t\t\t\t\tstatus: input.reason === "runtime_error" ? "failed" : "cancelled",',
    '\t\t\t\t\t\t...turnItem,\n\t\t\t\t\t\t...(turnItem.type === "approval_request" && input.entry.runtime.driver === "codex" ? { options: [], reason } : {}),\n\t\t\t\t\t\tstatus: input.reason === "runtime_error" ? "failed" : "cancelled",');
  const reconciledRequests = '\t\tfor (const request of requests) events.push({';
  runtime = replaceOnce(runtime, reconciledRequests,
    '\t\tconst lostApprovalIds = new Set(requests.map((request) => request.id));\n' +
    '\t\tconst lostRequestReason = `The server ${trigger === "startup" ? "restarted" : "shut down"} before this runtime request was resolved.`;\n' +
    reconciledRequests);
  runtime = replaceOnce(runtime, 'reason: `The server ${trigger === "startup" ? "restarted" : "shut down"} before this runtime request was resolved.`',
    'reason: lostRequestReason');
  runtime = replaceOnce(runtime, 'payload: cancelledItem(item, now$1)\n\t\t\t\t});\n\t\t\t}\n\t\t\tif (run.status === "queued" || unsentResumeRunIds.includes(run.id)) continue;',
    'payload: item.type === "approval_request" && lostApprovalIds.has(item.requestId) && (item.appName === "Codex" || item.options?.some((option) => option.warning === "t3-win7-mcp-elicitation"))\n' +
    '\t\t\t\t\t\t? { ...cancelledItem(item, now$1), options: [], reason: lostRequestReason }\n' +
    '\t\t\t\t\t\t: cancelledItem(item, now$1)\n\t\t\t\t});\n\t\t\t}\n\t\t\tif (run.status === "queued" || unsentResumeRunIds.includes(run.id)) continue;');

  timeline = replaceOnce(timeline, bundle('"data-v2-item-type":§approval_request§,wrapLabel:!0,icon:c,label:u,children:_}'),
    bundle('"data-v2-item-type":§approval_request§,"data-t3-win7-approval-id":n.requestId,tabIndex:-1,wrapLabel:!0,icon:c,label:u,children:_}'));
  const cardStart = 'let v;return t[25]!==approvalLabel||t[26]!==c||t[27]!==u||t[28]!==_?(v=';
  timeline = replaceOnce(timeline, cardStart, 'return ');
  timeline = replaceOnce(timeline, '),t[25]=approvalLabel,t[26]=c,t[27]=u,t[28]=_,t[29]=v):v=t[29],v});function bp',
    ')});function bp');
  timeline = replaceOnce(timeline, 'children:n.appName}):null,t[5]=n.appName,t[6]=d)',
    'children:[n.appName,n.appName==="Codex"&&" · ",n.appName==="Codex"&&T3Win7LocaleText(n.options?.some(o=>o.label==="Grant for this turn")?"Grant lasts until the end of the selected turn or session.":n.options?.some(o=>o.decision==="acceptForSession")?"Once or for this session, as selected.":"Applies to this action only.")]}):null,t[5]=n.appName,t[6]=d)');
  timeline = replaceOnce(timeline, 't[5]===n.appName?d=t[6]:(',
    't[5]===n.appName&&n.appName!=="Codex"?d=t[6]:(');
  const focusAnchor = 'let zn=Ne.filter(Rn),Bn=Jb(xe),Vn,Hn;';
  timeline = replaceOnce(timeline, focusAnchor,
    focusAnchor + 'useT3Win7ApprovalFocus(z,J,D,X,Ne.filter(Nn));');
  timeline += '\n' + readFileSync(new URL('./CodexApprovalFocus.js', import.meta.url), 'utf8');

  const oldStatus = bundle('label:§Approval§,icon:§approval§');
  sidebar = replaceOnce(sidebar, oldStatus, 'label:"Waiting for you",icon:"approval"');
  sidebar = replaceOnce(sidebar, bundle('className:J(Oe?§pointer-events-auto§:§pointer-events-none group-has-[:focus-visible]/sidebar-status-slot'),
    bundle('className:J(Oe||ye==="approval"?§pointer-events-auto§:§pointer-events-none group-has-[:focus-visible]/sidebar-status-slot'));
  for (const size of [3, 4]) {
    const className = size === 3 ? 'inline-flex items-center gap-1 text-xs font-medium' : 'inline-flex items-center gap-1 font-medium';
    const icon = '(0,Z.jsx)(OV,{icon:De.icon,className:§size-' + size + '§})';
    const original = '(0,Z.jsxs)(§span§,{className:J(§' + className + '§,De.className),children:[' + icon + ',T3Win7LocaleText(De.label)';
    const button = '(0,Z.jsxs)("button",{type:"button",onKeyDown:e=>{if(e.key==="Enter"||e.key===" ")e.stopPropagation();},onClick:e=>{e.stopPropagation();window.__t3Win7ApprovalJump={key:k,expires:Date.now()+8000};h(O);window.dispatchEvent(new Event("t3-win7-approval-jump"));},className:J("cursor-pointer rounded-sm px-0.5 hover:underline focus-visible:ring-2 focus-visible:ring-ring","' + className + '",De.className),children:[' + icon + ',T3Win7LocaleText(De.label)]}):';
    sidebar = replaceOnce(sidebar, bundle(original), 'ye==="approval"?' + bundle(button + original));
  }
  const index = locale.lastIndexOf('export{');
  if (index < 0) throw new Error('T3 Codex approval locale export missing');
  writeFileSync(serverPath, server);
  writeFileSync(runtimePath, runtime);
  writeFileSync(timelinePath, timeline);
  writeFileSync(sidebarPath, sidebar);
  writeFileSync(localePath, locale.slice(0, index) + 'Object.assign(T,Object.fromEntries(Object.entries(' +
    JSON.stringify(strings) + ').map(([key,value])=>["t3-win7:"+key,value])));' + locale.slice(index));
}
