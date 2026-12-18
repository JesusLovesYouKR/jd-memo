// 데이터. 날짜별 할 일과 메모 한 장을 store 하나에 담고, 고치는 함수와 두 사본을 합치는 규칙을 둔다.
// 화면도 저장도 모른다. 바뀌면 EVT.DATA로 알리기만 하고, 저장은 persist.js, 계정에 보내기는 sync.js가 한다.
//
//   store.days['2026-12-02'] = {
//     items: [{ id, text, state, c, t, g? }],  // state: ITEM_STATE 값, c: 순서 값(처음은 만든 시각, 순서를 바꾸면 사이 값), t: 마지막으로 고친 시각,
//                                             // g: 분류 id(없으면 적지 않는다. 2026-12-14부터)
//     del: { 항목 id: 지운 시각 },          // 합칠 때 지운 항목이 되살아나지 않게 남겨 두는 기록
//     u: 이 날을 마지막으로 고친 시각,
//   }
//   store.memo = { text, u }
//   store.notes = {                        // 둘째 장부터의 메모(2026-12-14부터). 첫 장은 store.memo. 따로 저장한다(persist.js, KEYS.memos)
//     items: [{ id, text, c, t }],           // c: 만든 시각, t: 마지막으로 고친 시각
//     del: { id: 지운 시각 },
//     u: 마지막으로 고친 시각,
//   }
//   store.plan = {                         // 분류와 매일 할 일(2026-12-14부터). 할 일과 따로 저장한다(persist.js, KEYS.plan)
//     cats: [{ id, name, color, c, t }],     // 분류. color: CAT_COLORS 값, c: 순서 값, t: 마지막으로 고친 시각
//     routines: [{ id, text, days, g, c, t }],  // 매일 할 일. days: 들어갈 요일(0 일요일 … 6 토요일), g: 분류 id('' 없음)
//     del: { id: 지운 시각 },                // 지운 분류와 매일 할 일
//     u: 마지막으로 고친 시각,
//   }
// 매일 할 일에서 온 할 일은 id가 'r:매일 할 일 id:날짜'다(ROUTINE.idPrefix). 그래서 몇 번을 넣어도 하루에 하나이고, 지운 것은 지운 기록에 남아 다시 들어가지 않는다.

import { FEATURES, ITEM_STATE, LIMITS, TIMING, CAT_COLORS, ROUTINE, MEMO } from './config.js';
import { EVT, emit } from './hub.js';
import { now, addDays, parseKey } from './dates.js';

export const emptyPlan = () => ({ cats: [], routines: [], del: {}, u: 0 });
export const emptyNotes = () => ({ items: [], del: {}, u: 0 });
export const store = { days: {}, memo: { text: '', u: 0 }, notes: emptyNotes(), plan: emptyPlan() };

const STATES = Object.values(ITEM_STATE);
const uid = () => now().toString(36) + Math.random().toString(36).slice(2, 8);
const byOrder = (a, b) => a.c - b.c || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/* ───────── 읽어 온 것 정리하기 ─────────
   저장소, 백업 파일, 계정에서 읽은 값은 그대로 믿지 않고 모양을 확인한 뒤에 쓴다. */
