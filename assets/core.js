const commands = ['alpha','beta','gamma','delta','epsilon','theta','lambda','mu','pi','sigma','phi','omega','Gamma','Delta','Theta','Lambda','Sigma','Phi','Omega','frac','sqrt','sum','prod','int','lim','infty','partial','nabla','times','cdot','pm','leq','geq','neq','approx','in','notin','subset','cup','cap','rightarrow','leftarrow','Rightarrow','iff','forall','exists','sin','cos','tan','log','ln','exp','mathrm','mathbf','mathbb','mathcal','text','begin','end','left','right','overline','underline','hat','bar','vec'];
const environments = ['matrix','pmatrix','bmatrix','Bmatrix','vmatrix','Vmatrix','cases','aligned','align','align*','equation','equation*','gather','gather*','split','array','smallmatrix'];
function completionContext(value, cursor) {
  const before = value.slice(0, cursor);
  const arg = before.match(/\\(begin|end)\{([A-Za-z*]*)$/);
  const command = before.match(/\\([A-Za-z]+)$/);
  const match = arg || command;
  if (!match) return null;
  const slash = cursor - match[0].length;
  let preceding = 0;
  while (slash - preceding - 1 >= 0 && value[slash - preceding - 1] === '\\') preceding++;
  if (preceding % 2 || /[A-Za-z*]/.test(value[cursor] || '')) return null;
  const close = arg ? value.slice(cursor).match(/^\s*\}/) : null;
  if (close && environments.includes(arg[2])) return null;
  return {argument: !!arg, kind: arg && arg[1], prefix: arg ? arg[2] : command[1], closeLength: close ? close[0].length : 0};
}
export function completions(value, cursor) {
  const context = completionContext(value, cursor);
  if (!context) return [];
  return (context.argument ? environments : commands).filter(name => name.startsWith(context.prefix) && (context.argument || name !== context.prefix)).slice(0, 8);
}
export function applyCompletion(value, cursor, command) {
  const context = completionContext(value, cursor);
  if (!context || !completions(value, cursor).includes(command)) return {value, cursor};
  const start = cursor - context.prefix.length;
  const suffix = context.argument && !context.closeLength ? '}' : '';
  const next = value.slice(0, start) + command + suffix + value.slice(cursor);
  const end = start + command.length + (context.argument ? context.closeLength || 1 : 0);
  const lineBefore = value.slice(value.lastIndexOf('\n', start - 1) + 1, start);
  if (context.kind === 'begin' && !/(^|[^\\])(?:\\\\)*%/.test(lineBefore)) {
    // Only consume a complete, simple array preamble; uncertain syntax stays untouched.
    let bodyStart = end;
    if (command === 'array') {
      const prefix = next.slice(end).match(/^\s*/)[0];
      if (next[end + prefix.length] === '%') return {value: next, cursor: end};
      if (next[end + prefix.length] === '{') {
        const preamble = next.slice(end + prefix.length).match(/^\{[^{}\n\\%]*\}/);
        if (!preamble) return {value: next, cursor: end};
        bodyStart += prefix.length + preamble[0].length;
      }
    }
    const activeTokens = text => {
      const tokens = [];
      const pattern = /\\(begin|end)\s*\{([A-Za-z*]+)\}/g;
      let token;
      while ((token = pattern.exec(text))) {
        let slashes = 0;
        while (token.index - slashes - 1 >= 0 && text[token.index - slashes - 1] === '\\') slashes++;
        const line = text.slice(text.lastIndexOf('\n', token.index - 1) + 1, token.index);
        if (!(slashes % 2) && !/(^|[^\\])(?:\\\\)*%/.test(line)) tokens.push(token);
      }
      return tokens;
    };
    const outer = [];
    for (const token of activeTokens(value.slice(0, start - 7))) {
      if (token[1] === 'begin') outer.push(token[2]);
      else if (outer[outer.length - 1] === token[2]) outer.pop();
      else return {value: next, cursor: end};
    }
    const after = next.slice(bodyStart);
    const whitespace = after.match(/^\s*/)[0];
    const tokens = activeTokens(after);
    const stack = [command];
    let closing = null;
    for (const token of tokens) {
      if (token[1] === 'begin') stack.push(token[2]);
      else if (stack[stack.length - 1] === token[2]) {
        stack.pop();
        if (!stack.length) { closing = token; break; }
      } else break;
    }
    // Reserve same-name closers for enclosing environments when there aren't
    // enough remaining closes to cover them as well as this environment.
    const needed = outer.filter(name => name === command).length;
    const available = tokens.reduce((n, token) => n + (token[2] === command ? (token[1] === 'end' ? 1 : -1) : 0), 0);
    if (closing && available > needed) {
      if (whitespace.startsWith('\n\n')) return {value: next, cursor: bodyStart + 1};
      const padding = whitespace.startsWith('\n') ? '\n' : '\n\n';
      return {value: next.slice(0, bodyStart) + padding + after, cursor: bodyStart + 1};
    }
    // Insert only into empty space or immediately before a known outer closer.
    const first = tokens[0];
    const outerClose = first && first.index === whitespace.length && first[1] === 'end' && first[2] === outer[outer.length - 1];
    if (after.trim() && !outerClose) return {value: next, cursor: end};
    return {value: next.slice(0, bodyStart) + '\n\n\\end{' + command + '}' + after, cursor: bodyStart + 1};
  }
  return {value: next, cursor: end};
}
export function readPreference(storage, key, fallback, valid) {
  try { const value = storage.getItem('instantex-' + key); return valid.includes(value) ? value : fallback; } catch { return fallback; }
}
export function savePreference(storage, key, value) { try { storage.setItem('instantex-' + key, value); } catch {} }
export function safeTex(value) { return value.length <= 5000; }
