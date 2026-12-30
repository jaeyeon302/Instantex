const commands = ['alpha','beta','gamma','delta','epsilon','theta','lambda','mu','pi','sigma','phi','omega','Gamma','Delta','Theta','Lambda','Sigma','Phi','Omega','frac','sqrt','sum','prod','int','lim','infty','partial','nabla','times','cdot','pm','leq','geq','neq','approx','in','notin','subset','cup','cap','rightarrow','leftarrow','Rightarrow','iff','forall','exists','sin','cos','tan','log','ln','exp','mathrm','mathbf','mathbb','mathcal','text','begin','end','left','right','overline','underline','hat','bar','vec'];
export function completions(value, cursor) {
  const match = value.slice(0, cursor).match(/\\([A-Za-z]+)$/);
  return match ? commands.filter(command => command.startsWith(match[1]) && command !== match[1]).slice(0, 8) : [];
}
export function applyCompletion(value, cursor, command) {
  const match = value.slice(0, cursor).match(/\\([A-Za-z]+)$/);
  if (!match) return {value, cursor};
  const start = cursor - match[1].length;
  return {value: value.slice(0, start) + command + value.slice(cursor), cursor: start + command.length};
}
export function readPreference(storage, key, fallback, valid) {
  try { const value = storage.getItem('instantex-' + key); return valid.includes(value) ? value : fallback; } catch { return fallback; }
}
export function savePreference(storage, key, value) { try { storage.setItem('instantex-' + key, value); } catch {} }
export function safeTex(value) { return value.length <= 5000; }