export function cleanItem(x) {
  if (!x || typeof x !== 'object') return null;
  const id = typeof x.id === 'string' && x.id ? x.id.slice(0, LIMITS.idLength) : '';
  const text = typeof x.text === 'string' ? x.text.slice(0, LIMITS.itemTextStored) : '';
  if (!id || !text.trim()) return null;
  const c = Number.isFinite(x.c) ? x.c : 0;
  // 예전 판은 state 없이 done(true/false)만 적었다. 그런 항목은 done을 보고 상태를 정한다
  const state = STATES.includes(x.state) ? x.state : x.done === true ? ITEM_STATE.DONE : ITEM_STATE.TODO;
  const out = { id, text, state, c, t: Number.isFinite(x.t) ? x.t : c };
  // 분류. 2026-12-14 전의 항목에는 없다(분류 없음). 없으면 적지 않아 예전과 같은 모양으로 남는다
  if (typeof x.g === 'string' && x.g) out.g = x.g.slice(0, LIMITS.idLength);
  return out;
}
export function cleanDay(x) {
  const out = { items: [], del: {}, u: 0 };
  if (!x || typeof x !== 'object') return out;
  if (Array.isArray(x.items)) for (const it of x.items.slice(0, LIMITS.itemsPerDayStored)) { const c = cleanItem(it); if (c) out.items.push(c); }
  if (x.del && typeof x.del === 'object') {
    for (const [id, t] of Object.entries(x.del).slice(0, LIMITS.deletesPerDay)) if (Number.isFinite(t)) out.del[String(id).slice(0, LIMITS.idLength)] = t;
  }
  out.u = Number.isFinite(x.u) ? x.u : 0;
  return out;
}

/* ───────── 두 사본 합치기 ─────────
   같은 날의 두 사본을 하나로 만든다. 항목마다 나중에 고친 쪽이 이기고, 지운 기록이 그보다 나중이면 항목을 뺀다.
   이 기기의 내용과 백업 파일, 이 기기의 내용과 계정의 내용을 합칠 때 쓴다. */
export function mergeDay(a, b) {
  a = a || { items: [], del: {}, u: 0 }; b = b || { items: [], del: {}, u: 0 };
  const del = { ...a.del };
  for (const [id, t] of Object.entries(b.del)) del[id] = Math.max(del[id] || 0, t);
  const map = new Map();
  for (const it of [...a.items, ...b.items]) {
    const cur = map.get(it.id);
    if (!cur || it.t > cur.t || (it.t === cur.t && tieWins(it, cur))) map.set(it.id, it);
  }
  const items = [...map.values()].filter((it) => !(del[it.id] >= it.t)).map((it) => ({ ...it })).sort(byOrder);
  return { items, del, u: Math.max(a.u || 0, b.u || 0) };
}
// 고친 시각이 같은 두 사본 가운데 남길 것. 분류(g)가 적힌 쪽을 남긴다. 분류를 모르는 예전 판의 창이 읽고 다시 저장한 사본에는
// 분류가 빠져 있지만 고친 시각은 그대로이기 때문이다. 둘 다 적혔거나 둘 다 없으면 글자로 견주어 어느 기기에서나 같은 쪽을 고른다
function tieWins(a, b) {
  if (!!a.g !== !!b.g) return !!a.g;
  return JSON.stringify(a) > JSON.stringify(b);
}
// 하루치의 내용이 같은지 견줄 때 쓰는 지문
export const sig = (d) => JSON.stringify([d.items.map((i) => [i.id, i.text, i.state, i.c, i.t, i.g || '']), Object.keys(d.del).sort().map((k) => [k, d.del[k]])]);
export const hasContent = (d) => d.items.length > 0 || Object.keys(d.del).length > 0;

/* ───────── 찾기 ───────── */
export const findItem = (key, id) => { const d = store.days[key]; return d ? d.items.find((x) => x.id === id) : undefined; };
export const itemsOf = (key) => { const d = store.days[key]; return d ? d.items : []; };
export const countState = (items, state) => items.filter((i) => i.state === state).length;
// 그날에 더 적을 수 있는 수. 0이면 가득 찼다. 직접 적기와 오늘로 옮기기가 넣기 전에 묻는다.
// 읽을 때 받아 주는 수(LIMITS.itemsPerDayStored)보다 적게 넣어야 다시 열었을 때 잘려 나가는 것이 없다
export const roomIn = (key) => Math.max(0, LIMITS.itemsPerDay - itemsOf(key).length);

// 목록에 보이는 순서. '아직 하지 않음 → 보류 → 완료' 묶음으로 나누고(FEATURES.doneLast), 묶음 안에서는 순서 값을 따른다.
// 순서 값은 상태와 따로 두므로 완료를 풀면 묶음 안의 원래 자리로 돌아간다
const GROUP = { [ITEM_STATE.TODO]: 0, [ITEM_STATE.HOLD]: 1, [ITEM_STATE.DONE]: 2 };
export const groupOf = (it) => (FEATURES.doneLast ? GROUP[it.state] || 0 : 0);
export const listOrder = (items) => [...items].sort((a, b) => groupOf(a) - groupOf(b) || byOrder(a, b));

