// 매일 할 일. 적어 둔 할 일이 고른 요일마다 그날의 할 일 목록에 자동으로 들어간다.
// 할 일 탭의 '매일 할 일' 버튼으로 장을 열어 적고, 고치고, 지운다. 매일 할 일은 store.plan.routines에 있다(store.js).
//
// 언제 들어가나: 이 기기의 시계로 날이 바뀐 뒤 메모지를 처음 열 때(main.js), 켜 둔 채 자정이 지났을 때(nav.js의 tick),
// 계정의 내용을 받았을 때, 매일 할 일을 새로 적었을 때. 들어가는 것은 오늘뿐이다. 열지 않고 지나간 날은 채우지 않는다.
// 같은 날에는 한 번만 들어간다. 들어간 할 일의 id가 '매일 할 일 id + 날짜'로 정해져 있어서다. 그날 지운 것은 다시 들어가지 않는다.
// 들어간 할 일은 목록 맨 위에 오고 글 끝에 ↻가 붙는다. 하지 못하고 날이 지나도 지난 할 일 알림에는 나오지 않는다(다음 날 것이 새로 들어오므로).

import { FEATURES, LIMITS, ROUTINE } from './config.js';
import { TEXT, WEEKDAYS } from './text.js';
import { EVT, emit, on } from './hub.js';
import { el, h, icon, setBehind } from './dom.js';
import { store, catOf, catColor, routineOf, routineOn, addRoutine, setRoutine, removeRoutine, restoreRoutine, addRoutinesFor, followRoutine } from './store.js';
import { ui } from './state.js';
import { showToast } from './toast.js';
import { catsOn } from './cats.js';

/* ───────── 오늘에 넣기 ───────── */
// 오늘 들어갈 매일 할 일을 넣는다. 넣은 수를 돌려준다. 다시 그리기는 부른 쪽이 한다
export function applyRoutines() {
  if (!FEATURES.routines) return 0;
  return addRoutinesFor(ui.today);
}
on(EVT.SYNC, () => { if (applyRoutines()) emit(EVT.RENDER); });  // 계정의 내용을 받은 뒤(다른 기기에서 적은 매일 할 일)

/* ───────── 요일 ───────── */
const SHOW_ORDER = [1, 2, 3, 4, 5, 6, 0];  // 요일을 글로 적을 때의 차례: 월요일부터
const same = (a, b) => String(a) === String(b);
export function daysText(days) {
  if (days.length === 7) return TEXT.routine.everyDay;
  if (same(days, ROUTINE.weekdays)) return TEXT.routine.weekdays;
  if (same(days, [0, 6])) return TEXT.routine.weekend;
  return TEXT.routine.days(SHOW_ORDER.filter((d) => days.includes(d)).map((d) => WEEKDAYS[d]));
}

/* ───────── 열고 닫기 ───────── */
// 적는 칸의 상태. 고르는 요일과 분류
const rtForm = { days: [...ROUTINE.allDays], g: '' };
function resetForm() {
  ui.rtEdit = null; rtForm.days = [...ROUTINE.allDays]; rtForm.g = '';
  el.rtInput.value = '';
}
export function openRoutine() {
  if (ui.sheet || !FEATURES.routines) return;
  ui.sheet = 'routine';
  resetForm();
  el.rtSheet.hidden = false; setBehind(true);
  renderRoutine();
  el.rtSheet.focus();
}
export function closeRoutine(refocus) {
  if (ui.sheet !== 'routine') return;
  ui.sheet = null; ui.rtEdit = null;
  el.rtSheet.hidden = true; setBehind(ui.reminder);
  emit(EVT.RENDER);
  if (refocus) el.rtBtn.focus();
}

