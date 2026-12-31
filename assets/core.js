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
  return {argument: !!arg, prefix: arg ? arg[2] : command[1], closeLength: close ? close[0].length : 0};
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
  return {value: next, cursor: start + command.length + (context.argument ? context.closeLength || 1 : 0)};
}
export function readPreference(storage, key, fallback, valid) {
  try { const value = storage.getItem('instantex-' + key); return valid.includes(value) ? value : fallback; } catch { return fallback; }
}
export function savePreference(storage, key, value) { try { storage.setItem('instantex-' + key, value); } catch {} }
export function safeTex(value) { return value.length <= 5000; }
