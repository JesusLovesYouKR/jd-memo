// 메모지 탭. 메모를 여러 장 쓴다(2026-12-14부터). 목록 화면과 쓰는 화면이 있고, 다시 열면 마지막에 보던 화면으로 연다(prefs.memoView, prefs.memoId).
//   첫 장은 예전부터 있던 메모(store.memo, id는 MEMO.mainId)이고, 둘째 장부터는 store.notes에 있다(store.js).
//   목록: 첫 줄이 제목, 둘째 줄이 미리 보기, 오른쪽에 고친 날. 최근에 고친 것이 위에 온다. 첫 장은 비어 있으면 목록에서 뺀다(다른 장이 있을 때).
//   쓰기: 치는 대로 저장한다. '메모 목록'으로 돌아갈 때 아무것도 적지 않은 새 장은 조용히 지운다. ×는 그 장을 지운다(첫 장은 비운다). 되돌리기가 뜬다.
// 이 기기에 저장해 본 결과(EVT.SAVED)를 화면에 알리는 일도 여기서 한다. 할 일을 고쳤을 때의 저장도 같은 알림을 거친다.

import { FEATURES, LIMITS, MEMO } from './config.js';
import { TEXT } from './text.js';
import { EVT, on, emit } from './hub.js';
import { el, h, activeEl } from './dom.js';
import { softKeyboard } from './device.js';
import { now, keyOf, addDays, parseKey } from './dates.js';
import { store, setMemo, noteOf, addNote, setNote, removeNote, restoreNote } from './store.js';
import { prefs, savePrefs, ui, env } from './state.js';
import { showToast } from './toast.js';

