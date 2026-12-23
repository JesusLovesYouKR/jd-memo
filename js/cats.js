// 할 일 분류. 할 일 탭의 도구 줄(매일 할 일 | 분류 칩), 할 일 줄의 분류 색, 분류별로 묶어 보기, 할 일을 고칠 때의 분류 칩, 분류 장(만들기, 이름, 색, 지우기).
// 분류는 store.plan.cats에 있고, 할 일은 분류 id를 g에 적는다(store.js). 분류를 하나도 만들지 않았으면 도구 줄의 '＋ 분류 만들기'와 고칠 때의 '＋ 새 분류'만 보인다.
//
//   도구 줄     매일 할 일 | 전체 · 분류들 · ＋. 분류 칩을 누르면 그 분류만 보이고(ui.cat), 그동안 적는 할 일은 그 분류로 들어간다
//   고칠 때     분류 없음 · 분류들 · ＋ 새 분류. '＋ 새 분류'를 누르면 그 자리에 이름 칸이 열리고, Enter로 만들면 그 할 일이 바로 그 분류가 된다
//   묶어 보기   설정 창에서 '분류별로 묶기'를 고르면(prefs.groupView) 전체를 볼 때 분류마다 제목을 달아 나눠 보인다. 제목을 누르면 접고 편다
//   분류 장     ＋나 설정 창의 '카테고리 수정'으로 연다. 이름은 그 자리에서 고치고, 색 동그라미를 누르면 다음 색으로 바뀐다

import { FEATURES, LIMITS, CAT_COLORS, CAT_CHART, ITEM_STATE, TOOLS_SCROLL } from './config.js';
import { TEXT } from './text.js';
import { EVT, emit } from './hub.js';
import { el, h, icon, setBehind } from './dom.js';
import { store, catOf, catColor, addCat, setCat, setCatOrder, removeCat, restoreCat, findItem, setItemCat, addItem, roomIn } from './store.js';
import { prefs, savePrefs, ui } from './state.js';
import { showToast } from './toast.js';
import { reducedMotion } from './device.js';

/* ───────── 묻기 ───────── */
export const catsOn = () => FEATURES.cats && store.plan.cats.length > 0;
// 할 일이 보이는 분류 id. 분류가 없거나 지운 분류를 가리키면 ''(분류 없음)
export const catKey = (it) => (it.g && catOf(it.g) ? it.g : '');
// 지금 칩으로 거르는 분류. 그 분류가 지워졌으면 전체로 돌아간다
export function filterCat() {
  if (ui.cat && !catOf(ui.cat)) ui.cat = '';
  return catsOn() ? ui.cat : '';
}
export const grouping = () => catsOn() && prefs.groupView && !filterCat();
// 목록에 보일 항목인지(칩으로 거르는 동안)
export const shown = (it) => { const f = filterCat(); return !f || catKey(it) === f; };
// 끌어 옮기기가 넘나들 수 없는 칸. 묶어 보기에서는 분류마다 다른 칸이다(reorder.js)
export const sectionOf = (it) => (grouping() ? catKey(it) : '');
// 할 일 줄에 분류 색을 입힌다(css/app.css의 [data-color])
export function paintRow(li, it) {
  const c = FEATURES.cats && it.g ? catOf(it.g) : null;
  if (c) li.dataset.color = catColor(c); else delete li.dataset.color;
}
// 할 일 글 끝에 붙는 분류 이름표. 전체를 한 목록으로 볼 때만 붙인다(칩으로 거르거나 묶어 볼 때는 이름이 이미 보인다).
// 색은 줄의 --c를 따른다. 화면 읽기 프로그램에는 '분류 업무'처럼 읽힌다
export function catTagEl(it, always) {
  const c = FEATURES.cats && it.g ? catOf(it.g) : null;
  if (!c || (!always && (filterCat() || grouping()))) return null;
  return h('span', { class: 'cat-tag' }, h('span', { class: 'sr', text: TEXT.cats.tagLabel }), c.name);
}
const foldKey = (g) => g || '-';
export const folded = (g) => prefs.fold.includes(foldKey(g));

