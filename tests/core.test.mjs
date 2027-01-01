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

test('reuses a matching existing end without moving content', () => {
  const value = '\\begin{mat}\n\n\\end{matrix} tail';
  assert.deepEqual(applyCompletion(value, 10, 'matrix'), {value:'\\begin{matrix}\n\n\\end{matrix} tail', cursor:15});
});

test('preserves an existing environment body and its closing command', () => {
  const value = '\\begin{mat}\nbody\n\\end{matrix}';
  assert.deepEqual(applyCompletion(value, 10, 'matrix'), {value:'\\begin{matrix}\n\nbody\n\\end{matrix}', cursor:15});
});

test('does not treat a commented closing command as an existing pair', () => {
  const value = '\\begin{mat}\n% \\end{matrix}';
  assert.deepEqual(applyCompletion(value, 10, 'matrix'), {value:'\\begin{matrix}\n% \\end{matrix}', cursor:14});
});

test('reuses whitespace-separated nested and outer environment commands', () => {
  const value = '\\begin{mat}\n\\begin {cases}\nx\n\\end {cases}\n\\end {matrix}';
  assert.deepEqual(applyCompletion(value, 10, 'matrix'), {
    value:'\\begin{matrix}\n\n\\begin {cases}\nx\n\\end {cases}\n\\end {matrix}', cursor:15
  });
});

test('completes a commented begin without inserting an active closing pair', () => {
  const value = '% \\begin{mat}';
  assert.ok(completions(value, 12).includes('matrix'));
  assert.deepEqual(applyCompletion(value, 12, 'matrix'), {value:'% \\begin{matrix}', cursor:16});
});

test('percent escaping and line boundaries determine whether begin is commented', () => {
  for (const [prefix, commented] of [
    ['% ', true], ['\\% ', false], ['\\\\% ', true], ['\\\\\\% ', false], ['% previous\n', false]
  ]) {
    const value = prefix + '\\begin{mat}';
    const result = applyCompletion(value, prefix.length + 10, 'matrix');
    const expected = prefix + '\\begin{matrix}' + (commented ? '' : '\n\n\\end{matrix}');
    assert.equal(result.value, expected, JSON.stringify(prefix));
    assert.equal(result.cursor, prefix.length + 14 + (commented ? 0 : 1));
  }
});

test('reuses a spaced outer end after a normally nested environment', () => {
  const value = '\\begin{mat}\n\\begin{cases}\nx\n\\end {cases}\n\\end {matrix}';
  assert.deepEqual(applyCompletion(value, 10, 'matrix'), {
    value:'\\begin{matrix}\n\n\\begin{cases}\nx\n\\end {cases}\n\\end {matrix}', cursor:15
  });
});

test('fresh array completion inserts a pair', () => {
  assert.deepEqual(applyCompletion('\\begin{arr', 10, 'array'), {value:'\\begin{array}\n\n\\end{array}', cursor:14});
});

test('array completion preserves its required column specification', () => {
  assert.deepEqual(applyCompletion('\\begin{arr}{cc}', 10, 'array'), {value:'\\begin{array}{cc}\n\n\\end{array}', cursor:18});
});

test('array completion places typing after a whitespace-separated column specification', () => {
  const value = '\\begin{arr}\n{cc}\na & b\n\\end{array}';
  const expected = '\\begin{array}\n{cc}\n\na & b\n\\end{array}';
  const result = applyCompletion(value, 10, 'array');
  assert.deepEqual(result, {value: expected, cursor: expected.indexOf('{cc}') + 5});
  assert.equal(result.value.slice(0, result.cursor) + 'x' + result.value.slice(result.cursor),
    '\\begin{array}\n{cc}\nx\na & b\n\\end{array}');
});

test('array completion leaves uncertain column specifications untouched', () => {
  for (const suffix of ['  {>{\\bf}c}\na\n\\end{array}', '\n{c% comment\n c}\na\n\\end{array}', '\n% preamble\n{cc}\na\n\\end{array}']) {
    const result = applyCompletion('\\begin{arr}' + suffix, 10, 'array');
    assert.equal(result.value, '\\begin{array}' + suffix);
    assert.equal(result.cursor, 13);
  }
});

test('nested fresh completion inserts before enclosing end', () => {
  for (const outer of ['aligned', 'matrix']) {
    const value = `\\begin{${outer}}\n\\begin{mat}\n\\end{${outer}} tail`;
    const cursor = value.indexOf('mat}', value.indexOf('\n')) + 3;
    const result = applyCompletion(value, cursor, 'matrix');
    const expected = `\\begin{${outer}}\n\\begin{matrix}\n\n\\end{matrix}\n\\end{${outer}} tail`;
    assert.deepEqual(result, {value: expected, cursor: expected.indexOf('\\end{matrix}', cursor) - 1});
  }
});

test('unclosed existing body is not enclosed at an inferred position', () => {
  assert.deepEqual(applyCompletion('\\begin{mat}\na & b', 10, 'matrix'), {value:'\\begin{matrix}\na & b', cursor:14});
});

test('nested completion does not reuse an enclosing same-name end', () => {
  const value = '\\begin{matrix}\n\\begin{mat}\nx\n\\end{matrix}';
  const cursor = value.indexOf('mat}', value.indexOf('\n')) + 3;
  assert.deepEqual(applyCompletion(value, cursor, 'matrix'), {value:'\\begin{matrix}\n\\begin{matrix}\nx\n\\end{matrix}', cursor:29});
});

test('storage failures fall back without crashing', () => {
  assert.equal(readPreference({getItem() { throw Error('denied'); }}, 'format', 'png', ['png', 'svg']), 'png');
});

test('limits oversized input', () => {
  assert.equal(safeTex('a'.repeat(5001)), false);
  assert.equal(safeTex('a'.repeat(5000)), true);
});