const isMain = (id) => id === MEMO.mainId;
// 지금 보는 장. 기억해 둔 장이 지워졌으면 첫 장
export function currentMemo() {
  const id = prefs.memoId;
  return FEATURES.memos && !isMain(id) && noteOf(id) ? id : MEMO.mainId;
}
const textOf = (id) => (isMain(id) ? store.memo.text : (noteOf(id) || { text: '' }).text);
const lines = (text) => text.split('\n').map((x) => x.trim()).filter(Boolean);
const titleOf = (text) => (lines(text)[0] || '').slice(0, LIMITS.memoTitle);
function whenOf(t) {
  if (!t) return '';
  const d = new Date(t), k = keyOf(d), today = ui.today;
  if (k === today) return TEXT.memo.today;
  if (k === addDays(today, -1)) return TEXT.memo.yesterday;
  return d.getFullYear() === parseKey(today).getFullYear() ? TEXT.memo.date(d.getMonth() + 1, d.getDate()) : TEXT.memo.fullDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
// 목록에 보일 장들. 최근에 고친 것이 위
function memosForList() {
  const list = store.notes.items.map((n) => ({ id: n.id, text: n.text, t: n.t }));
  if (store.memo.text.trim() || !list.length) list.push({ id: MEMO.mainId, text: store.memo.text, t: store.memo.u });
  return list.sort((a, b) => b.t - a.t);
}

/* ───────── 그리기 ───────── */
// 데이터의 메모를 입력 칸에 옮긴다(다른 장을 열었거나, 다른 기기에서 바뀌었거나, 백업을 불러왔을 때). 커서 자리는 지킨다
export function syncMemoField() {
  const text = textOf(currentMemo());
  if (el.memo.value === text) return;
  const active = activeEl() === el.memo, a = el.memo.selectionStart, b = el.memo.selectionEnd;
  el.memo.value = text;
  if (active) { try { el.memo.setSelectionRange(a, b); } catch { /* 커서를 되돌릴 수 없는 경우 */ } }
}
function cardEl(m) {
  const title = titleOf(m.text), rest = lines(m.text).slice(1)[0] || '', when = whenOf(m.t);
  return h('li', null, h('button', { type: 'button', class: 'memo-card', 'data-act': 'memo-open', 'data-id': m.id, 'aria-label': TEXT.memo.openLabel(title || TEXT.memo.untitled, when) },
    h('span', { class: 'memo-card-title' + (title ? '' : ' empty'), text: title || TEXT.memo.untitled }),
    h('span', { class: 'memo-card-when', text: when }),
    rest ? h('span', { class: 'memo-card-preview', text: rest }) : null));
}
export function renderMemo() {
  const list = FEATURES.memos && prefs.memoView === 'list';
  el.memoListView.hidden = !list; el.memoNoteView.hidden = list;
  el.memoHead.hidden = !FEATURES.memos;
  if (list) {
    const memos = memosForList();
    el.memoCount.textContent = TEXT.memo.count(memos.length);
    const top = el.memoList.scrollTop;
    el.memoList.replaceChildren(...memos.map(cardEl));
    el.memoList.scrollTop = top;
  } else syncMemoField();
}

/* ───────── 쓰기 ───────── */
export function onMemoInput() {
  const id = currentMemo();
  ui.memoTypedAt = now();
  el.memoState.textContent = TEXT.memo.saving;
  if (isMain(id)) setMemo(el.memo.value); else setNote(id, el.memo.value);
}
// 한 장을 연다. write면 바로 쓸 수 있게 커서를 둔다(새 메모). 화면 자판을 쓰는 기기에서 있던 장을 열 때는 자판이 화면을 가리지 않게 커서를 두지 않는다
export function openMemo(id, write) {
  prefs.memoId = isMain(id) || noteOf(id) ? id : MEMO.mainId; prefs.memoView = 'note'; savePrefs();
  renderMemo();
  el.memo.scrollTop = 0;
  if (write || !softKeyboard()) { el.memo.focus(); if (!write) el.memo.setSelectionRange(0, 0); }
}
// '메모 목록'. 아무것도 적지 않은 새 장은 지운다(지운 표시만 남고 알리지 않는다)
export function showMemoList() {
  const id = currentMemo();
  if (!isMain(id) && !textOf(id).trim()) removeNote(id);
  prefs.memoView = 'list'; savePrefs();
  renderMemo();
  const b = el.memoList.querySelector(`[data-id="${CSS.escape(id)}"]`) || el.memoListView.querySelector('.memo-new');
  if (b) b.focus({ preventScroll: true });
}
export function newMemo() {
  // 첫 장이 비어 있고 다른 장이 없으면 첫 장에 쓴다
  if (!store.memo.text.trim() && !store.notes.items.length) { openMemo(MEMO.mainId, true); return; }
  if (store.notes.items.length >= LIMITS.memos) { showToast(TEXT.memo.full(LIMITS.memos)); return; }
  const n = addNote(); if (!n) return;
  openMemo(n.id, true);
}
// 이 장을 지운다. 첫 장은 지우지 않고 비운다. 어느 쪽이든 되돌리기가 뜨고 목록으로 간다
export function deleteMemo() {
  const id = currentMemo();
  if (isMain(id)) {
    const old = store.memo.text; if (!old) { showMemoList(); return; }
    setMemo(''); showMemoList();
    showToast(TEXT.memo.emptied, { label: TEXT.undo, fn: () => { if (!store.memo.text) { setMemo(old); emit(EVT.RENDER, { only: 'memo' }); } } });
    return;
  }
  const n = removeNote(id); if (!n) return;
  showMemoList();
  showToast(TEXT.memo.deleted, { label: TEXT.undo, fn: () => { restoreNote(n); emit(EVT.RENDER, { only: 'memo' }); } });
}

// 저장해 본 결과를 메모지 탭의 상태 줄에 적는다. 사이트판은 이 기기의 사본이 하나뿐이라, 저장이 실패하기 시작하면
// 어느 탭에 있든 알림 띠로 한 번 알린다(브라우저 저장소가 가득 찼거나 막힌 경우). 다시 저장되면 다음 실패 때 또 알린다
let saveWarned = false;
on(EVT.SAVED, (ok) => {
  el.memoState.textContent = ok ? TEXT.memo.saved : TEXT.memo.failed;
  if (ok) saveWarned = false;
  else if (!saveWarned && env.standalone) { saveWarned = true; showToast(TEXT.memo.failed); }
});