/* ───────── 칩 줄 ───────── */
function chipEl(g, name, color, pressed, act) {
  return h('button', { type: 'button', class: 'cat' + (g || color ? '' : ' all'), 'data-act': act, 'data-g': g, 'data-color': color || null, 'aria-pressed': String(pressed) },
    color ? h('span', { class: 'cat-dot', 'aria-hidden': 'true' }) : null, name);
}
export function renderCatRow() {
  const cats = FEATURES.cats, rt = FEATURES.routines;
  el.todoTools.hidden = el.toolsBox.hidden = !cats && !rt;
  el.rtBtn.hidden = !rt;
  el.toolsSep.hidden = !(cats && rt);
  el.catRow.hidden = !cats;
  if (!cats) { el.catRow.replaceChildren(); return; }
  if (!catsOn()) {  // 아직 분류가 없다. 만드는 길만 보인다
    el.catRow.replaceChildren(h('button', { type: 'button', class: 'cat new', 'data-act': 'cat-open' }, icon('#i-plus'), TEXT.cats.make));
    return;
  }
  const f = filterCat();
  el.catRow.replaceChildren(chipEl('', TEXT.cats.all, '', f === '', 'cat-filter'),
    // '전체' 옆의 묶어 보기 버튼. ＋ 버튼과 같은 크기의 그림 버튼이라 줄이 길어지지 않는다(2026-12-18.4)
    h('button', { type: 'button', class: 'cat grp-toggle', 'data-act': 'group-toggle', 'aria-pressed': String(!!prefs.groupView), 'aria-label': TEXT.cats.groupToggle, title: TEXT.cats.groupToggle }, icon('#i-group')),
    ...store.plan.cats.map((c) => chipEl(c.id, c.name, catColor(c), f === c.id, 'cat-filter')),
    h('button', { type: 'button', class: 'cat more', 'data-act': 'cat-open', 'aria-label': TEXT.cats.manage, title: TEXT.cats.manage }, icon('#i-plus')));
  updateToolsArrows();
}
// 칩을 눌렀다. 같은 칩을 다시 누르면 전체로 돌아간다
export function setFilter(g) {
  ui.cat = g && g !== ui.cat && catOf(g) ? g : '';
  emit(EVT.RENDER);
  const b = el.catRow.querySelector(`[data-g="${CSS.escape(ui.cat)}"]`); if (b) { b.focus({ preventScroll: true }); revealInTools(b); }
}

/* ───────── 도구 줄이 넘칠 때 ─────────
   도구 줄은 한 줄이라 카테고리가 많거나 창이 좁으면 넘친다. 손가락으로는 옆으로 밀면 되지만 컴퓨터의 마우스로는 옆으로 굴릴 수 없다.
   그래서 넘친 쪽 끝에 화살표를 띄우고(누르면 줄 폭의 TOOLS_SCROLL.step만큼 민다), 마우스 휠을 위아래로 굴리면 옆으로 밀고,
   마우스로 끌어도 민다. 끝까지 밀었으면 휠은 목록에 넘긴다. 화살표는 손가락 기기에서도 보여 더 있다는 것을 알린다 */
let toolsDrag = null;  // 마우스로 끄는 중: { id, x, left, moved }
const toolsMax = () => el.todoTools.scrollWidth - el.todoTools.clientWidth;
export function updateToolsArrows() {
  const s = el.todoTools, max = toolsMax(), over = !el.toolsBox.hidden && max > 1;
  el.toolsPrev.hidden = !over || s.scrollLeft <= 1;
  el.toolsNext.hidden = !over || s.scrollLeft >= max - 1;
}
// 화살표를 눌렀다. dir은 -1(앞) 또는 1(뒤)
export function scrollTools(dir) {
  const s = el.todoTools;
  s.scrollBy({ left: dir * Math.max(40, s.clientWidth * TOOLS_SCROLL.step), behavior: reducedMotion() ? 'auto' : 'smooth' });
}
// 고른 칩이 화살표에 가리지 않게 줄을 민다. 화살표 폭은 css/app.css가 scroll-padding으로 준다
function revealInTools(b) {
  const s = el.todoTools, pad = parseFloat(getComputedStyle(s).scrollPaddingLeft) || 0;
  const r = b.getBoundingClientRect(), o = s.getBoundingClientRect();
  if (r.left < o.left + pad) s.scrollLeft -= o.left + pad - r.left;
  else if (r.right > o.right - pad) s.scrollLeft += r.right - (o.right - pad);
}
function toolsWheel(e) {
  if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;  // 확대, 옆으로 굴리기(트랙패드, Shift+휠)는 브라우저에 맡긴다
  const s = el.todoTools, max = toolsMax(); if (max <= 1) return;
  const d = e.deltaY * (e.deltaMode === 1 ? TOOLS_SCROLL.wheelLine : e.deltaMode === 2 ? s.clientWidth : 1);
  if ((d < 0 && s.scrollLeft <= 0) || (d > 0 && s.scrollLeft >= max - 1)) return;  // 끝이면 목록이 구른다
  e.preventDefault();
  s.scrollLeft += d;
}
function toolsDragStart(e) {
  if (e.pointerType !== 'mouse' || e.button !== 0 || toolsMax() <= 1) return;
  toolsDrag = { id: e.pointerId, x: e.clientX, left: el.todoTools.scrollLeft, moved: false };
}
function toolsDragMove(e) {
  const d = toolsDrag; if (!d || e.pointerId !== d.id) return;
  const dx = e.clientX - d.x, s = el.todoTools;
  if (!d.moved) {
    if (Math.abs(dx) < TOOLS_SCROLL.dragStart) return;
    d.moved = true; s.classList.add('dragging');
    try { s.setPointerCapture(e.pointerId); } catch { /* 이미 손을 뗐다 */ }
  }
  s.scrollLeft = d.left - dx;
}
// 끌었으면 손을 뗄 때 따라오는 누르기(click)를 삼켜, 끌다 놓은 칩이 눌리지 않게 한다
function toolsDragEnd(e) {
  const d = toolsDrag; if (!d || e.pointerId !== d.id) return;
  toolsDrag = null;
  const s = el.todoTools; s.classList.remove('dragging');
  if (!d.moved) return;
  const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
  s.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => s.removeEventListener('click', swallow, { capture: true }), 0);
}
export function initToolsScroll() {
  const s = el.todoTools;
  s.addEventListener('scroll', updateToolsArrows, { passive: true });
  s.addEventListener('wheel', toolsWheel, { passive: false });
  s.addEventListener('pointerdown', toolsDragStart);
  s.addEventListener('pointermove', toolsDragMove);
  s.addEventListener('pointerup', toolsDragEnd);
  s.addEventListener('pointercancel', toolsDragEnd);
  // 창 폭이 바뀌거나, 칩이 늘고 줄거나, 글꼴이 늦게 와서 칩 폭이 바뀔 때
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(updateToolsArrows); ro.observe(s); ro.observe(el.catRow); }
  updateToolsArrows();
}

