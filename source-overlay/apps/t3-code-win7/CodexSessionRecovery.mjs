export function codexSessionRecoveryKind(failure) {
  if (failure == null) return null;
  const message = typeof failure === 'string' ? failure : failure.message;
  const code = typeof failure === 'string' ? null : failure.code;
  if (typeof message !== 'string') return null;
  if (code === 'codexThreadInUse' || message.startsWith('This conversation is open in another Codex client,')) {
    return 'writer';
  }
  if (code === 'codexHttp503' || /\b(?:unexpected status|http(?: status)?|status code)[: ]+503\b/i.test(message)) {
    return 'unavailable';
  }
  if (code === 'responseStreamDisconnected' ||
    /\bstream (?:closed before response\.completed|disconnected before completion)\b/i.test(message)) {
    return 'stream';
  }
  return null;
}

export function codexSessionRecoveryPrompt(failure) {
  switch (codexSessionRecoveryKind(failure)) {
    case 'unavailable':
      return 'Retry the previous request after the model provider became unavailable. Continue from the recorded state and do not repeat completed tool operations.';
    case 'stream':
      return 'Continue the previous response from where the stream disconnected. Use the partial output and completed tool results already recorded in this conversation. Do not repeat completed tool operations.';
    default:
      return '';
  }
}

// Reconcile only a native suffix. An old or truncated snapshot must never
// overwrite displayed history or append a second copy of a T3 turn.
export function codexSessionSuffix(nativeThread, existingMessages) {
  if (nativeThread.omittedMessageCount !== 0 || existingMessages.length === 0) return null;
  const visible = existingMessages.filter((message) =>
    (message.role === 'user' || message.role === 'assistant') && message.text.trim() !== '');
  let current = 0;
  for (const message of visible) {
    const native = nativeThread.messages[current];
    if (!native || native.role !== message.role || native.text.trim() !== message.text.trim()) return null;
    current += 1;
  }
  return nativeThread.messages.slice(current).map((message, offset) => ({ message, index: current + offset }));
}
