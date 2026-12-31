// Opt-in, in-memory diagnostics. Never record editor contents or event.data.
export function startDiagnostics(editor, suggestions, appState) {
  const panel = document.createElement('section');
  panel.id = 'diagnostics';
  panel.setAttribute('aria-label', 'Local diagnostics');
  panel.style.cssText = 'position:fixed;z-index:2147483647;bottom:0;right:0;width:min(94vw,540px);max-height:26vh;overflow:hidden;pointer-events:none;background:#fff;color:#111;border:2px solid #444;padding:4px;font:11px monospace';
  const title = document.createElement('strong');
  title.textContent = 'Local diagnostics 20261231-1 (last 20; no text)';
  const pre = document.createElement('pre');
  pre.style.cssText = 'margin:3px 0;white-space:pre-wrap;overflow-wrap:anywhere';
  panel.append(title, pre);
  document.body.append(panel);
  const snapshots = [];
  let trackedComposing = false;
  const inputTypes = new Set(['insertText','insertCompositionText','insertFromComposition','insertFromPaste','insertReplacementText','deleteContentBackward','deleteContentForward','deleteCompositionText','insertLineBreak','insertParagraph','historyUndo','historyRedo']);
  const rect = r => ({x:Math.round(r.x), y:Math.round(r.y), width:Math.round(r.width), height:Math.round(r.height)});
  function record(event) {
    const type = event.type;
    if (type === 'compositionstart') trackedComposing = true;
    if (type === 'compositionend') trackedComposing = false;
    const vv = window.visualViewport;
    const active = document.activeElement;
    const state = appState();
    snapshots.push({event:type, isComposing:typeof event.isComposing === 'boolean' ? event.isComposing : null,
      inputType:inputTypes.has(event.inputType) ? event.inputType : (event.inputType ? 'other' : null),
      trackedComposing, composing:state.composing, dismissed:state.dismissed,
      focused:active === editor, activeElement:active === editor ? 'editor' : active === document.body ? 'body' : active === null ? 'none' : 'other',
      selectionStart:editor.selectionStart, selectionEnd:editor.selectionEnd, valueLength:editor.value.length,
      endsWithBegin:editor.value.endsWith('\\begin{'), matches:state.matches,
      hidden:suggestions.hidden, display:getComputedStyle(suggestions).display, suggestionRect:rect(suggestions.getBoundingClientRect()),
      visualViewport:vv ? {width:Math.round(vv.width), height:Math.round(vv.height), offsetLeft:Math.round(vv.offsetLeft), offsetTop:Math.round(vv.offsetTop), scale:vv.scale} : null});
    if (snapshots.length > 20) snapshots.shift();
    pre.textContent = snapshots.slice().reverse().map(s => JSON.stringify(s)).join('\n');
  }
  for (const type of ['beforeinput','input','compositionstart','compositionend','focus','blur','select','selectionchange','keydown','keyup','click']) editor.addEventListener(type, record);
  if (window.visualViewport) for (const type of ['resize','scroll']) window.visualViewport.addEventListener(type, record);
  record({type:'ready'});
}
