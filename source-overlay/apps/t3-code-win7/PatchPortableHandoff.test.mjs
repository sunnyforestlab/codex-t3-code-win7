import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodePortableHandoff } from './PatchPortableHandoff.mjs';

const fixture = {
  format: 't3-win7-thread-handoff',
  version: 1,
  title: '交接记录',
  messages: [
    { role: 'user', text: '保留原文 📝\n  缩进  \r\n' + '甲'.repeat(21000), createdAt: '2026-11-24T12:00:00.000Z' },
    { role: 'assistant', text: '收到。', createdAt: '2026-11-24T12:00:01.000Z', phase: 'final_answer' },
  ],
};

test('交接 JSON 逐字保留角色、顺序、Unicode、长正文和消息阶段', () => {
  assert.deepEqual(JSON.parse(encodePortableHandoff(fixture)), fixture);
  assert.equal(encodePortableHandoff({ messages: fixture.messages, ...fixture }), encodePortableHandoff(fixture));
});

test('拒绝未知版本、附件、非法时间和过大文件', () => {
  assert.throws(() => encodePortableHandoff({ ...fixture, version: 2 }), /format or version/);
  assert.throws(() => encodePortableHandoff({ ...fixture, messages: [] }), /message list/);
  assert.throws(() => encodePortableHandoff({ ...fixture, messages: [{ ...fixture.messages[0], attachments: [] }] }), /plain text/);
  assert.throws(() => encodePortableHandoff({ ...fixture, messages: [{ ...fixture.messages[0], createdAt: '2026-02-30T12:00:00.000Z' }] }), /plain text/);
  assert.throws(() => encodePortableHandoff({ ...fixture, messages: [{ ...fixture.messages[0], text: '甲'.repeat(1400000) }] }), /4 MiB/);
});
