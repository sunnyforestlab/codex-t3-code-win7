import assert from 'node:assert/strict';
import test from 'node:test';
import { mcpElicitationContent, mcpElicitationForm, mcpElicitationUrl } from './McpElicitation.mjs';

test('validates and preserves typed form answers and defaults', () => {
  const fields = mcpElicitationForm({
    type: 'object',
    required: ['name', 'publish', 'quantity'],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 6 },
      publish: { type: 'boolean', default: false },
      quantity: { type: 'integer', minimum: 1, maximum: 4, default: 2 },
      label: { type: 'string', enum: ['red', 'blue'], enumNames: ['Red', 'Blue'] },
      categories: { type: 'array', minItems: 1, items: { anyOf: [{ const: 'a', title: 'A' }] } },
    },
  });
  assert.equal(fields[1].default, false);
  assert.equal(fields[2].default, 2);
  assert.deepEqual(fields[3].options[1], { value: 'blue', label: 'Blue' });
  assert.deepEqual(fields[4].options[0], { value: 'a', label: 'A' });
  const valid = { name: '鱼猫', publish: false, quantity: 3, label: 'blue', categories: ['a'] };
  assert.deepEqual(mcpElicitationContent(fields, valid), valid);
  assert.equal(mcpElicitationContent(fields, { ...valid, label: 'other' }), null);
  assert.equal(mcpElicitationContent(fields, { ...valid, categories: ['a', 'a'] }), null);
  assert.equal(mcpElicitationContent(fields, { ...valid, quantity: 1.5 }), null);
  assert.equal(mcpElicitationContent(fields, { ...valid, publish: 'false' }), null);
  assert.equal(mcpElicitationContent(fields, { name: '鱼猫', quantity: 2 }), null);
});

test('preserves request field names and refuses unknown answers', () => {
  const schema = JSON.parse('{"properties":{"__proto__":{"type":"string"}},"required":["__proto__"]}');
  const fields = mcpElicitationForm(schema);
  const answers = JSON.parse('{"__proto__":"literal"}');
  assert.deepEqual(mcpElicitationContent(fields, answers), answers);
  assert.equal(mcpElicitationContent(fields, { ...answers, unrelated: true }), null);
  assert.equal(mcpElicitationForm({ properties: {}, required: ['missing'] }), null);
});

test('validates browser destinations used for URL authorization', () => {
  assert.equal(mcpElicitationUrl('https://example.test/authorize?state=test').hostname, 'example.test');
  assert.equal(mcpElicitationUrl('https://chatgpt.com/apps', true).hostname, 'chatgpt.com');
  assert.equal(mcpElicitationUrl('https://chatgpt.com.example.test/apps', true), null);
  assert.equal(mcpElicitationUrl('https://user:password@example.test/authorize'), null);
  assert.equal(mcpElicitationUrl('http://example.test/authorize'), null);
  assert.equal(mcpElicitationUrl('file:///test'), null);
});