/* ───────── 묶어 보기 ───────── */
// 분류마다 제목 줄과 그 분류의 할 일 줄들. 분류 장의 차례대로, 분류 없음은 맨 끝. 접힌 분류는 제목만 보인다
export function groupedRows(items, rowEl) {
  const out = [];
  for (const g of [...store.plan.cats.map((c) => c.id), '']) {
    const its = items.filter((it) => catKey(it) === g); if (!its.length) continue;
    const c = catOf(g), name = c ? c.name : TEXT.cats.none, open = !folded(g);
    const done = its.filter((it) => it.state === ITEM_STATE.DONE).length;
    // 제목 줄: [● 이름](접고 펴기) [＋](그 자리에서 더하기) [0/2 ⌄](접고 펴기를 마우스로도 누르게. Tab과 화면 읽기에서는 빼고 앞 버튼이 수를 읽어 준다)
    out.push(h('li', { class: 'grp', 'data-color': c ? catColor(c) : null },
      h('button', { type: 'button', class: 'grp-btn', 'data-act': 'grp-fold', 'data-g': g, 'aria-expanded': String(open), 'aria-label': `${open ? TEXT.cats.fold(name) : TEXT.cats.unfold(name)}, ${TEXT.cats.groupCount(done, its.length)}` },
        c ? h('span', { class: 'cat-dot', 'aria-hidden': 'true' }) : null, h('span', { text: name })),
      FEATURES.groupAdd ? grpAddBtn(g, c) : null,
      h('span', { class: 'grp-rest', 'data-act': 'grp-fold', 'data-g': g, 'aria-hidden': 'true' },
        h('span', { class: 'grp-n', text: TEXT.cats.groupCount(done, its.length) }), icon('#i-down'))));
    if (open) { out.push(...its.map(rowEl)); if (ui.grpAdd === g) out.push(grpAdderEl(g, c)); }
  }
  return out;
}

/* ───────── 묶어 볼 때 그 자리에서 더하기(2026-12-18.1) ─────────
   묶음 제목의 ＋를 누르면 그 묶음 끝에 적는 칸이 열린다. Enter를 누르면 그 분류의 할 일이 되고, 칸은 열린 채 남아 이어서 적을 수 있다.
   Esc를 누르면 적던 글을 버리고 닫는다. 칸 밖을 누르면 닫히는데, 적어 둔 글이 있으면 더하고 닫는다.
   '카테고리 없음' 묶음의 ＋는 분류 없이 더한다. 열린 묶음은 ui.grpAdd(분류 id, 분류 없음은 '', 닫혔으면 null),
   적던 글은 ui.grpAddText에 둔다. 목록을 다시 그려도 칸과 글과 커서가 그대로 돌아오게 하려는 것이다(js/todo.js의 renderTodo) */
