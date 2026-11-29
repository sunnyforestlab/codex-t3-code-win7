import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function replaceOnce(source, before, after) {
  const matches = typeof before === 'string' ? source.split(before).length - 1 : [...source.matchAll(before)].length;
  if (matches !== 1) throw new Error('T3 MCP elicitation patch anchor mismatch: ' + String(before).slice(0, 120) + ' (' + matches + ')');
  return source.replace(before, () => after);
}

const sourceText = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');

export function patchMcpElicitation(scratch) {
  const dist = join(scratch, 'apps', 'server', 'dist');
  const serverPath = join(dist, 'server-hANTJVk5.mjs');
  const runtimePath = join(dist, 'runtimeLayer-CMUqXtti.mjs');
  const assets = join(dist, 'client', 'assets');
  const timelinePath = join(assets, 'useTimelineFollow-LhvEtkdi.js');
  const localePath = join(assets, 'zh-P9d3p48U.js');
  let server = readFileSync(serverPath, 'utf8');
  let runtime = readFileSync(runtimePath, 'utf8');
  let timeline = readFileSync(timelinePath, 'utf8');

  runtime = replaceOnce(runtime,
    'const runHandler = fnUntraced(function* (handler, payload, method) {\n\tif (!handler) return yield* CodexAppServerRequestError.methodNotFound(method);\n\treturn yield* handler(payload).pipe(',
    'const runHandler = fnUntraced(function* (handler, payload, method, requestId) {\n\tif (!handler) return yield* CodexAppServerRequestError.methodNotFound(method);\n\treturn yield* handler(payload, requestId).pipe(');
  runtime = replaceOnce(runtime,
    'runHandler(handler, decoded, method)), flatMap((result) => encodeOptionalPayload(method, responseSchema, result))',
    'runHandler(handler, decoded, method, request.id)), flatMap((result) => encodeOptionalPayload(method, responseSchema, result))');
  runtime = replaceOnce(runtime, 'capabilities: { experimentalApi: true }\n\t};\n}',
    'capabilities: { experimentalApi: true, extensions: { "openai/standard-form-input": {}, "openai/form": {} } }\n\t};\n}');

  server = replaceOnce(server, 'function makeCodexAppServerProtocolLogger(input) {',
    sourceText('./McpElicitationBridge.js') + '\nfunction makeCodexAppServerProtocolLogger(input) {');
  server = replaceOnce(server, 'function makeCodexAppServerProtocolLogger(input) {',
    'import { isMcpElicitationPersistenceField as t3Win7IsMcpPersistenceField } from "./runtimeLayer-CMUqXtti.mjs";\n' +
    'function makeCodexAppServerProtocolLogger(input) {');
  runtime = replaceOnce(runtime, 'describeMcpElicitation as B,',
    'isMcpElicitationPersistenceField, describeMcpElicitation as B,');
  server = replaceOnce(server, 'const routeThread = makeCodexProtocolThreadRouter();\n\treturn (event) => {',
    'const routeThread = makeCodexProtocolThreadRouter();\n\tconst privateMcpRequests = new Set();\n\treturn (event) => {\n\t\tif (skipT3Win7McpProtocolLog(event, privateMcpRequests)) return void_;');
  server = replaceOnce(server,
    /\t\t\tyield\* client\.handleServerRequest\("mcpServer\/elicitation\/request", \(payload\) => gen\(function\* \(\) \{[\s\S]*?\n\t\t\t\}\)\.pipe\(orDie\)\);/g,
    sourceText('./McpElicitationHandler.js'));
  server = replaceOnce(server, 'layer$47, speechStreamRouteLayer),',
    'layer$47, speechStreamRouteLayer, t3Win7McpElicitationRoute),');

  timeline = replaceOnce(timeline, 'Pc=(0,Z.memo)(function(e){',
    'Pc=(0,Z.memo)(function(e){const option=e.options?.find(option=>option.warning==="t3-win7-mcp-elicitation");' +
    'return option?(0,$.jsx)(T3Win7McpElicitationCard,{...e},e.requestId):(0,$.jsx)(T3Win7NativeApprovalActions,e)}),T3Win7NativeApprovalActions=(0,Z.memo)(function(e){');
  timeline = replaceOnce(timeline, 'let l=n.detail||t3Win7T(o.label),detailLabel=',
    'let l=n.options?.some(option=>option.warning==="t3-win7-mcp-elicitation")?t3Win7T(n.detail):n.detail||t3Win7T(o.label),detailLabel=');
  timeline = replaceOnce(timeline,
    'let D=E;if(D){let e;return t[17]===D?e=t[18]:(e=(0,$.jsx)(yp,{approval:D}),t[17]=D,t[18]=e),e}',
    'let D=E;if(D){let e;return t[17]===D?e=t[18]:(e=(0,$.jsx)(yp,{approval:D}),t[17]=D,t[18]=e),e}' +
    'if(isT3Win7McpOutcome(w))return(0,$.jsx)(T3Win7McpElicitationOutcome,{item:w});');
  timeline = replaceOnce(timeline,
    'let u=l;if(u){let e;return t[9]===u?e=t[10]:(e=(0,$.jsx)(yp,{approval:u}),t[9]=u,t[10]=e),e}',
    'let u=l;if(u){let e;return t[9]===u?e=t[10]:(e=(0,$.jsx)(yp,{approval:u}),t[9]=u,t[10]=e),e}' +
    'if(isT3Win7McpOutcome(c))return(0,$.jsx)(T3Win7McpElicitationOutcome,{item:c});');
  // Resolved approval rows no longer qualify as pending work. Keep their status
  // visible through tool visibility filters, completed-turn folding and grouping.
  timeline = replaceOnce(timeline,
    'return r?.type===`approval_request`&&t?.has(r.requestId)===!0||n.questionAnswer',
    'return isT3Win7McpOutcome(r)||r?.type===`approval_request`&&t?.has(r.requestId)===!0||n.questionAnswer');
  timeline = replaceOnce(timeline,
    'r=n.filter(e=>e.kind!==`work`||!Ko(e.entry,t))',
    'r=n.filter(e=>e.kind!==`work`||isT3Win7McpOutcome(e.entry.projectedItem?.item)||!Ko(e.entry,t))');
  timeline = replaceOnce(timeline,
    'n.kind===`work`&&n.entry.questionAnswer!==void 0||r.add(n.id)',
    'n.kind===`work`&&(n.entry.questionAnswer!==void 0||isT3Win7McpOutcome(n.entry.projectedItem?.item))||r.add(n.id)');
  timeline = replaceOnce(timeline,
    'return n?.type===`approval_request`&&e.pendingApprovalRequestIds?.has(n.requestId)===!0},i=new Map',
    'return isT3Win7McpOutcome(n)||n?.type===`approval_request`&&e.pendingApprovalRequestIds?.has(n.requestId)===!0},i=new Map');
  const card = sourceText('./McpElicitationCard.js');
  const translationsPattern = /const mcpStrings = (\{[\s\S]+?\n\});/;
  const locale = readFileSync(localePath, 'utf8');
  if (!card.match(translationsPattern)) throw new Error('T3 MCP elicitation translations missing');
  const translations = card.match(translationsPattern)[1];
  const injection = 'Object.assign(T,Object.fromEntries(Object.entries(' + translations + ').map(([key,value])=>["t3-win7:"+key,value])));';
  const exportIndex = locale.lastIndexOf('export{');
  if (exportIndex < 0 || !locale.includes('Object.assign(T,')) throw new Error('T3 MCP elicitation locale anchor mismatch');
  const form = sourceText('./McpElicitation.mjs');
  writeFileSync(join(dist, 'T3Win7McpElicitation.mjs'), form);
  writeFileSync(join(assets, 'T3Win7McpElicitation.js'), form);
  writeFileSync(runtimePath, runtime);
  writeFileSync(serverPath, server);
  writeFileSync(timelinePath, timeline + '\n' + card.replace(translationsPattern, ''));
  writeFileSync(localePath, locale.slice(0, exportIndex) + injection + locale.slice(exportIndex));
}