// 지난 할 일: 오늘보다 앞선 날의 '아직 하지 않음' 항목. [날짜 키, 항목]의 목록이고 오래된 날이 먼저다.
// 완료와 보류는 들어가지 않는다. 매일 할 일에서 온 것도 들어가지 않는다(오늘 것이 새로 들어오므로). LIMITS.overdueDays보다 오래된 날은 살피지 않는다
export const isRoutineItem = (it) => it.id.startsWith(ROUTINE.idPrefix);
export function overdueItems(today) {
  const out = [], floor = addDays(today, -LIMITS.overdueDays);
  for (const [k, d] of Object.entries(store.days)) {
    if (k >= today || k < floor) continue;
    for (const it of d.items) if (it.state === ITEM_STATE.TODO && !isRoutineItem(it)) out.push([k, it]);
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : byOrder(a[1], b[1])));
}

/* ───────── 고치기 ─────────
   모두 같은 틀이다. 값을 고치고, 고친 시각을 올리고, 바뀌었다고 알린다. */
function dayOf(key) { return store.days[key] || (store.days[key] = { items: [], del: {}, u: 0 }); }
function touch(key) {
  const d = store.days[key];
  d.u = Math.max(now(), d.u + 1);
  emit(EVT.DATA, { key: 'd_' + key });
}
export function addItem(key, text, order, g) {
  const d = dayOf(key), t = now();
  const it = { id: uid(), text, state: ITEM_STATE.TODO, c: order == null ? t : order, t };
  if (g) it.g = g;
  d.items.push(it); d.items.sort(byOrder); touch(key);
  return it;
}
// 할 일의 분류를 바꾼다. g가 비면 분류 없음
export function setItemCat(key, id, g) {
  const it = findItem(key, id); if (!it || (it.g || '') === (g || '')) return;
  if (g) it.g = g; else delete it.g;
  it.t = Math.max(now(), it.t + 1); touch(key);
}
export function setState(key, id, state) {
  const it = findItem(key, id); if (!it || it.state === state) return;
  it.state = state; it.t = Math.max(now(), it.t + 1); touch(key);
}
export function setText(key, id, text) {
  const it = findItem(key, id); if (!it) return;
  it.text = text; it.t = Math.max(now(), it.t + 1); touch(key);
}
export function removeItem(key, id) {  // 지운 항목을 돌려준다. 되돌리기에 쓴다
  const d = store.days[key]; if (!d) return null;
  const i = d.items.findIndex((x) => x.id === id); if (i < 0) return null;
  const [it] = d.items.splice(i, 1);
  d.del[id] = Math.max(now(), it.t + 1); touch(key);
  return it;
}
export function restoreItem(key, it) {  // removeItem이 돌려준 항목을 다시 넣는다
  const d = dayOf(key);
  if (d.items.some((x) => x.id === it.id)) return;
  d.items.push({ ...it, t: Math.max(now(), (d.del[it.id] || 0) + 1) });
  d.items.sort(byOrder); touch(key);
}
// 순서 바꾸기. id 항목을 prevId 항목 뒤, nextId 항목 앞에 둔다(맨 앞이면 prevId, 맨 뒤면 nextId가 null).
// 옮긴 항목의 순서 값만 두 이웃의 사이 값으로 고친다. 그래야 다른 기기에서 다른 항목을 고친 것과 합칠 때 부딪히지 않는다.
// 사이 값이 없으면(두 이웃의 순서 값이 같거나 너무 잘게 쪼갰으면) 그날의 순서 값을 0, 1, 2…로 다시 매긴 뒤에 넣는다
export function placeItem(key, id, prevId, nextId) {
  const d = store.days[key], it = findItem(key, id); if (!d || !it || (!prevId && !nextId)) return;
  const between = () => {
    const p = prevId && findItem(key, prevId), n = nextId && findItem(key, nextId);
    const lo = p ? p.c : n.c - 2, hi = n ? n.c : p.c + 2, mid = (lo + hi) / 2;
    return lo < mid && mid < hi ? mid : null;
  };
  let c = between();
  if (c === null) {
    d.items.sort(byOrder).forEach((x, i) => { if (x.c !== i) { x.c = i; x.t = Math.max(now(), x.t + 1); } });
    c = between();
  }
  if (c === null) return;
  it.c = c; it.t = Math.max(now(), it.t + 1);
  d.items.sort(byOrder); touch(key);
}
// 다른 날로 옮긴다. { from: 지운 항목, to: 새 항목 }을 돌려준다. 날을 옮기는 곳(지난 할 일의 '오늘로'와 '모두 오늘로')은 모두 이 함수를 쓴다.
// 새 항목이 이어 가는 것은 글과 분류(g)다. 할 일에 저장하는 것이 늘면 여기에 함께 더한다
export function moveItem(fromKey, id, toKey, order) {
  const from = removeItem(fromKey, id); if (!from) return null;
  return { from, to: addItem(toKey, from.text, order, from.g) };
}
export function setMemo(text) {
  store.memo = { text, u: Math.max(now(), store.memo.u + 1) };
  emit(EVT.DATA, { key: 'memo', pushDelay: TIMING.pushMemo });
}

