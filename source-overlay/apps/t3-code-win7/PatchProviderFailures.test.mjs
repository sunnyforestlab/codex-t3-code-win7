import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  hasProviderFailureInThread,
  providerFailureSummary,
  providerServiceUnavailable,
} from './PatchProviderFailures.mjs';

const failure = 'unexpected status 503 Service Unavailable: unavailable (request id: req_503-ok), url: http://127.0.0.1:49338/private-route/v1/responses';
const failureItem = (message, status = 'failed') => ({ item: { type: 'error', status, failure: { message } } });

test('allowlists the provider status and request ID from the Codex error format', () => {
  assert.deepEqual(providerServiceUnavailable(failure), { requestId: 'req_503-ok' });
  assert.deepEqual(providerServiceUnavailable('HTTP 503: {"request_id":"req_503-ok"}'), { requestId: 'req_503-ok' });
  assert.deepEqual(providerServiceUnavailable('HTTP 503: request id: https://example.test/private'), { requestId: undefined });
  assert.deepEqual(providerServiceUnavailable('HTTP 503: request id: req.part'), { requestId: undefined });
  assert.deepEqual(providerServiceUnavailable(`HTTP 503: request id: ${'x'.repeat(129)}`), { requestId: undefined });
  assert.equal(providerServiceUnavailable('unexpected status 429: model 503'), null);
  assert.equal(providerServiceUnavailable(null), null);
});

test('deduplicates only when the latest failed timeline item matches the banner', () => {
  assert.equal(hasProviderFailureInThread(failure, [failureItem(failure)]), true);
  assert.equal(hasProviderFailureInThread(failure, [failureItem('HTTP 503: x-request-id: req_503-ok')]), true);
  assert.equal(hasProviderFailureInThread(failure, [failureItem(failure, 'running')]), false);
  assert.equal(hasProviderFailureInThread(failure, [failureItem(failure), failureItem('HTTP 503: request id: newer')]), false);
  assert.equal(hasProviderFailureInThread(failure, []), false);
});

test('localizes the reported retry count and distinguishes each retry state', () => {
  const translate = (text) => ({
    'Retrying model provider': '正在重试供应商',
    'Model provider recovered': '模型供应商已恢复',
    'Model provider retry stopped': '已停止重试供应商',
    'Model provider is temporarily unavailable.': '模型供应商暂不可用。',
    'Model provider is temporarily unavailable. Retried {count} times.': '模型供应商暂不可用，已重试 {count} 次。',
  })[text];
  const retry = { attempt: 5, maxAttempts: 5 };
  assert.equal(providerFailureSummary({ status: 'failed', retry }, translate), '模型供应商暂不可用，已重试 5 次。');
  assert.equal(providerFailureSummary({ status: 'failed' }, translate), '模型供应商暂不可用。');
  assert.equal(providerFailureSummary({ status: 'running', retry: { attempt: 2, maxAttempts: 5 } }, translate), '正在重试供应商 (2/5)');
  assert.equal(providerFailureSummary({ status: 'completed', retry }, translate), '模型供应商已恢复');
  assert.equal(providerFailureSummary({ status: 'interrupted', retry }, translate), '已停止重试供应商');
});