const keepFocus = (e) => e.preventDefault();  // ＋를 눌러도 지금 적던 칸에서 커서가 빠지지 않게. 빠지면 그 칸이 먼저 닫혀 다시 그려지고, 누른 ＋가 사라진다
function grpAddBtn(g, c) {
  const label = c ? TEXT.cats.addTo(c.name) : TEXT.cats.addToNone;
  const b = h('button', { type: 'button', class: 'grp-add', 'data-act': 'grp-add', 'data-g': g, 'aria-label': label, title: label }, icon('#i-plus'));
  b.addEventListener('pointerdown', keepFocus); b.addEventListener('mousedown', keepFocus);
  return b;
}
function grpAdderEl(g, c) {
  const inp = h('input', {
    class: 'txt-edit grp-input', type: 'text', maxlength: String(LIMITS.itemText), autocomplete: 'off', enterkeyhint: 'enter',
    placeholder: c ? TEXT.todo.placeholderIn(c.name) : TEXT.todo.placeholder, 'aria-label': c ? TEXT.cats.adderLabel(c.name) : TEXT.cats.adderLabelNone,
  });
  inp.value = ui.grpAddText || '';
  inp.addEventListener('input', () => { ui.grpAddText = inp.value; });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); commitGrpAdd(true); }  // 한글을 조합하는 중의 Enter는 넘긴다
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeGrpAdder(); }
  });
  // 칸 밖을 누르면 닫는다. 다시 그리느라 빠진 칸(새 칸이 커서를 받는다)이나 커서가 돌아온 칸은 그냥 둔다
  inp.addEventListener('blur', () => setTimeout(() => { if (inp.isConnected && inp.ownerDocument.activeElement !== inp) commitGrpAdd(false); }, 0));
  return h('li', { class: 'grp-adder', 'data-g': g, 'data-color': c ? catColor(c) : null }, h('span', { class: 'grp-adder-mark', 'aria-hidden': 'true' }, icon('#i-plus')), inp);
}
// ＋를 눌렀다. 다른 묶음의 칸이 열려 있었으면 적던 글을 그 분류로 더하고 닫은 뒤 연다
export function openGrpAdder(g) {
  if (ui.grpAdd != null && ui.grpAdd !== g) commitGrpAdd(false);
  if (ui.grpAdd !== g) { ui.grpAdd = g; ui.grpAddText = ''; }
  unfold(g); emit(EVT.RENDER); focusGrpAdder();
}
// 적은 글을 그 분류의 할 일로 더한다. keep이면 칸을 열어 둔다(Enter), 아니면 닫는다(칸 밖을 눌렀을 때)
export function commitGrpAdd(keep) {
  const g = ui.grpAdd; if (g == null) return;
  const inp = el.list.querySelector('.grp-input'), v = (inp ? inp.value : ui.grpAddText || '').trim();
  let added = null;
  if (v) {
    if (!roomIn(ui.day)) { showToast(TEXT.todo.full(LIMITS.itemsPerDay)); if (keep) return; }  // 가득 찬 날. Enter면 적던 글을 칸에 그대로 둔다
    else { added = addItem(ui.day, v.slice(0, LIMITS.itemText), null, g); ui.grpAddText = ''; }
  } else if (keep) return;  // 빈 칸의 Enter는 아무것도 하지 않는다
  if (!keep) { ui.grpAdd = null; ui.grpAddText = ''; }
  emit(EVT.RENDER);
  const li = added && el.list.querySelector(`.row[data-id="${CSS.escape(added.id)}"]`);
  if (li) li.classList.add('in');
  if (keep) focusGrpAdder();
}
export function closeGrpAdder() {
  if (ui.grpAdd == null) return;
  const g = ui.grpAdd; ui.grpAdd = null; ui.grpAddText = '';
  emit(EVT.RENDER);
  const b = el.list.querySelector(`.grp-add[data-g="${CSS.escape(g)}"]`); if (b) b.focus({ preventScroll: true });
}
// 열린 칸에 커서를 두고, 칸이 목록의 보이는 곳 안에 오게 민다(js/todo.js의 renderTodo가 다시 그린 뒤에도 부른다)
export function focusGrpAdder() {
  const inp = el.list.querySelector('.grp-input'); if (!inp) return;
  inp.focus({ preventScroll: true }); const n = inp.value.length; inp.setSelectionRange(n, n);
  const r = inp.closest('.grp-adder').getBoundingClientRect(), b = el.list.getBoundingClientRect();
  if (r.bottom > b.bottom) el.list.scrollTop += r.bottom - b.bottom; else if (r.top < b.top) el.list.scrollTop -= b.top - r.top;
}
export function toggleFold(g) {
  const k = foldKey(g);
  prefs.fold = folded(g) ? prefs.fold.filter((x) => x !== k) : [...prefs.fold, k];
  savePrefs(); emit(EVT.RENDER);
  const b = el.list.querySelector(`.grp-btn[data-g="${CSS.escape(g)}"]`); if (b) b.focus({ preventScroll: true });
}
export function unfold(g) { if (folded(g)) { prefs.fold = prefs.fold.filter((x) => x !== foldKey(g)); savePrefs(); } }
// 설정 창의 '한 목록으로 / 분류별로 묶기'
// 칩 줄의 묶어 보기 버튼. 켤 때 칩으로 거르는 중이었으면 거르기를 풀어 묶인 목록이 바로 보이게 한다
export function toggleGroupView() {
  const on = !prefs.groupView;
  if (on) ui.cat = '';
  setGroupView(on);
  const b = el.catRow.querySelector('.grp-toggle'); if (b) b.focus({ preventScroll: true });
}
export function setGroupView(on) {
  prefs.groupView = on; savePrefs();
  for (const b of el.pop.querySelectorAll('[data-act="group-view"]')) b.setAttribute('aria-checked', String((b.dataset.on === '1') === on));
  emit(EVT.RENDER);
}

