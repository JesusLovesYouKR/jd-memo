// 화면 상태. 데이터(store.js)가 아닌 것, 곧 "지금 무엇을 보고 있는가"와 "어디에서 열렸는가"를 담는다.

import { TAB, THEMES, FIRST_THEME, THEME_BY_MONTH, INSTALL, KEYS, MEMO } from './config.js';
import { LS } from './storage.js';
import { todayKey } from './dates.js';

const isTheme = (id) => THEMES.some((t) => t.id === id);
export const seasonTheme = () => THEME_BY_MONTH[new Date().getMonth()];

// prefs: 기기마다 기억해 두는 것. 바꾼 뒤 savePrefs()를 부르면 KEYS.ui에 저장된다
export const prefs = Object.assign({
  theme: '',        // 고른 테마(THEME 값)
  tab: TAB.TODO,    // 마지막에 보던 탭
  pin: false,       // 설치한 Claude 앱에서 고정을 켜 두었는지
  remindedOn: '',   // 지난 할 일 알림을 마지막으로 띄운 날(날짜 키). 하루에 한 번만 스스로 띄우려고 적는다
  autoRemind: true, // 지난 할 일 알림을 다음 날 처음 열 때 스스로 띄울지. 설정 창의 '지난 할 일'에서 켜고 끈다
  groupView: false, // 할 일을 분류별로 묶어 볼지. 설정 창의 '할 일 분류'에서 고른다(2026-12-14부터)
  fold: [],         // 묶어 보기에서 접어 둔 분류의 id. 분류 없음은 '-'
  memoView: 'note', // 메모지 탭에서 마지막에 보던 화면: 'note'(메모 한 장) 또는 'list'(메모 목록). 다시 열면 그 화면으로 연다(2026-12-14부터)
  memoId: MEMO.mainId,  // 마지막에 보던 메모. 첫 장은 MEMO.mainId
}, LS.json(KEYS.ui) || {});
if (!isTheme(prefs.theme)) prefs.theme = isTheme(FIRST_THEME) ? FIRST_THEME : seasonTheme();
prefs.autoRemind = prefs.autoRemind !== false;  // 2026-12-02.5까지의 설정에는 이 항목이 없다. 없으면 켜 둔 것으로 본다
prefs.groupView = prefs.groupView === true;
if (prefs.memoView !== 'list') prefs.memoView = 'note';
if (typeof prefs.memoId !== 'string' || !prefs.memoId) prefs.memoId = MEMO.mainId;
prefs.fold = Array.isArray(prefs.fold) ? prefs.fold.filter((x) => typeof x === 'string').slice(0, 50) : [];
export const savePrefs = () => LS.set(KEYS.ui, JSON.stringify(prefs));

// ui: 지금 화면의 상태. 저장하지 않는다
export const ui = {
  tab: Object.values(TAB).includes(prefs.tab) ? prefs.tab : TAB.TODO,
  today: todayKey(),               // 오늘(날짜 키). 자정이 지나면 nav.js의 tick이 바꾼다
  day: todayKey(),                 // 보고 있는 날
  month: todayKey().slice(0, 7),   // 달력에 펼친 달 '2026-12'
  editing: null,                   // 고치는 중인 할 일의 id
  listDirty: false,                // 고치거나 끄는 동안 미뤄 둔 다시 그리기가 있는지
  dragging: false,                 // 할 일 줄을 끌어 옮기는 중인지(reorder.js)
  lastPick: { day: '', at: 0 },    // 달력에서 마지막으로 누른 날과 시각(두 번 누르기 판별)
  memoTypedAt: 0,                  // 메모를 마지막으로 친 시각
  pop: null,                       // 열려 있는 작은 창(POP 값). 없으면 null
  reminder: false,                 // 지난 할 일 알림이 열려 있는지
  story: false,                    // 인형 이야기 카드가 열려 있는지(story.js)
  remindChecked: '',               // 알림을 띄울지 확인을 마친 날(날짜 키)
  touched: false,                  // 연 뒤에 사용자가 한 번이라도 누르거나 쳤는지
  cat: '',                         // 할 일 탭에서 칩으로 거르는 분류 id. ''이면 전체. 저장하지 않아 다시 열면 전체로 보인다
  sheet: null,                     // 종이를 덮고 열려 있는 장: 'routine'(매일 할 일) 또는 'cats'(분류). 없으면 null
  rtEdit: null,                    // 매일 할 일 장에서 고치는 중인 매일 할 일의 id
  grpAdd: null,                    // 묶어 볼 때 ＋로 더하기 칸을 연 묶음의 분류 id(분류 없음은 ''). 닫혔으면 null(js/cats.js)
  grpAddText: '',
  catChart: null,                  // 카테고리 장에서 컬러차트가 열린 곳: 분류 id, 새 카테고리 칸이면 'new', 닫혔으면 null(js/cats.js)
  newCatColor: '',                 // 새 카테고리에 고른 색. ''이면 아직 쓰지 않은 첫 색                  // 그 칸에 적던 글. 목록을 다시 그려도 남게 여기 둔다
};

// env: 어디에서 열렸는지. 시작할 때 pin.js와 main.js가 채운다
export const env = {
  standalone: false,            // Claude 밖에서 도는 사이트판인지
  desktop: null,                // Claude 데스크톱 앱의 창 기능. 없으면 null
  inApp: false,                 // 설치한 Claude 앱 안인지
  install: INSTALL.UNAVAILABLE, // Claude 데스크톱 앱이 알려 주는 설치 상태
  pinned: false,                // 설치한 Claude 앱에서 항상 위가 켜져 있는지
  shaped: false,                // 설치한 Claude 앱의 창에 틀과 바탕이 없는지(윤곽만 보이는 창)
  justPinned: false,            // 방금 고정을 켜서 창이 다시 만들어진 직후인지. 끄는 법을 한 번 알려 준다
  pip: null,                    // 메모지가 옮겨 가 있는 작은 창. 없으면 null
  installEvt: null,             // 크롬·엣지가 "설치할 수 있다"고 알려 준 이벤트
};
