import test from 'node:test';
import assert from 'node:assert/strict';
import { completions, applyCompletion, readPreference, safeTex } from '../assets/core.js';

test('autocomplete replaces only the command before the cursor', () => {
  const matches = completions('x + \\sqr + y', 8);
  assert.ok(matches.includes('sqrt'));
  assert.deepEqual(applyCompletion('x + \\sqr + y', 8, 'sqrt'), { value: 'x + \\sqrt + y', cursor: 9 });
});

test('environment arguments complete without duplicating closing braces or existing text', () => {
  assert.ok(completions('\\begin{', 7).includes('matrix'));
  assert.ok(completions('\\end{mat', 8).includes('matrix'));
  assert.deepEqual(applyCompletion('x \\begin{mat} y', 12, 'matrix'), {value:'x \\begin{matrix} y', cursor:16});
  assert.deepEqual(applyCompletion('\\end{mat', 8, 'matrix'), {value:'\\end{matrix}', cursor:12});
  assert.deepEqual(completions('\\frac{', 6), []);
});

test('does not modify escaped commands or text to the right of the caret', () => {
  assert.deepEqual(completions('\\\\begin{mat', 11), []);
  assert.deepEqual(completions('\\begin{matrix}', 10), []);
  assert.deepEqual(applyCompletion('\\begin{matrix}', 10, 'matrix'), {value:'\\begin{matrix}', cursor:10});
  assert.deepEqual(applyCompletion('\\begin{mat rest', 10, 'matrix'), {value:'\\begin{matrix} rest', cursor:14});
});

test('environment completion preserves whitespace before an existing closing brace', () => {
  const value = '\\begin{mat  } tail';
  assert.deepEqual(applyCompletion(value, 10, 'matrix'), {value:'\\begin{matrix  } tail', cursor:16});
});

test('closed complete environment arguments do not offer completions', () => {
  for (const name of ['align', 'matrix', 'align*']) {
    for (const whitespace of ['', '  ']) {
      const value = `\\begin{${name}${whitespace}}`;
      const cursor = 7 + name.length;
      assert.deepEqual(completions(value, cursor), [], value);
      assert.deepEqual(applyCompletion(value, cursor, name), {value, cursor});
    }
  }
  assert.ok(completions('\\begin{mat}', 10).includes('matrix'));
  assert.ok(completions('\\begin{align', 12).includes('aligned'));
});

test('storage failures fall back without crashing', () => {
  assert.equal(readPreference({getItem() { throw Error('denied'); }}, 'format', 'png', ['png', 'svg']), 'png');
});

test('limits oversized input', () => {
  assert.equal(safeTex('a'.repeat(5001)), false);
  assert.equal(safeTex('a'.repeat(5000)), true);
});