/* ───────── 할 일을 고칠 때의 분류 칩 ─────────
   고치는 칸 아래에 붙는다. 칩을 눌러도 고치는 칸에서 커서가 빠지지 않게 누르는 순간의 기본 동작을 막는다(빠지면 고치기가 끝난다) */
export function editCatsEl(it) {
  if (!FEATURES.cats) return null;
  const g = catKey(it), more = store.plan.cats.length < LIMITS.cats;
  const box = h('div', { class: 'cats edit-cats' + (catsOn() ? '' : ' lone'), role: 'group', 'aria-label': TEXT.cats.pickLabel(it.text) },
    ...(catsOn() ? [chipEl('', TEXT.cats.none, '', g === '', 'item-cat'), ...store.plan.cats.map((c) => chipEl(c.id, c.name, catColor(c), g === c.id, 'item-cat'))] : []),
    more ? h('button', { type: 'button', class: 'cat new', 'data-act': 'item-cat-new' }, icon('#i-plus'), TEXT.cats.newChip) : null);
  const keep = (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); };  // 칩을 눌러도 고치는 칸의 커서를 지킨다. 새 분류 이름 칸은 커서를 받아야 한다
  box.addEventListener('pointerdown', keep);
  box.addEventListener('mousedown', keep);
  return box;
}
// 고치는 줄의 분류 칩을 새로 만든다(새 분류를 만든 뒤)
function refreshEditCats(li) {
  const it = findItem(ui.day, li.dataset.id), box = li.querySelector('.edit-cats'); if (!it || !box) return;
  const fresh = editCatsEl(it); if (fresh) box.replaceWith(fresh); else box.remove();
  paintRow(li, it);
}
// '＋ 새 분류'를 눌렀다. 그 자리에 이름 칸을 연다. Enter면 만들어 이 할 일에 붙이고 고치는 칸으로 돌아간다. Esc면 그만둔다.
// 이름을 적은 채 줄 밖을 누르면 만들어 붙이고 고치기를 마친다(leave). 같은 이름의 분류가 이미 있으면 그 분류를 붙인다
export function startNewCat(li, leave) {
  const chip = li.querySelector('.edit-cats .cat.new'); if (!chip) return;
  if (store.plan.cats.length >= LIMITS.cats) { showToast(TEXT.cats.full(LIMITS.cats)); return; }
  const inp = h('input', { type: 'text', class: 'cat-new-input', maxlength: String(LIMITS.catName), placeholder: TEXT.cats.newName, 'aria-label': TEXT.cats.newName, autocomplete: 'off', enterkeyhint: 'done' });
  chip.replaceWith(inp); inp.focus();
  let over = false;
  const back = () => { const t = li.querySelector('.txt-edit'); if (t) t.focus(); };
  const make = () => {
    const v = inp.value.trim().slice(0, LIMITS.catName); if (!v) return;
    const c = store.plan.cats.find((x) => x.name === v) || addCat(v); if (!c) return;
    setItemCat(ui.day, li.dataset.id, c.id);
  };
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); over = true; make(); refreshEditCats(li); back(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); over = true; refreshEditCats(li); back(); }
  });
  inp.addEventListener('blur', (e) => {
    if (over) return;
    over = true; make();
    if (e.relatedTarget && li.contains(e.relatedTarget)) { refreshEditCats(li); back(); } else leave();
  });
}
// 고치는 중인 할 일(li)의 분류를 g로 바꾼다. 줄의 색과 칩의 눌림만 그 자리에서 바꾼다(다시 그리면 고치는 칸이 사라진다)
export function pickItemCat(li, g) {
  const it = findItem(ui.day, li.dataset.id); if (!it) return;
  setItemCat(ui.day, it.id, catOf(g) ? g : '');
  paintRow(li, it);
  for (const b of li.querySelectorAll('[data-act="item-cat"]')) b.setAttribute('aria-pressed', String(b.dataset.g === catKey(it)));
  const inp = li.querySelector('.txt-edit'); if (inp) inp.focus();
}

