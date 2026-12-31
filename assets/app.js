import {completions, applyCompletion, readPreference, savePreference, safeTex} from './core.js';
const $ = id => document.getElementById(id);
const editor = $('editor'), preview = $('preview'), suggestions = $('suggestions');
const strings = {
  en: {workspace:'Equation editor',input:'Latex Input',hint:'Type a command to get suggestions',editorHelp:'Tip: Use Tab to complete a command.',preview:'Preview',previewLabel:'Equation preview',format:'COPY FORMAT',transparent:'transparent',vector:'vector',download:'Download',copy:'Copy image',invalid:'Invalid LaTeX. Showing the last valid equation.',tooLong:'Input is limited to 5,000 characters. Showing the last valid equation.',unavailable:'Math rendering could not load. Check your connection and reload.',empty:'Enter an equation to get started.',copied:'Copied to clipboard.',fallback:'SVG copy is unavailable; copied as PNG instead.',failed:'Copy failed. Select PNG and copy again, or use Download.',downloadFailed:'Download failed. Please try again.'},
  ko: {workspace:'수식 편집기',input:'LATEX 입력',hint:'명령어를 입력하면 추천해 드려요',editorHelp:'팁: Tab 키로 명령어를 완성하세요.',preview:'미리보기',previewLabel:'수식 미리보기',format:'복사 형식',transparent:'투명 배경',vector:'벡터',download:'다운로드',copy:'이미지 복사',invalid:'LaTeX 오류가 있습니다. 마지막으로 유효한 수식을 표시합니다.',tooLong:'입력은 5,000자로 제한됩니다. 마지막으로 유효한 수식을 표시합니다.',unavailable:'수식 렌더러를 불러오지 못했습니다. 연결을 확인하고 새로고침하세요.',empty:'수식을 입력해 주세요.',copied:'클립보드에 복사했습니다.',fallback:'SVG 복사를 지원하지 않아 PNG로 복사했습니다.',failed:'복사하지 못했습니다. PNG를 선택해 다시 복사하거나 다운로드해 주세요.',downloadFailed:'다운로드하지 못했습니다. 다시 시도해 주세요.'}
};
let storage; try {storage = window.localStorage;} catch {storage = null;}
let lang = readPreference(storage, 'language', 'en', ['en','ko']);
let format = readPreference(storage, 'format', 'png', ['png','svg']);
let lastSvg = null, currentValid = false, renderTimer, active = 0, matches = [], composing = false, toastTimer, statusKey = '';
const t = key => strings[lang][key];
function setStatus(key) {statusKey = key; $('render-status').textContent = key ? t(key) : '';}
function language() {document.documentElement.lang = lang; document.querySelectorAll('[data-lang]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lang === lang))); document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n)); document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria))); setStatus(statusKey);}
function toast(key) {$('toast').textContent = t(key); $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 4000);}
function updateButtons() { $('copy').disabled = $('download').disabled = !currentValid; }
function render() {
  const text = editor.value;
  if (!safeTex(text)) {currentValid = false; setStatus('tooLong'); updateButtons(); return;}
  if (!text.trim()) {currentValid = false; preview.replaceChildren(); lastSvg = null; setStatus('empty'); updateButtons(); return;}
  if (!window.MathJax?.tex2svg) {currentValid = false; setStatus('unavailable'); updateButtons(); return;}
  try {
    MathJax.texReset();
    const output = MathJax.tex2svg(text, {display:true});
    if (output.querySelector('[data-mml-node="merror"], merror')) throw new Error('invalid');
    const svg = output.querySelector('svg'); if (!svg) throw new Error('missing svg');
    preview.replaceChildren(output); lastSvg = svg; currentValid = true; setStatus('');
  } catch {currentValid = false; setStatus('invalid');}
  updateButtons();
}
function scheduleRender() {clearTimeout(renderTimer); currentValid = false; updateButtons(); renderTimer = setTimeout(render, 120);}
let suggestionValue = '', suggestionCursor = -1, suggestionEnd = -1, dismissed = false, suggestionTouch = null;
if (new URLSearchParams(location.search).get('diagnose') === '1') {
  import('./diagnostics.js?v=20261231-1').then(({startDiagnostics}) => startDiagnostics(editor, suggestions, () => ({composing, dismissed, matches: matches.length}))).catch(() => { console.error('Local diagnostics could not load.'); });
}
function rememberSelection() {suggestionValue = editor.value; suggestionCursor = editor.selectionStart; suggestionEnd = editor.selectionEnd;}
function clearSuggestionTouch() {if (suggestionTouch) suggestionTouch.handled(); suggestionTouch = null;}
function hideSuggestions() {clearSuggestionTouch(); suggestions.hidden = true; suggestions.replaceChildren(); editor.removeAttribute('aria-activedescendant'); matches = [];}
function canChoose(command) {return !composing && editor.selectionStart === editor.selectionEnd && completions(editor.value, editor.selectionStart).includes(command);}
function choose(command) {if (!canChoose(command)) {hideSuggestions(); return;} const result = applyCompletion(editor.value, editor.selectionStart, command); editor.value = result.value; editor.focus(); editor.setSelectionRange(result.cursor, result.cursor); rememberSelection(); hideSuggestions(); scheduleRender();}
function showSuggestions() {
  clearSuggestionTouch();
  rememberSelection();
  if (document.activeElement !== editor || composing || editor.selectionStart !== editor.selectionEnd) {hideSuggestions(); return;}
  matches = completions(editor.value, editor.selectionStart); active = 0; suggestions.replaceChildren();
  if (!matches.length) {hideSuggestions(); return;}
  const argument = /\\(?:begin|end)\{[A-Za-z*]*$/.test(editor.value.slice(0, editor.selectionStart));
  matches.forEach((name, index) => {
    const button = document.createElement('button'); button.type = 'button'; button.id = 'suggestion-' + index; button.setAttribute('role','option'); button.textContent = (argument ? '' : '\\') + name;
    let touchHandled = false;
    button.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch') {touchHandled = false; event.preventDefault(); return;}
      if (!event.isPrimary || !canChoose(name)) return;
      // Suppress compatibility mouse down/up before the option disappears on pointerup;
      // pointer events still allow scrolling, cancellation and tap validation.
      event.preventDefault();
      touchHandled = false;
      suggestionTouch = {id:event.pointerId, button, name, x:event.clientX, y:event.clientY, value:editor.value, start:editor.selectionStart, end:editor.selectionEnd, moved:false, handled:() => {touchHandled = true;}};
    });
    // A zero-detail click can be keyboard/assistive activation, not a touch's compatibility click.
    button.addEventListener('click', event => {
      if (!button.isConnected || suggestions.hidden) return;
      if (touchHandled && event.detail !== 0) {touchHandled = false; return;}
      choose(name);
    });
    suggestions.append(button);
  });
  suggestions.hidden = false; markActive();
}
function markActive() {Array.from(suggestions.children).forEach((el, i) => {el.classList.toggle('active', i === active); el.setAttribute('aria-selected', String(i === active));}); editor.setAttribute('aria-activedescendant','suggestion-' + active);}
editor.addEventListener('compositionstart', () => {composing = true; hideSuggestions();});
editor.addEventListener('compositionend', () => {composing = false; dismissed = false; scheduleRender(); showSuggestions();});
editor.addEventListener('input', () => {if (!composing) {dismissed = false; scheduleRender(); showSuggestions();}});
editor.addEventListener('focus', rememberSelection);
editor.addEventListener('blur', () => {if (!suggestionTouch) hideSuggestions();});
document.addEventListener('pointermove', event => {
  const touch = suggestionTouch;
  if (touch && event.pointerId === touch.id && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 10) touch.moved = true;
}, true);
let completedTouchId = null, completedTouchTimer = null;
document.addEventListener('pointerdown', () => {completedTouchId = null; clearTimeout(completedTouchTimer);}, true);
document.addEventListener('click', event => {
  if (completedTouchId === null || !event.isTrusted || event.pointerType !== 'touch' || event.pointerId !== completedTouchId) return;
  completedTouchId = null; clearTimeout(completedTouchTimer);
  event.preventDefault(); event.stopImmediatePropagation();
}, true);
document.addEventListener('pointerup', event => {
  const touch = suggestionTouch;
  if (!touch || event.pointerId !== touch.id) return;
  suggestionTouch = null; touch.handled();
  const target = document.elementFromPoint(event.clientX, event.clientY);
  if (!touch.moved && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) <= 10 && touch.button.contains(target) && editor.value === touch.value && editor.selectionStart === touch.start && editor.selectionEnd === touch.end && canChoose(touch.name)) {
    completedTouchId = touch.id;
    clearTimeout(completedTouchTimer);
    completedTouchTimer = setTimeout(() => {completedTouchId = null;}, 1000);
    choose(touch.name);
  }
  else if (document.activeElement !== editor) hideSuggestions();
}, true);
document.addEventListener('pointercancel', event => {
  if (!suggestionTouch || event.pointerId !== suggestionTouch.id) return;
  suggestionTouch.handled(); suggestionTouch = null;
  if (document.activeElement !== editor) hideSuggestions();
}, true);
editor.addEventListener('click', () => {dismissed = false; showSuggestions();});
function selectionChanged() {
  if (document.activeElement !== editor || composing) return;
  if (editor.selectionStart === suggestionCursor && editor.selectionEnd === suggestionEnd && editor.value === suggestionValue) return;
  if (dismissed) {rememberSelection(); return;}
  showSuggestions();
}
editor.addEventListener('selectionchange', selectionChanged);
editor.addEventListener('select', selectionChanged);
editor.addEventListener('keyup', event => {if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) selectionChanged();});
editor.addEventListener('keydown', event => {if (composing || event.isComposing || suggestions.hidden) return; if (event.key === 'Tab' && !event.shiftKey) {if (!canChoose(matches[active])) {hideSuggestions(); return;} event.preventDefault(); choose(matches[active]);} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {event.preventDefault(); active = (active + (event.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length; markActive();} else if (event.key === 'Escape') {dismissed = true; hideSuggestions();}});
document.addEventListener('pointerdown', e => {if (!e.target.closest('.editor-wrap')) hideSuggestions();});
document.querySelectorAll('[data-lang]').forEach(button => button.addEventListener('click', () => {lang = button.dataset.lang; savePreference(storage,'language',lang); language();}));
document.querySelectorAll('[name="format"]').forEach(el => {el.checked = el.value === format; el.addEventListener('change', () => {format = el.value; savePreference(storage,'format',format);});});
function svgBlob() {
  if (!currentValid || !lastSvg) throw new Error('no valid equation');
  const clone = lastSvg.cloneNode(true); const view = clone.getAttribute('viewBox').trim().split(/[ ,]+/).map(Number);
  if (view.length !== 4 || view.some(n => !Number.isFinite(n)) || view[2] <= 0 || view[3] <= 0) throw new Error('invalid dimensions');
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg'); clone.setAttribute('width', String(Math.ceil(view[2] / 1000 * 32))); clone.setAttribute('height', String(Math.ceil(view[3] / 1000 * 32))); clone.style.color = '#111111';
  return new Blob([new XMLSerializer().serializeToString(clone)], {type:'image/svg+xml'});
}
// MathJax's SVG viewBox uses 1000 units per em. A 12pt em at 600dpi is 100 pixels.
function pngBlob(svg) {
  return (async () => {
    const doc = new DOMParser().parseFromString(await svg.text(), 'image/svg+xml');
    const root = doc.documentElement;
    const view = (root.getAttribute('viewBox') || '').trim().split(/[ ,]+/).map(Number);
    if (view.length !== 4 || view.some(n => !Number.isFinite(n)) || view[2] <= 0 || view[3] <= 0) throw Error('invalid dimensions');
    const width = Math.ceil(view[2] / 10), height = Math.ceil(view[3] / 10);
    // Reject before allocating a canvas or decoding an oversized image.
    if (width > 32767 || height > 32767 || width * height > 16000000) throw Error('image too large');
    root.setAttribute('width', String(width)); root.setAttribute('height', String(height));
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], {type:'image/svg+xml'}));
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {img.onload = resolve; img.onerror = () => reject(Error('image failed')); img.src = url;});
      const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d'); if (!context) throw Error('canvas unavailable');
      context.drawImage(img, 0, 0, width, height);
      const png = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('conversion failed')), 'image/png'));
      return await pngWithDensity(png);
    } finally {URL.revokeObjectURL(url);}
  })();
}
async function pngWithDensity(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 33 || ![137,80,78,71,13,10,26,10].every((v, i) => bytes[i] === v)) throw Error('invalid PNG');
  const chunk = new Uint8Array(21), fields = new DataView(chunk.buffer);
  fields.setUint32(0, 9); chunk.set([112,72,89,115], 4); fields.setUint32(8, 23622); fields.setUint32(12, 23622); chunk[16] = 1;
  let crc = 0xffffffff;
  for (let i = 4; i < 17; i++) {crc ^= chunk[i]; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);}
  fields.setUint32(17, (crc ^ 0xffffffff) >>> 0);
  const parts = [bytes.subarray(0, 8)]; let p = 8, foundHeader = false, foundEnd = false;
  while (p + 12 <= bytes.length) {
    const length = data.getUint32(p), end = p + 12 + length;
    if (end > bytes.length) throw Error('invalid PNG chunk');
    const type = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
    if (!foundHeader) {if (type !== 'IHDR' || length !== 13) throw Error('invalid PNG header'); foundHeader = true; parts.push(bytes.subarray(p, end), chunk);}
    else if (type !== 'pHYs') parts.push(bytes.subarray(p, end));
    p = end;
    if (type === 'IEND') {foundEnd = true; break;}
  }
  if (!foundEnd || p !== bytes.length) throw Error('invalid PNG end');
  return new Blob(parts, {type:'image/png'});
}
async function writeImage(type, promise) {await navigator.clipboard.write([new ClipboardItem({[type]:promise})]);}
$('copy').addEventListener('click', async () => {try {const svg = svgBlob(); if (!navigator.clipboard?.write || !window.ClipboardItem) throw Error('clipboard unavailable'); if (format === 'svg') {if (ClipboardItem.supports?.('image/svg+xml') === false) {await writeImage('image/png', pngBlob(svg)); toast('fallback'); return;} try {await writeImage('image/svg+xml', Promise.resolve(svg)); toast('copied'); return;} catch {await writeImage('image/png', pngBlob(svg)); toast('fallback'); return;}} await writeImage('image/png', pngBlob(svg)); toast('copied');} catch {toast('failed');}});
$('download').addEventListener('click', async () => {try {const selectedFormat = format; const svg = svgBlob(); const blob = selectedFormat === 'svg' ? svg : await pngBlob(svg); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'instantex.' + selectedFormat; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);} catch {toast('downloadFailed');}});
language(); updateButtons();
window.addEventListener('load', async () => {try {await MathJax.startup.promise; render();} catch {setStatus('unavailable');}});
