import {completions, applyCompletion, readPreference, savePreference, safeTex} from './core.js';
const $ = id => document.getElementById(id);
const editor = $('editor'), preview = $('preview'), suggestions = $('suggestions');
const strings = {
  en: {eyebrow:'A LITTLE SPACE FOR BIG IDEAS',heading:'LaTeX, instantly.',intro:'Write an equation. Copy it anywhere.',workspace:'Equation editor',input:'YOUR LATEX',hint:'Type a command to get suggestions',editorHelp:'Tip: Use Tab to complete a command.',preview:'LIVE PREVIEW',previewLabel:'Equation preview',live:'LIVE',format:'COPY FORMAT',transparent:'transparent',vector:'vector',download:'Download',copy:'Copy image',footnote:'Your equations stay in your browser.',footer:'Made for your next idea.',invalid:'Invalid LaTeX. Showing the last valid equation.',tooLong:'Input is limited to 5,000 characters. Showing the last valid equation.',unavailable:'Math rendering could not load. Check your connection and reload.',empty:'Enter an equation to get started.',copied:'Copied to clipboard.',fallback:'SVG copy is unavailable; copied as PNG instead.',failed:'Copy failed. Select PNG and copy again, or use Download.',downloadFailed:'Download failed. Please try again.'},
  ko: {eyebrow:'아이디어를 위한 작은 공간',heading:'LaTeX, 바로 완성.',intro:'수식을 작성하고 원하는 곳에 복사하세요.',workspace:'수식 편집기',input:'LATEX 입력',hint:'명령어를 입력하면 추천해 드려요',editorHelp:'팁: Tab 키로 명령어를 완성하세요.',preview:'실시간 미리보기',previewLabel:'수식 미리보기',live:'실시간',format:'복사 형식',transparent:'투명 배경',vector:'벡터',download:'다운로드',copy:'이미지 복사',footnote:'수식은 브라우저에만 저장됩니다.',footer:'다음 아이디어를 위해.',invalid:'LaTeX 오류가 있습니다. 마지막으로 유효한 수식을 표시합니다.',tooLong:'입력은 5,000자로 제한됩니다. 마지막으로 유효한 수식을 표시합니다.',unavailable:'수식 렌더러를 불러오지 못했습니다. 연결을 확인하고 새로고침하세요.',empty:'수식을 입력해 주세요.',copied:'클립보드에 복사했습니다.',fallback:'SVG 복사를 지원하지 않아 PNG로 복사했습니다.',failed:'복사하지 못했습니다. PNG를 선택해 다시 복사하거나 다운로드해 주세요.',downloadFailed:'다운로드하지 못했습니다. 다시 시도해 주세요.'}
};
let storage; try {storage = window.localStorage;} catch {storage = null;}
let lang = readPreference(storage, 'language', 'en', ['en','ko']);
let format = readPreference(storage, 'format', 'png', ['png','svg']);
let lastSvg = null, currentValid = false, renderTimer, active = 0, matches = [], composing = false, toastTimer, statusKey = '';
const t = key => strings[lang][key];
function setStatus(key) {statusKey = key; $('render-status').textContent = key ? t(key) : '';}
function language() {document.documentElement.lang = lang; $('language').value = lang; document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n)); document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria))); setStatus(statusKey);}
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
function hideSuggestions() {suggestions.hidden = true; suggestions.replaceChildren(); editor.removeAttribute('aria-activedescendant'); matches = [];}
function choose(command) {const result = applyCompletion(editor.value, editor.selectionStart, command); editor.value = result.value; editor.focus(); editor.setSelectionRange(result.cursor, result.cursor); hideSuggestions(); scheduleRender();}
function showSuggestions() {
  if (composing || editor.selectionStart !== editor.selectionEnd) {hideSuggestions(); return;}
  matches = completions(editor.value, editor.selectionStart); active = 0; suggestions.replaceChildren();
  if (!matches.length) {hideSuggestions(); return;}
  matches.forEach((name, index) => {const button = document.createElement('button'); button.type = 'button'; button.id = 'suggestion-' + index; button.setAttribute('role','option'); button.textContent = '\\' + name; button.addEventListener('pointerdown', event => event.preventDefault()); button.addEventListener('click', () => choose(name)); suggestions.append(button);});
  suggestions.hidden = false; markActive();
}
function markActive() {Array.from(suggestions.children).forEach((el, i) => {el.classList.toggle('active', i === active); el.setAttribute('aria-selected', String(i === active));}); editor.setAttribute('aria-activedescendant','suggestion-' + active);}
editor.addEventListener('compositionstart', () => {composing = true; hideSuggestions();});
editor.addEventListener('compositionend', () => {composing = false; scheduleRender(); showSuggestions();});
editor.addEventListener('input', () => {if (!composing) {scheduleRender(); showSuggestions();}});
editor.addEventListener('click', showSuggestions);
editor.addEventListener('keydown', event => {if (composing || event.isComposing || suggestions.hidden) return; if (event.key === 'Tab' && !event.shiftKey) {event.preventDefault(); choose(matches[active]);} else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {event.preventDefault(); active = (active + (event.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length; markActive();} else if (event.key === 'Escape') hideSuggestions();});
document.addEventListener('pointerdown', e => {if (!e.target.closest('.editor-wrap')) hideSuggestions();});
$('language').addEventListener('change', e => {lang = e.target.value; savePreference(storage,'language',lang); language();});
document.querySelectorAll('[name="format"]').forEach(el => {el.checked = el.value === format; el.addEventListener('change', () => {format = el.value; savePreference(storage,'format',format);});});
function svgBlob() {
  if (!currentValid || !lastSvg) throw new Error('no valid equation');
  const clone = lastSvg.cloneNode(true); const view = clone.getAttribute('viewBox').trim().split(/[ ,]+/).map(Number);
  if (view.length !== 4 || view.some(n => !Number.isFinite(n)) || view[2] <= 0 || view[3] <= 0) throw new Error('invalid dimensions');
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg'); clone.setAttribute('width', String(Math.ceil(view[2] / 1000 * 32))); clone.setAttribute('height', String(Math.ceil(view[3] / 1000 * 32))); clone.style.color = '#111111';
  return new Blob([new XMLSerializer().serializeToString(clone)], {type:'image/svg+xml'});
}
function pngBlob(svg) {return new Promise((resolve,reject) => {const url = URL.createObjectURL(svg), img = new Image(); img.onload = () => {try {const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height; if (!canvas.width || !canvas.height || canvas.width * canvas.height > 16000000) throw Error('image too large'); canvas.getContext('2d').drawImage(img,0,0); canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('conversion failed')), 'image/png');} catch (error) {reject(error);} finally {URL.revokeObjectURL(url);}}; img.onerror = () => {URL.revokeObjectURL(url); reject(Error('image failed'));}; img.src = url;});}
async function writeImage(type, promise) {await navigator.clipboard.write([new ClipboardItem({[type]:promise})]);}
$('copy').addEventListener('click', async () => {try {const svg = svgBlob(); if (!navigator.clipboard?.write || !window.ClipboardItem) throw Error('clipboard unavailable'); if (format === 'svg') {if (ClipboardItem.supports?.('image/svg+xml') === false) {await writeImage('image/png', pngBlob(svg)); toast('fallback'); return;} try {await writeImage('image/svg+xml', Promise.resolve(svg)); toast('copied'); return;} catch {await writeImage('image/png', pngBlob(svg)); toast('fallback'); return;}} await writeImage('image/png', pngBlob(svg)); toast('copied');} catch {toast('failed');}});
$('download').addEventListener('click', async () => {try {const selectedFormat = format; const svg = svgBlob(); const blob = selectedFormat === 'svg' ? svg : await pngBlob(svg); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'instantex.' + selectedFormat; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);} catch {toast('downloadFailed');}});
language(); updateButtons();
window.addEventListener('load', async () => {try {await MathJax.startup.promise; render();} catch {setStatus('unavailable');}});