/* ───────── 분류 장 ───────── */
export function openCats() {
  if (ui.sheet || !FEATURES.cats) return;
  ui.sheet = 'cats';
  el.catSheet.hidden = false; setBehind(true);
  renderCatSheet(true);
  el.catSheet.focus();
}
export function closeCats(refocus) {
  if (ui.sheet !== 'cats') return;
  const a = el.catSheet.ownerDocument.activeElement;
  if (a && a.classList && a.classList.contains('cat-name')) a.blur();  // 고치던 이름을 저장한다
  ui.sheet = null; ui.catChart = null;
  el.catSheet.hidden = true; setBehind(ui.reminder);
  emit(EVT.RENDER);
  if (refocus) { const b = el.catRow.hidden ? el.input : el.catRow.querySelector('.more, .new'); if (b) b.focus(); }
}
function catItemEl(c) {
  const name = h('input', { type: 'text', class: 'cat-name', value: c.name, maxlength: String(LIMITS.catName), autocomplete: 'off', enterkeyhint: 'done', 'aria-label': TEXT.cats.nameLabel(c.name) });
  name.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); name.blur(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); name.value = c.name; name.blur(); }
  });
  name.addEventListener('change', () => {  // 다른 곳을 누르거나 Enter. 비우거나 같은 이름이 있으면 원래 이름으로 돌린다
    const v = name.value.trim(), cur = catOf(c.id); if (!cur) return;
    if (!v || store.plan.cats.some((x) => x.id !== c.id && x.name === v)) { if (v) showToast(TEXT.cats.same); name.value = cur.name; return; }
    setCat(c.id, { name: v }); name.value = v; name.setAttribute('aria-label', TEXT.cats.nameLabel(v));
  });
  const open = ui.catChart === c.id, chartId = 'cat-chart-' + c.id;
  return h('li', { class: 'cat-item', 'data-id': c.id, 'data-color': catColor(c) },
    h('button', { type: 'button', class: 'cat-grip', 'aria-label': TEXT.cats.moveLabel(c.name), title: TEXT.cats.moveHint }, icon('#i-grip')),
    h('button', { type: 'button', class: 'cat-swatch', 'data-act': 'cat-color', 'aria-expanded': String(open), 'aria-controls': chartId, 'aria-label': TEXT.cats.colorLabel(c.name), title: TEXT.cats.colorLabel(c.name) }),
    name,
    h('button', { type: 'button', class: 'ico del', 'data-act': 'cat-del', 'aria-label': TEXT.cats.deleteLabel(c.name) }, icon('#i-x')),
    open ? chartEl(catColor(c), c.id, TEXT.cats.chartLabel(c.name), 'cat-pick', chartId) : null);
}

/* ───────── 컬러차트(2026-12-18.3) ─────────
   카테고리 장의 색 동그라미를 누르면 그 줄 아래에 스물네 색의 차트가 열리고, 누른 색이 바로 그 카테고리의 색이 된다.
   새 카테고리를 적는 칸 앞에도 색 동그라미가 있어, 만들기 전에 색을 고를 수 있다(고르지 않으면 아직 쓰지 않은 첫 색).
   스물네 색은 언제나 모두 고를 수 있다. 다른 카테고리가 쓰는 색이면 칸의 이름에 그 카테고리를 함께 적어 알릴 뿐이다. 2026-12-18.5까지는 그런 색을
   흐리게 두고 막았는데, 카테고리가 여덟이면 일곱 색이 늘 막혀 '선택되지 않는 색이 있다'는 의견이 거듭 왔다(2026-12-23.1에 막지 않게 고침).
   한 번에 차트 하나만 열린다(ui.catChart) */
