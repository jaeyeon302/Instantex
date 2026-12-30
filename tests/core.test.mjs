import test from 'node:test';
import assert from 'node:assert/strict';
import { completions, applyCompletion, readPreference, safeTex } from '../assets/core.js';

test('autocomplete replaces only the command before the cursor', () => {
  const matches = completions('x + \\sqr + y', 8);
  assert.ok(matches.includes('sqrt'));
  assert.deepEqual(applyCompletion('x + \\sqr + y', 8, 'sqrt'), { value: 'x + \\sqrt + y', cursor: 9 });
});

test('storage failures fall back without crashing', () => {
  assert.equal(readPreference({getItem() { throw Error('denied'); }}, 'format', 'png', ['png', 'svg']), 'png');
});

test('limits oversized input', () => {
  assert.equal(safeTex('a'.repeat(5001)), false);
  assert.equal(safeTex('a'.repeat(5000)), true);
});