/* ───────── 합친 결과 넣기(백업 불러오기) ───────── */
// 하루치를 지금 내용과 합친다. 달라진 것이 있으면 true
export function mergeIntoDay(key, incoming) {
  const cur = store.days[key], merged = mergeDay(cur, mergeDay(cleanDay(incoming), null));
  if (!hasContent(merged) || (cur && sig(merged) === sig(cur))) return false;
  merged.u = Math.max(now(), merged.u + 1); store.days[key] = merged;
  emit(EVT.DATA, { key: 'd_' + key });
  return true;
}
// 메모가 지금 것보다 나중에 쓴 것이면 바꾼다. 바꿨으면 true
export function takeNewerMemo(m) {
  if (!m || typeof m.text !== 'string' || !Number.isFinite(m.u) || m.u <= store.memo.u) return false;
  store.memo = { text: m.text.slice(0, LIMITS.memoText), u: m.u };
  emit(EVT.DATA, { key: 'memo' });
  return true;
}

/* ───────── 분류와 매일 할 일(store.plan) ─────────
   할 일과 같은 틀이다. 고칠 때마다 그 항목의 고친 시각(t)을 올리고, 지우면 지운 기록(del)을 남긴다.
   두 사본을 합칠 때 항목마다 나중에 고친 쪽이 이기고, 지운 기록이 그보다 나중이면 뺀다. */