function chartEl(cur, owner, label, act, id) {
  const others = store.plan.cats.filter((x) => x.id !== owner);
  return h('div', { class: 'cat-chart', id, role: 'radiogroup', 'aria-label': label },
    ...CAT_CHART.filter((x) => CAT_COLORS.includes(x)).map((col) => {
      const color = TEXT.cats.colorNames[col] || col, also = others.filter((x) => catColor(x) === col).map((x) => x.name);
      const name = also.length ? TEXT.cats.colorAlso(color, also) : color;
      return h('button', { type: 'button', class: 'cat-chart-sw', role: 'radio', 'data-act': act, 'data-color': col, 'aria-checked': String(col === cur), 'aria-label': name, title: name });
    }));
}
// 새 카테고리가 받을 색: 고른 색이 있으면 그 색, 없으면 아직 쓰지 않은 첫 색
function newCatColor() {
  const used = new Set(store.plan.cats.map(catColor)), want = ui.newCatColor;
  return (CAT_COLORS.includes(want) && want) || CAT_COLORS.find((x) => !used.has(x)) || CAT_COLORS[0];
}
function renderNewChart() {
  const col = newCatColor(), open = ui.catChart === 'new';
  el.catNewColor.dataset.color = col;
  el.catNewColor.setAttribute('aria-expanded', String(open));
  el.catNewColor.hidden = store.plan.cats.length >= LIMITS.cats;
  el.catNewChart.hidden = !open;
  el.catNewChart.replaceChildren(...(open ? chartEl(col, null, '', 'cat-pick-new', '').children : []));
}
// 이름 칸에 커서가 있으면 먼저 빼서 고친 이름을 저장한다. 그대로 두면 장을 다시 그리지 않는다(renderCatSheet).
// 사파리는 버튼을 눌러도 커서를 옮기지 않아서, 이름을 고치다 색 동그라미를 누르면 커서가 이름 칸에 남는다
function leaveName() {
  const a = el.catSheet.ownerDocument.activeElement;
  if (a && a.classList && a.classList.contains('cat-name') && el.catList.contains(a)) a.blur();
}
// 색 동그라미를 눌렀다. 같은 것을 다시 누르면 닫는다. key: 분류 id 또는 'new'
export function toggleCatChart(key) {
  leaveName();
  ui.catChart = ui.catChart === key ? null : key;
  renderCatSheet();
  const chart = key === 'new' ? el.catNewChart : el.catList.querySelector(`.cat-item[data-id="${CSS.escape(key)}"] .cat-chart`);
  const back = key === 'new' ? el.catNewColor : el.catList.querySelector(`.cat-item[data-id="${CSS.escape(key)}"] .cat-swatch`);
  const b = ui.catChart === key && chart && !chart.hidden ? chart.querySelector('[aria-checked="true"]') || chart.querySelector('.cat-chart-sw') : back;
  if (b) b.focus({ preventScroll: false });
}
export function closeCatChart() {
  const key = ui.catChart; if (key == null) return;
  leaveName(); ui.catChart = null; renderCatSheet();
  const back = key === 'new' ? el.catNewColor : el.catList.querySelector(`.cat-item[data-id="${CSS.escape(key)}"] .cat-swatch`);
  if (back) back.focus();
}
// 차트에서 색을 골랐다. 그 카테고리의 색이 되고 차트는 닫힌다
export function pickCatColor(btn) {
  const li = btn.closest('.cat-item'), c = li && catOf(li.dataset.id), col = btn.dataset.color;
  if (!c || !CAT_COLORS.includes(col)) return;
  leaveName();
  if (col !== c.color) setCat(c.id, { color: col });  // 이 판이 모르는 색이었으면(catColor로 첫 색에 칠해 보인다) 고른 색으로 바꾼다
  ui.catChart = null; renderCatSheet(); emit(EVT.RENDER);
  const back = el.catList.querySelector(`.cat-item[data-id="${CSS.escape(c.id)}"] .cat-swatch`); if (back) back.focus();
}
export function pickNewColor(btn) {
  if (!CAT_COLORS.includes(btn.dataset.color)) return;
  ui.newCatColor = btn.dataset.color; ui.catChart = null; renderCatSheet();
  el.catInput.focus();
}
// 그릴 것이 그대로면 줄을 새로 만들지 않는다. 누르는 도중(마우스를 누르고 떼는 사이)에 다른 창이나 계정의 소식으로 다시 그리면
// 누르던 색 칸이 새것으로 바뀌어 누르기(click)가 사라지기 때문이다. force는 그림은 그대로인데 줄의 모양만 되돌려야 할 때(끌기를 마쳤을 때)
let sheetSig = '';
export function renderCatSheet(force) {
  if (ui.sheet !== 'cats' || catDrag) return;  // 끄는 중에는 줄을 새로 만들지 않는다(놓을 때 다시 그린다)
  const a = el.catSheet.ownerDocument.activeElement;
  if (a && a.classList && a.classList.contains('cat-name') && el.catList.contains(a)) return;  // 이름을 고치는 중에는 칸을 새로 만들지 않는다(쓰던 글이 사라진다)
  const cats = store.plan.cats;
  if (ui.catChart != null && ui.catChart !== 'new' && !catOf(ui.catChart)) ui.catChart = null;  // 차트를 연 카테고리가 지워졌다
  const sig = JSON.stringify([ui.catChart, newCatColor(), cats.map((x) => [x.id, x.name, x.color])]);
  if (!force && sig === sheetSig) return;
  sheetSig = sig;
  el.catList.replaceChildren(...(cats.length ? cats.map(catItemEl) : [h('li', { class: 'rt-ex-title cat-empty', text: TEXT.cats.empty })]));
  renderNewChart();
}
export function addCatFromInput() {
  const v = el.catInput.value.trim().slice(0, LIMITS.catName);
  if (!v) { el.catInput.focus(); el.catInput.classList.remove('nudge'); void el.catInput.offsetWidth; el.catInput.classList.add('nudge'); return; }
  if (store.plan.cats.length >= LIMITS.cats) { showToast(TEXT.cats.full(LIMITS.cats)); return; }
  if (store.plan.cats.some((x) => x.name === v)) { showToast(TEXT.cats.same); el.catInput.focus(); return; }
  const c = addCat(v, newCatColor()); if (!c) return;
  el.catInput.value = ''; ui.newCatColor = ''; if (ui.catChart === 'new') ui.catChart = null;
  renderCatSheet(); emit(EVT.RENDER);
  el.catInput.focus();
  showToast(TEXT.cats.added(c.name));
}
export function deleteCat(li) {
  const items = [...el.catList.querySelectorAll('.cat-item')], at = items.indexOf(li);
  const c = removeCat(li.dataset.id); if (!c) return;
  renderCatSheet(); emit(EVT.RENDER);
  const left = [...el.catList.querySelectorAll('.cat-item')], next = left[Math.min(at, left.length - 1)];
  if (next) next.querySelector('.cat-swatch').focus(); else el.catInput.focus();
  showToast(TEXT.cats.deleted(c.name), { label: TEXT.undo, fn: () => { restoreCat(c); renderCatSheet(); emit(EVT.RENDER); } });
}

