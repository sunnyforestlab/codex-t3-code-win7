import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Render provider errors using an allowlist instead of displaying the response body or URL.
export function providerServiceUnavailable(message) {
  if (typeof message !== 'string' || !/\b(?:unexpected status|http(?: status)?|status code)[: ]+503\b/i.test(message)) {
    return null;
  }
  const requestId = /\b(?:request id|request_id|x-request-id)["']?\s*[:=]\s*["']?([a-z0-9][a-z0-9_-]{0,127})(?=[\s"'),;}]|$)/i.exec(message)?.[1];
  return { requestId };
}

export function hasProviderFailureInThread(message, items) {
  const error = providerServiceUnavailable(message);
  if (error === null) return false;
  const latest = items.findLast(({ item }) => item.type === 'error' && item.status === 'failed');
  const timelineMessage = latest?.item.failure.message;
  const timelineError = providerServiceUnavailable(timelineMessage);
  return timelineError !== null && (
    timelineMessage.trim() === message.trim() ||
    (error.requestId !== undefined && timelineError.requestId === error.requestId)
  );
}

export function providerFailureSummary(item, translate) {
  const attempt = item.retry?.attempt;
  const count = Number.isSafeInteger(attempt) && attempt > 0 ? attempt : null;
  if (item.status === 'running') {
    const progress = count === null ? '' : ` (${count}${item.retry.maxAttempts > 0 ? `/${item.retry.maxAttempts}` : ''})`;
    return translate('Retrying model provider') + progress;
  }
  if (item.status === 'completed') return translate('Model provider recovered');
  if (item.status !== 'failed') return translate('Model provider retry stopped');
  return count === null
    ? translate('Model provider is temporarily unavailable.')
    : translate('Model provider is temporarily unavailable. Retried {count} times.').replace('{count}', String(count));
}

function openProviderPicker(event) {
  const chat = event.currentTarget.closest('[data-chat-workspace-drop-target]');
  const picker = Array.from(chat?.querySelectorAll('button[data-chat-provider-model-picker]') ?? [])
    .find((button) => !button.disabled && button.getClientRects().length > 0);
  if (!picker) return;
  picker.focus();
  picker.click();
}

function replaceOnce(source, before, after, chunk) {
  if (source.split(before).length !== 2) throw new Error(`T3 provider error patch mismatch: ${chunk}`);
  return source.replace(before, () => after);
}

export function patchProviderFailures(scratch) {
  const assets = join(scratch, 'apps/server/dist/client/assets');
  const chat = '_chat-DP8lnLFE.js';
  const timeline = 'useTimelineFollow-LhvEtkdi.js';
  const helpers = [providerServiceUnavailable, openProviderPicker].map((fn) => fn.toString()).join('\n');

  const chatFile = join(assets, chat);
  let chatSource = readFileSync(chatFile, 'utf8');
  chatSource = replaceOnce(chatSource, 'threadError:ji,threadErrorClass:', 'threadError:hasProviderFailureInThread(ji,xe)?null:ji,threadErrorClass:', chat);
  chatSource = replaceOnce(chatSource,
    '(h=(0,$.jsx)(UA,{error:o,errorClass:s,errorCode:c,onDismiss:m}),',
    '(h=providerServiceUnavailable(o)?(0,$.jsx)(T3Win7ProviderErrorBanner,{error:o,onDismiss:m}):(0,$.jsx)(UA,{error:o,errorClass:s,errorCode:c,onDismiss:m}),', chat);
  chatSource = `${chatSource}\n${helpers}\n${hasProviderFailureInThread.toString()}\n${bannerComponent}`;

  const timelineFile = join(assets, timeline);
  let timelineSource = readFileSync(timelineFile, 'utf8');
  timelineSource = replaceOnce(timelineSource, 'if(w?.type===`error`&&w.status===`failed`){',
    'if(w?.type===`error`&&providerServiceUnavailable(w.failure.message))return(0,$.jsx)(T3Win7ProviderErrorRow,{item:w,entry:n,timestampFormat:l});if(w?.type===`error`&&w.status===`failed`){', timeline);
  timelineSource = `import{useT3Win7Locale}from"./main-fgzYaqEM.js";\n${timelineSource}\n${helpers}\n${providerFailureSummary.toString()}\n${timelineComponent}`;

  writeFileSync(chatFile, chatSource);
  writeFileSync(timelineFile, timelineSource);
}

const detailsComponent = `function T3Win7ProviderErrorDetails({requestId,translate}){
  return $.jsxs('details',{className:'text-xs text-muted-foreground',children:[
    $.jsx('summary',{className:'cursor-pointer',children:translate('Technical details')}),
    $.jsx('p',{children:'HTTP 503'}),
    requestId?$.jsx('p',{className:'break-all',children:translate('Upstream request ID')+': '+requestId}):null
  ]});
}`;

const bannerComponent = `${detailsComponent}
function T3Win7ProviderErrorBanner({error,onDismiss}){
  const translate=useT3Win7Locale();
  const {requestId}=providerServiceUnavailable(error);
  return $.jsx('div',{className:'pointer-events-auto mx-auto w-fit max-w-[min(48rem,calc(100%-2rem))] pt-3',children:
    $.jsxs(Ch,{variant:'error',surface:'glass',controlAlignment:'first-line','data-variant':'error',children:[
      $.jsx(K,{}),
      $.jsxs(Sh,{children:[translate('Model provider is temporarily unavailable.'),$.jsx(T3Win7ProviderErrorDetails,{requestId,translate})]}),
      $.jsxs(xh,{children:[
        $.jsx(fr,{type:'button',variant:'outline',size:'sm',onClick:openProviderPicker,children:translate('Switch model provider')}),
        $.jsx(fr,{type:'button',variant:'ghost',size:'icon-xs','aria-label':translate('Dismiss error'),onClick:onDismiss,children:$.jsx(Re,{})})
      ]})
    ]})
  });
}`;

const timelineComponent = `${detailsComponent}
function T3Win7ProviderErrorRow({item,entry,timestampFormat}){
  const translate=useT3Win7Locale();
  const {requestId}=providerServiceUnavailable(item.failure.message);
  const failed=item.status==='failed';
  const label=providerFailureSummary(item,translate);
  const tone=failed?'text-destructive':'text-muted-foreground';
  return $.jsxs(Ef,{
    'data-v2-item-type':'error','data-work-entry-id':entry.id,'data-v2-item-visibility':entry.projectedItem?.visibility,wrapLabel:true,
    icon:$.jsx(T,{className:'size-4 '+tone}),label:$.jsx('span',{className:'text-sm font-medium '+tone,children:label}),
    trailing:$.jsx(hg,{createdAt:entry.createdAt,timestampFormat,alwaysVisible:true}),
    children:failed?$.jsxs('div',{className:'ms-7 space-y-1 pb-1',children:[
      $.jsx(T3Win7ProviderErrorDetails,{requestId,translate}),
      $.jsx(q,{type:'button',size:'xs',variant:'outline',onClick:openProviderPicker,children:translate('Switch model provider')})
    ]}):null
  });
}`;