/* ───────── 그리기 ───────── */
function rowOfRoutine(r) {
  const c = catOf(r.g);
  return h('li', { class: 'rt-row' + (ui.rtEdit === r.id ? ' editing' : ''), 'data-id': r.id, 'data-color': c ? catColor(c) : null },
    icon('#i-repeat', 'rt-ico'),
    h('button', { type: 'button', class: 'rt-text', 'data-act': 'rt-edit', 'aria-label': TEXT.routine.editLabel(r.text), text: r.text }),
    h('span', { class: 'rt-when', text: daysText(r.days) }),
    h('button', { type: 'button', class: 'ico del', 'data-act': 'rt-del', 'aria-label': TEXT.routine.deleteLabel(r.text) }, icon('#i-x')));
}
// 아직 하나도 적지 않았으면 예를 하나 보인다. 예로 든 '묵상'은 진하게 보이고, '넣기' 한 번이면 매일 할 일이 된다
function exampleEl() {
  const t = TEXT.routine.example;
  return h('div', { class: 'rt-ex' }, h('p', { class: 'rt-ex-title', text: TEXT.routine.exampleTitle }),
    h('div', { class: 'rt-row' }, icon('#i-repeat', 'rt-ico'), h('span', { class: 'rt-text', text: t }), h('span', { class: 'rt-when', text: TEXT.routine.everyDay }),
      h('button', { type: 'button', class: 'btn2', 'data-act': 'rt-example', 'aria-label': TEXT.routine.exampleAddLabel(t), text: TEXT.routine.exampleAdd })));
}
export function renderRoutine() {
  if (ui.sheet !== 'routine') return;
  if (ui.rtEdit && !routineOf(ui.rtEdit)) resetForm();  // 고치던 것이 다른 창이나 기기에서 지워졌다
  const list = store.plan.routines;
  el.rtBody.replaceChildren(list.length ? h('ul', { class: 'rt-list', 'aria-label': TEXT.routine.open }, ...list.map(rowOfRoutine)) : exampleEl());
  // 적는 칸: 고치는 중이면 무엇을 고치는지 알리고, 버튼 이름을 바꾼다
  const editing = ui.rtEdit && routineOf(ui.rtEdit);
  el.rtEditing.hidden = !editing;
  el.rtEditing.replaceChildren(...(editing ? [h('span', { text: TEXT.routine.editing(editing.text) }), h('button', { type: 'button', class: 'link', 'data-act': 'rt-cancel', text: TEXT.routine.cancel })] : []));
  el.rtSave.textContent = editing ? TEXT.routine.save : TEXT.routine.add;
  el.rtDays.replaceChildren(...ROUTINE.allDays.map((d) => h('button', { type: 'button', class: 'rt-day', 'data-act': 'rt-day', 'data-d': String(d), 'aria-pressed': String(rtForm.days.includes(d)), 'aria-label': TEXT.routine.dayLabel(WEEKDAYS[d]), text: WEEKDAYS[d] })));
  const cats = catsOn();
  el.rtCats.hidden = !cats;
  if (rtForm.g && !catOf(rtForm.g)) rtForm.g = '';
  el.rtCats.replaceChildren(...(cats ? [['', TEXT.cats.none, ''], ...store.plan.cats.map((c) => [c.id, c.name, catColor(c)])].map(([g, name, color]) =>
    h('button', { type: 'button', class: 'cat' + (g ? '' : ' all'), 'data-act': 'rt-cat', 'data-g': g, 'data-color': color || null, 'aria-pressed': String(rtForm.g === g) },
      color ? h('span', { class: 'cat-dot', 'aria-hidden': 'true' }) : null, name)) : []));
}

/* ───────── 적고 고치고 지우기 ───────── */
export function toggleDay(d) {
  const n = Number(d); if (!ROUTINE.allDays.includes(n)) return;
  const on = rtForm.days.includes(n);
  if (on && rtForm.days.length === 1) return;  // 요일은 하나 이상 고른다
  rtForm.days = on ? rtForm.days.filter((x) => x !== n) : [...rtForm.days, n].sort();
  for (const b of el.rtDays.children) b.setAttribute('aria-pressed', String(rtForm.days.includes(Number(b.dataset.d))));
}
export function pickRoutineCat(g) {
  rtForm.g = catOf(g) ? g : '';
  for (const b of el.rtCats.children) b.setAttribute('aria-pressed', String(b.dataset.g === rtForm.g));
}
// '추가'(고치는 중이면 '고치기')
export function saveRoutine(text) {
  const v = (text != null ? text : el.rtInput.value).trim().slice(0, LIMITS.itemText);
  if (!v) { showToast(TEXT.routine.empty); el.rtInput.focus(); el.rtInput.classList.remove('nudge'); void el.rtInput.offsetWidth; el.rtInput.classList.add('nudge'); return; }
  const editing = ui.rtEdit && routineOf(ui.rtEdit);
  if (editing) {
    const was = editing.text;
    setRoutine(editing.id, { text: v, days: rtForm.days, g: rtForm.g });
    followRoutine(editing, was, ui.today);  // 오늘 들어가 있는 것도 글과 분류를 따라 고친다
    applyRoutines();                         // 오늘을 새로 고른 요일에 넣었으면 오늘에도 들어간다
    showToast(TEXT.routine.saved);
  } else {
    if (store.plan.routines.length >= LIMITS.routines) { showToast(TEXT.routine.full(LIMITS.routines)); return; }
    const r = addRoutine(v, rtForm.days, rtForm.g); if (!r) return;
    const today = routineOn(r, ui.today);
    applyRoutines();
    showToast(today ? TEXT.routine.added : TEXT.routine.addedLater);
  }
  resetForm(); renderRoutine(); emit(EVT.RENDER);
  if (text == null) el.rtInput.focus();
}
export function addExample() { saveRoutine(TEXT.routine.example); el.rtSheet.focus(); }
export function editRoutine(li) {
  const r = routineOf(li.dataset.id); if (!r) return;
  ui.rtEdit = r.id; rtForm.days = [...r.days]; rtForm.g = catOf(r.g) ? r.g : '';
  el.rtInput.value = r.text;
  renderRoutine();
  el.rtInput.focus(); el.rtInput.select();
}
export function cancelRoutineEdit() { resetForm(); renderRoutine(); el.rtInput.focus(); }
export function deleteRoutine(li) {
  const rows = [...el.rtBody.querySelectorAll('.rt-row')], at = rows.indexOf(li);
  const r = removeRoutine(li.dataset.id); if (!r) return;
  if (ui.rtEdit === r.id) resetForm();
  renderRoutine();
  const left = [...el.rtBody.querySelectorAll('.rt-list .rt-row')], next = left[Math.min(at, left.length - 1)];
  if (next) next.querySelector('.del').focus(); else el.rtSheet.focus();
  showToast(TEXT.routine.deleted, { label: TEXT.undo, fn: () => { restoreRoutine(r); renderRoutine(); } });
}
export function initRoutine() {
  el.rtInput.maxLength = LIMITS.itemText;
  el.rtInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); saveRoutine(); } });
}