/* ───────── 카테고리 순서 바꾸기(2026-12-18.5) ─────────
   카테고리 장에서만 바꾼다. 줄 앞의 손잡이(⠿)를 위아래로 끌거나, 손잡이에 커서를 두고 ↑↓를 누른다.
   바꾼 차례는 칩 줄, 묶어 볼 때의 묶음, 고칠 때의 칩, 매일 할 일 장의 칩에 모두 따른다(store.plan.cats의 c).
   끄는 동안 이웃 줄을 옮겨 자리를 바꾼다. 끄는 줄 자신을 옮기면 붙잡은 손잡이를 놓쳐 버리기 때문이다 */
let catDrag = null;  // { id, pid, moved }
const midY = (li) => { const r = li.getBoundingClientRect(); return r.top + r.height / 2; };
const catItems = () => [...el.catList.querySelectorAll('.cat-item')];
function focusGrip(id) { const g = el.catList.querySelector(`.cat-item[data-id="${CSS.escape(id)}"] .cat-grip`); if (g) g.focus({ preventScroll: true }); }
function onGripDown(e) {
  const grip = e.target.closest && e.target.closest('.cat-grip');
  if (!grip || e.button > 0 || catDrag) return;
  e.preventDefault();
  leaveName();
  let li = grip.closest('.cat-item'); const id = li.dataset.id;
  if (ui.catChart != null) { ui.catChart = null; renderCatSheet(); li = el.catList.querySelector(`.cat-item[data-id="${CSS.escape(id)}"]`); }  // 차트를 접고 끈다
  const g = li.querySelector('.cat-grip');
  catDrag = { id, pid: e.pointerId, moved: false };
  try { g.setPointerCapture(e.pointerId); } catch { /* 이미 손을 뗐다 */ }
  g.focus({ preventScroll: true });
  li.classList.add('lifted');
}
function onGripMove(e) {
  const d = catDrag; if (!d || e.pointerId !== d.pid) return;
  const li = el.catList.querySelector(`.cat-item[data-id="${CSS.escape(d.id)}"]`); if (!li) return;
  const prev = li.previousElementSibling, next = li.nextElementSibling;
  if (prev && prev.classList.contains('cat-item') && e.clientY < midY(prev)) { el.catList.insertBefore(prev, li.nextSibling); d.moved = true; }
  else if (next && next.classList.contains('cat-item') && e.clientY > midY(next)) { el.catList.insertBefore(next, li); d.moved = true; }
}
function onGripUp(e) {
  const d = catDrag; if (!d || e.pointerId !== d.pid) return;
  catDrag = null;
  const ids = catItems().map((x) => x.dataset.id);
  if (d.moved && setCatOrder(ids)) emit(EVT.RENDER);
  renderCatSheet(true); focusGrip(d.id);
}
// 손잡이에서 ↑↓: 한 칸씩 옮긴다
function onGripKey(e) {
  if (!e.target.classList || !e.target.classList.contains('cat-grip') || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault(); e.stopPropagation();
  const id = e.target.closest('.cat-item').dataset.id, ids = store.plan.cats.map((x) => x.id), i = ids.indexOf(id), j = i + (e.key === 'ArrowUp' ? -1 : 1);
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  if (setCatOrder(ids)) { emit(EVT.RENDER); renderCatSheet(); focusGrip(id); }
}
export function initCats() {
  el.catList.addEventListener('pointerdown', onGripDown);
  el.catList.addEventListener('pointermove', onGripMove);
  el.catList.addEventListener('pointerup', onGripUp);
  el.catList.addEventListener('pointercancel', onGripUp);
  el.catList.addEventListener('keydown', onGripKey);
  el.catInput.maxLength = LIMITS.catName;
  el.catInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); addCatFromInput(); } });
}