const byC = (a, b) => a.c - b.c || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const cleanId = (v) => (typeof v === 'string' && v ? v.slice(0, LIMITS.idLength) : '');
const time = (v, d) => (Number.isFinite(v) ? v : d);
function cleanCat(x) {
  if (!x || typeof x !== 'object') return null;
  const id = cleanId(x.id), name = typeof x.name === 'string' ? x.name.trim().slice(0, LIMITS.catName) : '';
  if (!id || !name) return null;
  const c = time(x.c, 0);
  return { id, name, color: typeof x.color === 'string' && COLOR_NAME.test(x.color) ? x.color : CAT_COLORS[0], c, t: time(x.t, c) };
}
// 분류 색의 이름. 이 판이 모르는 이름(다음 판에서 더한 색)도 바꾸지 않고 그대로 둔다(2026-12-18.5부터). 예전 판의 창이 모르는 색을 첫 색으로
// 바꿔 저장하는 바람에 새 판에서 고른 색이 되돌아간 일이 있었다(2026-12-18.3의 새 색). 화면에는 catColor로 이 판이 아는 색만 칠한다
const COLOR_NAME = /^[a-z]{2,16}$/;
export const catColor = (c) => (c && CAT_COLORS.includes(c.color) ? c.color : CAT_COLORS[0]);
export function cleanDays(v) {
  const days = Array.isArray(v) ? [...new Set(v.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort() : [];
  return days.length ? days : [...ROUTINE.allDays];  // 요일이 하나도 없으면 매일로 본다
}
function cleanRoutine(x) {
  if (!x || typeof x !== 'object') return null;
  const id = cleanId(x.id), text = typeof x.text === 'string' ? x.text.trim().slice(0, LIMITS.itemText) : '';
  if (!id || !text) return null;
  const c = time(x.c, 0);
  return { id, text, days: cleanDays(x.days), g: cleanId(x.g), c, t: time(x.t, c) };
}
export function cleanPlan(x) {
  const out = emptyPlan();
  if (!x || typeof x !== 'object') return out;
  if (Array.isArray(x.cats)) for (const v of x.cats.slice(0, LIMITS.cats * 4)) { const c = cleanCat(v); if (c) out.cats.push(c); }
  if (Array.isArray(x.routines)) for (const v of x.routines.slice(0, LIMITS.routines * 4)) { const r = cleanRoutine(v); if (r) out.routines.push(r); }
  if (x.del && typeof x.del === 'object') for (const [id, t] of Object.entries(x.del).slice(0, LIMITS.planDeletes)) if (Number.isFinite(t)) out.del[String(id).slice(0, LIMITS.idLength)] = t;
  out.u = time(x.u, 0);
  return mergePlan(out, null);  // 같은 id가 둘이면 하나로
}
function mergeList(a, b, del) {
  const map = new Map();
  for (const x of [...a, ...b]) { const cur = map.get(x.id); if (!cur || x.t > cur.t || (x.t === cur.t && JSON.stringify(x) > JSON.stringify(cur))) map.set(x.id, x); }
  return [...map.values()].filter((x) => !(del[x.id] >= x.t)).map((x) => ({ ...x, ...(x.days ? { days: [...x.days] } : {}) })).sort(byC);
}
export function mergePlan(a, b) {
  a = a || emptyPlan(); b = b || emptyPlan();
  const del = { ...a.del };
  for (const [id, t] of Object.entries(b.del)) del[id] = Math.max(del[id] || 0, t);
  // 지운 기록은 새것부터 LIMITS.planDeletes개만 남긴다
  const keep = Object.entries(del).sort((x, y) => y[1] - x[1]).slice(0, LIMITS.planDeletes);
  const d = Object.fromEntries(keep);
  return { cats: mergeList(a.cats, b.cats, del), routines: mergeList(a.routines, b.routines, del), del: d, u: Math.max(a.u || 0, b.u || 0) };
}
export const planSig = (p) => JSON.stringify([p.cats.map((x) => [x.id, x.name, x.color, x.c, x.t]), p.routines.map((x) => [x.id, x.text, x.days, x.g, x.c, x.t]), Object.keys(p.del).sort().map((k) => [k, p.del[k]])]);
export const hasPlan = (p) => p.cats.length > 0 || p.routines.length > 0 || Object.keys(p.del).length > 0;
// 합친 결과를 넣는다(다른 창, 백업 파일, 계정). 달라진 것이 있으면 true
export function mergeIntoPlan(incoming) {
  const cur = store.plan, merged = mergePlan(cur, cleanPlan(incoming));
  if (planSig(merged) === planSig(cur)) return false;
  merged.u = Math.max(now(), merged.u + 1); store.plan = merged;
  emit(EVT.DATA, { key: 'plan' });
  return true;
}
function touchPlan() {
  store.plan.u = Math.max(now(), store.plan.u + 1);
  emit(EVT.DATA, { key: 'plan' });
}
const bump = (x) => { x.t = Math.max(now(), x.t + 1); };
const nextC = (list) => (list.length ? Math.max(...list.map((x) => x.c)) + 1 : 0);

// 분류
export const catOf = (g) => (g ? store.plan.cats.find((x) => x.id === g) : undefined);  // 지운 분류를 가리키면 undefined(분류 없음으로 본다)
// want: 고른 색(카테고리 장의 컬러차트). 없거나 다른 분류가 쓰고 있으면 아직 쓰지 않은 첫 색
export function addCat(name, want) {
  const cats = store.plan.cats; if (cats.length >= LIMITS.cats) return null;
  const used = new Set(cats.map((x) => x.color));
  const color = (CAT_COLORS.includes(want) && !used.has(want) && want) || CAT_COLORS.find((x) => !used.has(x)) || CAT_COLORS[cats.length % CAT_COLORS.length];
  const t = now(), cat = { id: uid(), name: name.trim().slice(0, LIMITS.catName), color, c: nextC(cats), t };
  cats.push(cat); touchPlan();
  return cat;
}
export function setCat(id, change) {  // change: { name?, color? }
  const cat = catOf(id); if (!cat) return;
  const name = change.name != null ? change.name.trim().slice(0, LIMITS.catName) : cat.name;
  const color = CAT_COLORS.includes(change.color) ? change.color : cat.color;
  if (!name || (name === cat.name && color === cat.color)) return;
  cat.name = name; cat.color = color; bump(cat); touchPlan();
}
// 분류의 차례를 ids 차례로 바꾼다(카테고리 장에서 끌거나 화살표로 옮길 때). 자리가 바뀐 분류만 고친 시각을 올린다. 바뀌었으면 true
export function setCatOrder(ids) {
  const cats = store.plan.cats; let moved = false;
  ids.forEach((id, i) => { const x = cats.find((y) => y.id === id); if (x && x.c !== i) { x.c = i; bump(x); moved = true; } });
  if (!moved) return false;
  cats.sort(byC); touchPlan();
  return true;
}
// 지운다. 그 분류를 가리키던 할 일과 매일 할 일은 고치지 않는다. 가리키는 분류가 없으니 분류 없음으로 보인다(되돌리면 다시 색을 띤다)
export function removeCat(id) {
  const p = store.plan, i = p.cats.findIndex((x) => x.id === id); if (i < 0) return null;
  const [cat] = p.cats.splice(i, 1);
  p.del[id] = Math.max(now(), cat.t + 1); touchPlan();
  return cat;
}
export function restoreCat(cat) {  // removeCat이 돌려준 것을 다시 넣는다(되돌리기)
  const p = store.plan; if (catOf(cat.id)) return;
  p.cats.push({ ...cat, t: Math.max(now(), (p.del[cat.id] || 0) + 1) }); p.cats.sort(byC);
  delete p.del[cat.id]; touchPlan();
}

// 매일 할 일
export const routineOf = (id) => store.plan.routines.find((x) => x.id === id);
export const weekdayOf = (key) => parseKey(key).getDay();
export const routineOn = (r, key) => r.days.includes(weekdayOf(key));
export function addRoutine(text, days, g) {
  const list = store.plan.routines; if (list.length >= LIMITS.routines) return null;
  const t = now(), r = { id: uid(), text: text.trim().slice(0, LIMITS.itemText), days: cleanDays(days), g: g || '', c: nextC(list), t };
  list.push(r); touchPlan();
  return r;
}
export function setRoutine(id, change) {  // change: { text?, days?, g? }
  const r = routineOf(id); if (!r) return;
  const text = change.text != null ? change.text.trim().slice(0, LIMITS.itemText) : r.text;
  const days = change.days ? cleanDays(change.days) : r.days, g = change.g != null ? change.g : r.g;
  if (!text || (text === r.text && String(days) === String(r.days) && g === r.g)) return;
  r.text = text; r.days = days; r.g = g; bump(r); touchPlan();
}
export function removeRoutine(id) {
  const p = store.plan, i = p.routines.findIndex((x) => x.id === id); if (i < 0) return null;
  const [r] = p.routines.splice(i, 1);
  p.del[id] = Math.max(now(), r.t + 1); touchPlan();
  return r;
}
export function restoreRoutine(r) {  // removeRoutine이 돌려준 것을 다시 넣는다(되돌리기)
  const p = store.plan; if (routineOf(r.id)) return;
  p.routines.push({ ...r, days: [...r.days], t: Math.max(now(), (p.del[r.id] || 0) + 1) }); p.routines.sort(byC);
  delete p.del[r.id]; touchPlan();
}
export const routineItemId = (r, key) => ROUTINE.idPrefix + r.id + ':' + key;
// key 날에 들어갈 매일 할 일을 그날의 목록에 넣는다. 이미 있거나 그날 지운 것은 넣지 않는다. 넣은 수를 돌려준다.
// 날이 바뀐 뒤 처음 열 때, 메모지를 켜 둔 채 자정이 지났을 때, 매일 할 일을 새로 적었을 때 오늘에 대해 부른다(routine.js)
export function addRoutinesFor(key) {
  const d = store.days[key], have = new Set(d ? d.items.map((x) => x.id) : []), gone = d ? d.del : {};
  const list = [...store.plan.routines].sort(byC);
  let added = 0;
  list.forEach((r, i) => {
    const id = routineItemId(r, key);
    if (!routineOn(r, key) || have.has(id) || gone[id] || roomIn(key) === 0) return;
    // 고친 시각은 일부러 1로 둔다. 다른 기기나 창이 같은 날 같은 것을 넣어도 똑같은 항목이라 하나로 합쳐지고,
    // 어느 쪽에서든 완료처럼 실제로 고친 것(고친 시각이 지금)이 늘 이긴다
    const it = { id, text: r.text, state: ITEM_STATE.TODO, c: ROUTINE.orderBase + i, t: 1 };
    if (r.g) it.g = r.g;
    dayOf(key).items.push(it); added += 1;
  });
  if (added) { store.days[key].items.sort(byOrder); touch(key); }
  return added;
}
// 매일 할 일의 글이나 분류를 고쳤을 때, 오늘 들어가 있는 것도 따라 고친다. 이미 마쳤거나 따로 고친 것(글이 다른 것)은 두고 본다
export function followRoutine(r, oldText, key) {
  const it = findItem(key, routineItemId(r, key)); if (!it || it.state !== ITEM_STATE.TODO || it.text !== oldText) return;
  it.text = r.text; if (r.g) it.g = r.g; else delete it.g;
  it.t = Math.max(now(), it.t + 1); touch(key);
}

/* ───────── 메모 여러 장(store.notes) ─────────
   첫 장은 store.memo(예전부터 있던 메모)이고, 둘째 장부터 여기에 있다. 장마다 고친 시각(t)이 있고 지우면 지운 기록(del)을 남긴다.
   합칠 때 장마다 나중에 고친 쪽이 이긴다. 바뀌면 장마다 'm_id' 열쇠로 알려, 계정 저장(sync.js)이 그 장만 보낸다 */
function cleanNote(x) {
  if (!x || typeof x !== 'object') return null;
  const id = cleanId(x.id); if (!id || id === MEMO.mainId) return null;
  const c = time(x.c, 0);
  return { id, text: typeof x.text === 'string' ? x.text.slice(0, LIMITS.memoText) : '', c, t: time(x.t, c) };
}
export function cleanNotes(x) {
  const out = emptyNotes();
  if (!x || typeof x !== 'object') return out;
  if (Array.isArray(x.items)) for (const v of x.items.slice(0, LIMITS.memos * 4)) { const n = cleanNote(v); if (n) out.items.push(n); }
  if (x.del && typeof x.del === 'object') for (const [id, t] of Object.entries(x.del).slice(0, LIMITS.planDeletes)) if (Number.isFinite(t)) out.del[String(id).slice(0, LIMITS.idLength)] = t;
  out.u = time(x.u, 0);
  return mergeNotes(out, null);
}
export function mergeNotes(a, b) {
  a = a || emptyNotes(); b = b || emptyNotes();
  const del = { ...a.del };
  for (const [id, t] of Object.entries(b.del)) del[id] = Math.max(del[id] || 0, t);
  const d = Object.fromEntries(Object.entries(del).sort((x, y) => y[1] - x[1]).slice(0, LIMITS.planDeletes));
  return { items: mergeList(a.items, b.items, del), del: d, u: Math.max(a.u || 0, b.u || 0) };
}
const noteSig = (n) => (n ? JSON.stringify([n.text, n.c, n.t]) : '');
export const notesSig = (p) => JSON.stringify([p.items.map((x) => [x.id, x.text, x.c, x.t]), Object.keys(p.del).sort().map((k) => [k, p.del[k]])]);
export const hasNotes = (p) => p.items.length > 0 || Object.keys(p.del).length > 0;
export const noteOf = (id) => store.notes.items.find((x) => x.id === id);
// 합친 결과를 넣는다(다른 창, 백업 파일, 계정). 달라진 장마다 알린다. 달라진 것이 있으면 true
export function mergeIntoNotes(incoming) {
  const cur = store.notes, merged = mergeNotes(cur, cleanNotes(incoming));
  if (notesSig(merged) === notesSig(cur)) return false;
  const ids = new Set([...cur.items, ...merged.items].map((x) => x.id).concat(Object.keys(merged.del)));
  const before = new Map(cur.items.map((x) => [x.id, noteSig(x)])), after = new Map(merged.items.map((x) => [x.id, noteSig(x)]));
  merged.u = Math.max(now(), merged.u + 1); store.notes = merged;
  for (const id of ids) if (before.get(id) !== after.get(id) || cur.del[id] !== merged.del[id]) emit(EVT.DATA, { key: 'm_' + id });
  return true;
}
function touchNote(id, pushDelay) {
  store.notes.u = Math.max(now(), store.notes.u + 1);
  emit(EVT.DATA, { key: 'm_' + id, pushDelay });
}
export function addNote() {
  if (store.notes.items.length >= LIMITS.memos) return null;
  const t = now(), n = { id: uid(), text: '', c: t, t };
  store.notes.items.push(n); touchNote(n.id);
  return n;
}
export function setNote(id, text) {
  const n = noteOf(id); if (!n || n.text === text) return;
  n.text = text.slice(0, LIMITS.memoText); bump(n); touchNote(id, TIMING.pushMemo);
}
export function removeNote(id) {
  const p = store.notes, i = p.items.findIndex((x) => x.id === id); if (i < 0) return null;
  const [n] = p.items.splice(i, 1);
  p.del[id] = Math.max(now(), n.t + 1); touchNote(id);
  return n;
}
export function restoreNote(n) {  // removeNote가 돌려준 것을 다시 넣는다(되돌리기)
  const p = store.notes; if (noteOf(n.id)) return;
  p.items.push({ ...n, t: Math.max(now(), (p.del[n.id] || 0) + 1) });
  delete p.del[n.id]; touchNote(n.id);
}
// 계정에서 받은 장 하나(sync.js). data는 { text, c, t } 또는 지운 표시 { del }. 이 기기의 것과 합친다.
// 돌려주는 값: changed(이 기기의 것이 바뀌었는지), pushBack(이 기기의 것이 더 새로워 되돌려 보내야 하는지)
export function takeRemoteNote(id, data) {
  const remote = emptyNotes();
  if (Number.isFinite(data.del)) remote.del[id] = data.del;
  else { const n = cleanNote({ ...data, id }); if (n) remote.items.push(n); }
  const cur = store.notes, merged = mergeNotes(cur, remote);
  const mine = merged.items.find((x) => x.id === id), was = cur.items.find((x) => x.id === id);
  const changed = noteSig(mine) !== noteSig(was) || (merged.del[id] || 0) !== (cur.del[id] || 0);
  if (changed) store.notes = merged;
  const theirs = remote.items[0];
  const pushBack = mine ? !theirs || noteSig(mine) !== noteSig(theirs) : (merged.del[id] || 0) > (remote.del[id] || 0);
  return { changed, pushBack };
}
