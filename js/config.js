// 설정. 기능을 켜고 끄는 값, 그림 경로, 상태값의 이름, 제한, 시간, 저장 키를 한곳에 모았다.
// 화면의 색·크기·여백은 css/tokens.css에 있다. 조절하는 값은 이 두 파일에만 둔다.

/* ───────── 앱 ───────── */
export const APP = Object.freeze({
  name: '언제나 함께',  // 앱 이름. 백업 파일 이름과 공유 제목에 쓴다. 화면의 이름은 index.html과 매니페스트에 있다(2026-12-11에 '예수님 인형 메모지'에서 바꿈)
  id: 'jesus-doll-memo',       // 백업 파일 안에 적는 앱 표시
  version: '2026-12-23.1',     // 판. 배포한 날짜와 그날의 차례. 고쳐서 배포할 때마다 바꾼다. 설정 창 맨 아래와 의견에 붙는 정보에 쓴다
  backupVersion: 3,            // 백업 파일 형식의 판. 2부터 할 일에 state가, 3부터 분류와 매일 할 일(plan), 할 일의 분류(g), 둘째 장부터의 메모(notes)가 들어간다
});

/* ───────── 기능 켜고 끄기 ───────── */
export const FEATURES = Object.freeze({
  lamb: true,        // 어린 양을 보인다
  churchDays: true,  // 달력에 교회 절기를 표시한다
  krDays: true,      // 달력에 한국의 공휴일(빨간 날)과 명절을 표시한다. 목록은 아래 KR_DAYS
  reminder: true,    // 날짜가 지난 미완료 할 일을 다음 날 처음 열 때 알린다. 끄면 '오늘로 가져오기' 버튼만 남고 설정 창의 '지난 할 일'도 사라진다
  cheer: true,       // 하루 할 일을 모두 마치면 인형이 뛰고 하트가 뜬다
  story: true,       // 인형을 누르면 한마디를 건네고, 연달아 세 번 누르면 인형 이야기 카드가 열린다. 어린 양을 누르면 선한 목자의 한마디가 뜬다(js/story.js)
  doneLast: true,    // 할 일 목록을 '아직 하지 않음 → 보류 → 완료' 묶음으로 보인다. 끄면 순서 값 그대로 섞어 보인다
  reorder: true,     // 할 일을 꾹 눌러 끌거나 Alt+↑↓로 순서를 바꾼다. 위의 묶음 안에서만 움직인다
  backup: true,      // 설정 창에 백업 저장과 불러오기를 둔다(사이트판)
  install: true,     // 설정 창에 설치 버튼과 홈 화면 안내를 둔다(사이트판)
  shortcuts: true,   // 자판 단축키
  voc: true,         // 설정 창에 '의견 보내기'를 둔다. 아래 VOC의 form이 비어 있으면 켜 두어도 보이지 않는다
  diag: true,        // 설정 창 맨 아래의 판 번호를 빠르게 다섯 번 누르면 진단 정보 창이 열린다
  cross: true,       // 위쪽 그림에 작은 십자가를 둔다. 누르면 대속을 말하는 말씀 한 줄이 뜬다(말씀은 js/text.js의 TEXT.cross)
  cats: true,        // 할 일 분류. 분류를 만들면 할 일 탭에 분류 칩 줄이 보이고, 할 일의 동그라미가 분류 색을 띤다(js/cats.js). 끄면 칩 줄과 색, 설정 창의 '할 일 분류'가 사라진다. 저장된 분류는 그대로 남는다
  memos: true,       // 메모를 여러 장 쓴다(js/memo.js). 메모지 탭에 '메모 목록'과 '새 메모'가 생긴다. 끄면 첫 장 하나만 보인다. 둘째 장부터 적어 둔 것은 그대로 남는다
  groupAdd: true,    // 분류별로 묶어 볼 때 묶음 제목의 ＋로 그 분류에 바로 할 일을 더한다(js/cats.js). 끄면 ＋가 사라지고 아래 입력 칸으로만 더한다
  routines: true,    // 매일 할 일. 적어 둔 할 일이 날이 바뀐 뒤 처음 열 때 오늘 목록에 자동으로 들어간다(js/routine.js). 끄면 버튼과 자동으로 넣기가 멈춘다. 적어 둔 것은 그대로 남는다
});

/* ───────── 테마 ───────── */
export const THEME = Object.freeze({ MEADOW: 'meadow', SNOW: 'snow', XMAS: 'xmas' });
// 설정 창에 보이는 순서와 이름. id는 css/tokens.css의 data-theme 값, index.html의 그림 이름(scene-…, st-…, art-…)과 같아야 한다
export const THEMES = Object.freeze([
  { id: THEME.MEADOW, name: '풀밭' },
  { id: THEME.SNOW, name: '눈 오는 날' },
  { id: THEME.XMAS, name: '성탄' },
]);
export const FIRST_THEME = 'auto';  // 처음 열 때의 테마. 'auto'면 아래 달별 표를 따르고, THEME 값 하나를 적으면 늘 그 테마로 시작한다
export const THEME_BY_MONTH = Object.freeze([  // 'auto'일 때 1월부터 12월까지의 테마
  THEME.SNOW, THEME.SNOW, THEME.MEADOW, THEME.MEADOW, THEME.MEADOW, THEME.MEADOW,
  THEME.MEADOW, THEME.MEADOW, THEME.MEADOW, THEME.MEADOW, THEME.MEADOW, THEME.XMAS,
]);

/* ───────── 그림 ─────────
   인형과 어린 양의 그림 파일. 테마마다 다르게 하려면 { meadow: …, snow: …, xmas: … }처럼 묶어 적고, 경로 하나만 적으면 모든 테마에 그 그림을 쓴다.
   적지 않은 테마는 meadow 그림을 쓴다. 비우면('') index.html에 그려 둔 기본 그림을 쓰고, 파일을 읽지 못해도 기본 그림으로 돌아간다.
   그림은 종이의 위쪽 가장자리에 앉는다. 크기와 자리는 css/tokens.css의 --art-… 값이다.
   인형 그림 세 장은 같은 크기의 판(300×390)에 아래를 맞춰 그려 두었다. 그래서 테마를 바꿔도 앉은 자리가 같다.
   파일을 더하거나 이름을 바꾸면 sw.js의 APP_FILES도 고친다.
   지금 그림은 받은 스티커 그림의 화면 캡처에서 떼어 낸 임시 그림이다. 원본을 받으면 같은 이름의 파일로 바꾼다. */
export const IMAGES = Object.freeze({
  doll: Object.freeze({ meadow: 'images/doll-meadow.webp', snow: 'images/doll-snow.webp', xmas: 'images/doll-xmas.webp' }),  // 인형. 초원은 기타, 눈은 성경 읽기, 성탄은 하트
  lamb: 'images/lamb.webp',  // 어린 양
});

/* ───────── 상태값 ───────── */
// 할 일 하나의 상태. 저장되는 값이므로 이름을 바꾸면 예전 내용을 읽지 못한다
export const ITEM_STATE = Object.freeze({
  TODO: 'todo',  // 아직 하지 않음
  DONE: 'done',  // 완료
  HOLD: 'hold',  // 보류: 하지 않았지만 지난 할 일 알림에서는 빼 둔다
});
export const TAB = Object.freeze({ TODO: 'todo', CAL: 'cal', MEMO: 'memo' });  // 탭. index.html의 data-tab, panel-… 과 같아야 한다
export const POP = Object.freeze({ SETTINGS: 'settings', PIN: 'pin', DIAG: 'diag', MOVE: 'move' });  // 위쪽 버튼 아래에 펼쳐지는 작은 창의 종류
export const SYNC_MODE = Object.freeze({  // 계정 저장(Claude 아티팩트판)의 상태
  LOCAL: 'local',            // 계정 저장소 없음. 이 기기에만 저장
  CONNECTING: 'connecting',  // 연결하는 중
  WAITING: 'waiting',        // 아직 닿지 못함. 다시 시도하는 중
  SYNCED: 'synced',          // 계정에 저장됨
  READONLY: 'readonly',      // 계정 저장소가 쓰기를 거절함
  FULL: 'full',              // 계정 저장소가 가득 참
});
export const INSTALL = Object.freeze({ UNAVAILABLE: 'unavailable', AVAILABLE: 'available', INSTALLED: 'installed' });  // Claude 데스크톱 앱이 알려 주는 설치 상태
export const ICON_SHAPE = Object.freeze({ MAC: 'mac', TILE: 'tile', FULL: 'full' });  // 아이콘 모양: 맥 틀, 모서리가 둥근 정사각형, 가득 찬 정사각형

/* ───────── 분류와 매일 할 일 ───────── */
// 분류 색의 이름. 실제 색은 css/tokens.css의 --cat-… 값이다. 새 분류는 아직 쓰지 않은 색을 이 차례로 받고, 분류 장에서 색 동그라미를 누르면
// 다른 분류가 쓰지 않는 다음 색으로 바뀐다. 그래서 분류 수(LIMITS.cats)만큼 색이 있으면 분류마다 색이 다르다.
// 2026-12-14.3에 테마의 색(강조색, 달력의 일요일·토요일, 절기 별)과 헷갈리지 않는 색으로 바꾸고 teal, olive를 더했다. 색 값만 바꾸고 이름은 그대로 두었다.
// 이름은 저장되는 값이라 바꾸지 않는다. 바꾸면 예전 판의 창이 모르는 이름을 첫 색으로 읽고 그대로 다시 저장해, 다른 창의 분류 색까지 바뀔 수 있다.
// 색을 더하려면 이름을 끝에 붙이고 tokens.css와 css/app.css의 [data-color]에 같은 이름을 적는다
// 2026-12-18.3에 열여섯 색(grape부터)을 더해 스물네 가지가 되었다. 새 이름은 모두 글자 차례로 'blue' 뒤에 오게 골랐다. 예전 판의 창이 모르는 이름을 첫 색(blue)으로 읽고
// 다시 저장해도, 고친 시각이 같으면 합칠 때 글자 차례로 뒤인 쪽이 남으므로(store.js의 mergeList) 새 판의 창에서는 고른 색이 남는다
export const CAT_COLORS = Object.freeze(['blue', 'orange', 'green', 'violet', 'rose', 'teal', 'brown', 'olive', 'grape', 'indigo', 'emerald', 'wine', 'slate', 'salmon', 'khaki', 'plum',
  'mauve', 'moss', 'cherry', 'lavender', 'honey', 'forest', 'sage', 'cobalt']);
// 2026-12-18.2까지의 판이 아는 색의 수(CAT_COLORS의 앞쪽 여덟). 그 판의 창이 같이 열려 있으면 새 색을 첫 색으로 바꿔 저장하므로,
// 그런 창이 열려 있는지 알아보는 데 쓴다(js/persist.js의 takeStored)
export const CAT_COLORS_BEFORE = 8;
// 카테고리 장의 컬러차트에 놓는 차례. 한 줄에 여덟 칸(css/app.css의 .cat-chart)이라 붉은 쪽, 초록 쪽, 푸른 쪽이 한 줄씩 된다. CAT_COLORS에 있는 이름만 쓴다
export const CAT_CHART = Object.freeze([
  'wine', 'cherry', 'rose', 'mauve', 'salmon', 'orange', 'brown', 'honey',
  'khaki', 'olive', 'green', 'moss', 'forest', 'sage', 'emerald', 'teal',
  'blue', 'cobalt', 'slate', 'indigo', 'lavender', 'violet', 'grape', 'plum',
]);
export const ROUTINE = Object.freeze({
  idPrefix: 'r:',        // 매일 할 일에서 온 할 일의 id 앞머리. 뒤에 '매일 할 일의 id:날짜'가 붙는다. 그래서 같은 날 두 번 들어가지 않고, 지운 것도 되살아나지 않는다. 저장되는 값이므로 바꾸지 않는다
  orderBase: -100000,    // 매일 할 일에서 온 할 일의 순서 값. 직접 적은 할 일(만든 시각)보다 작아 목록 맨 위에 온다
  allDays: Object.freeze([0, 1, 2, 3, 4, 5, 6]),  // 요일 번호(0 일요일 … 6 토요일). 처음 적을 때는 모든 요일이 골라져 있다
  weekdays: Object.freeze([1, 2, 3, 4, 5]),        // '평일'로 부르는 요일
});

// 메모 여러 장. 첫 장은 예전부터 있던 메모(store.memo)이고 이 id로 부른다. 저장되는 값(기억해 둔 마지막 메모)이므로 바꾸지 않는다
export const MEMO = Object.freeze({ mainId: 'main' });
// 도구 줄(매일 할 일 | 카테고리 칩)이 넘칠 때(js/cats.js). 넘친 쪽 끝의 화살표, 마우스 휠, 마우스로 끌기로 옆으로 민다. 화살표의 폭은 css/tokens.css의 --tools-arrow-w
export const TOOLS_SCROLL = Object.freeze({
  step: 0.7,       // 화살표를 한 번 누르면 줄 폭의 이만큼 민다
  dragStart: 6,    // 마우스로 이만큼(px) 끌어야 미는 것으로 친다. 덜 움직이면 칩을 누른 것이다
  wheelLine: 16,   // 휠이 줄 단위로 알려 올 때 한 줄을 이만큼(px)으로 친다
});

/* ───────── 제한 ───────── */
export const LIMITS = Object.freeze({
  itemText: 200,        // 할 일 한 줄에 입력할 수 있는 글자 수
  itemTextStored: 500,  // 저장된 것을 읽을 때 받아 주는 글자 수
  memoText: 50000,      // 메모지의 글자 수
  itemsPerDay: 300,     // 하루에 적을 수 있는 할 일의 수. 다 차면 더 적지 않고 알림 띠로 알린다
  itemsPerDayStored: 1000,  // 저장된 것을 읽을 때 받아 주는 하루치 할 일의 수. 되돌리기나 기기 사이 합치기로 위의 수를 조금 넘은 날도 잃지 않게 넉넉히 둔다
  deletesPerDay: 600,   // 하루치에 남겨 두는 지운 기록의 수
  idLength: 40,         // 항목 id의 길이
  cats: 8,              // 만들 수 있는 분류의 수
  catName: 12,          // 분류 이름의 글자 수
  routines: 30,         // 적어 둘 수 있는 매일 할 일의 수
  memos: 50,            // 메모의 수(첫 장을 빼고 더 만들 수 있는 수). 한 장의 글자 수는 memoText
  memoTitle: 40,        // 메모 목록에 제목(첫 줄)으로 보이는 글자 수
  planDeletes: 200,     // 분류와 매일 할 일을 지운 기록을 남겨 두는 수
  overdueDays: 30,      // 지난 할 일을 며칠 전 것까지 살피는지
  vocText: 1000,        // 의견 한 건의 글자 수
  vocContact: 100,      // 의견에 적는 연락처의 글자 수
  vocQueue: 20,         // 인터넷이 없어 보내지 못하고 이 기기에 모아 두는 의견의 수
  diagTaps: 5,          // 진단 정보 창을 열려면 판 번호를 누르는 횟수
});

/* ───────── 시간(밀리초) ───────── */
export const TIMING = Object.freeze({
  saveDelay: 250,       // 고친 뒤 이 기기에 저장하기까지 기다리는 시간. 연달아 고치면 마지막 한 번만 저장한다
  toast: 5200,          // 알림 띠(되돌리기)가 떠 있는 시간
  verse: 8000,          // 십자가를 눌러 띄운 말씀이 떠 있는 시간
  cheer: 1600,          // 모두 마쳤을 때 인형이 뛰는 시간
  dollTap: 420,         // 인형을 연달아 누른 것으로 치는 간격. 이 시간 안에 다시 누르지 않으면 한마디를 건넨다
  doneSink: 450,        // 완료를 누른 뒤 그 줄이 아래 묶음으로 내려가기 시작할 때까지. 도장이 찍히는 것을 본 뒤에 움직인다
  closeWait: 400,       // 윤곽만 보이는 창의 닫기(×)를 누른 뒤 이 시간이 지나도 창이 그대로면 창을 내린다
  sinkGuard: 1500,      // 내려가는 움직임이 끝났다는 신호가 오지 않아도 이 시간 뒤에는 줄의 떠오른 모습을 걷는다. css/tokens.css의 --sink-move보다 길어야 한다
  doublePick: 450,      // 달력의 같은 날을 이 시간 안에 두 번 누르면 그 날의 할 일로 간다
  dayCheck: 20000,      // 자정이 지났는지 확인하는 간격
  appWindowFit: 300,    // 설치하는 순간 앱 창으로 바뀐 뒤 창 크기를 맞추기까지 기다리는 시간
  resumeWindow: 20000,  // 설치한 Claude 앱이 창을 다시 만들 때, 이 시간 안이면 보던 자리로 돌아간다
  memoQuiet: 5000,      // 메모를 치는 중에는 다른 기기의 메모를 이만큼 쉰 뒤에 받는다
  iosScrollFix: 80,     // 아이폰: 자판이 내려간 뒤 화면 위치를 되돌리기까지
  typingEnd: 400,       // 휴대폰: 글 칸에서 커서가 빠진 뒤 접어 둔 위쪽 그림을 되돌리기까지. 누르는 도중에 화면이 밀리지 않게 누르기가 끝난 뒤로 미룬다
  updateQuiet: 10000,   // 새 판으로 스스로 새로 고친 뒤 이 시간 안에는 다시 새로 고치지 않는다
  runtimePoll: 150,     // Claude 런타임이 붙었는지 확인하는 간격
  runtimeTries: 20,     // 그 확인의 횟수
  // 계정에 보내기(Claude 아티팩트판)
  push: 700,            // 고친 뒤 계정에 보내기까지
  pushMemo: 1500,       // 메모를 친 뒤 계정에 보내기까지
  pushAgain: 400,       // 보내는 사이에 또 고쳤을 때 다시 보내기까지
  pushRemote: 500,      // 받은 내용과 합친 결과를 되돌려 보내기까지
  pushMissing: 300,     // 계정에 없는 날을 보내기까지
  pushOnline: 200,      // 인터넷이 돌아왔을 때 밀린 것을 보내기까지
  pushRetry: 1500,      // 실패했을 때 다시 보내는 간격(횟수만큼 곱한다)
  pushRetryJitter: 800, // 그 간격에 더하는 무작위 시간
  pushRetries: 3,       // 다시 보내는 횟수
  syncWait: 10000,      // 연결을 기다리다 '아직 닿지 못함'으로 바꾸기까지
  listenRetry: 15000,   // 연결이 끊겼을 때 다시 여는 간격(횟수만큼 곱한다)
  listenRetries: 3,     // 다시 여는 횟수
  diagTapWindow: 3000,  // 판 번호를 이 시간 안에 LIMITS.diagTaps번 누르면 진단 정보 창이 열린다
});

/* ───────── 화면 자판(휴대폰과 태블릿) ───────── */
export const KEYBOARD = Object.freeze({
  minHeight: 150,  // 화면 자판의 가장 낮은 높이(px). 창이 가장 높았을 때보다 이만큼 넘게 낮으면 자판이 올라온 것으로 보고, 한 번에 이만큼 넘게 높아지면 자판이 내려간 것으로 본다. 주소창이 접히고 펴질 때(60px 안팎)와 가리는 값
});

/* ───────── 할 일 끌어 옮기기(js/reorder.js) ───────── */
export const DRAG = Object.freeze({
  hold: 400,    // 손가락으로 이만큼(밀리초) 꾹 누르면 끌 수 있다. 마우스는 누른 채 움직이면 바로 끈다
  slop: 8,      // 꾹 누르는 동안 이만큼(px) 넘게 움직이면 끌기가 아니라 목록 넘기기로 본다
  edge: 36,     // 끄는 중 손가락이 목록의 위아래 끝에서 이만큼(px) 안에 들어오면 목록을 굴린다
  scroll: 9,    // 그때 한 번(화면 한 장)에 굴리는 양(px)
  buzz: 12,     // 끌기가 시작될 때 휴대폰을 떨게 하는 시간(밀리초). 안드로이드만 된다. 0이면 떨지 않는다
  clickGuard: 1000,  // 끌었다 놓은 뒤 이 시간(밀리초) 안에 오는 클릭 한 번은 줄을 누른 것(완료)으로 치지 않는다
});

/* ───────── 저장 키 ─────────
   브라우저 저장소(localStorage)에 쓰는 이름. 바꾸면 저장된 내용을 찾지 못하므로 바꾸지 않는다. */
export const KEYS = Object.freeze({
  data: 'jdm:data:v1:',     // 할 일과 메모. 뒤에 저장 이름(local 또는 계정 id)이 붙는다
  ui: 'jdm:ui:v1',          // 테마, 열린 탭, 고정 여부, 지난 할 일 알림을 본 날과 스스로 띄울지
  namespace: 'jdm:ns',      // 지금 쓰는 저장 이름
  keep: 'jdm:keep',         // 브라우저에 오래 보관을 청했다는 표시
  sized: 'jdm:sized',       // 설치한 앱의 창 크기를 한 번 맞췄다는 표시
  resume: 'jdm:resume',     // 설치한 Claude 앱: 창을 다시 만들기 전에 보던 자리
  bounds: 'jdm:bounds',     // 설치한 Claude 앱: 창을 다시 만들기 전의 위치
  pinTry: 'jdm:pinTry',     // 설치한 Claude 앱: 고정을 한 번 다시 시도했다는 표시
  placed: 'jdm:placed',     // 설치한 Claude 앱: 창을 처음 자리에 놓았다는 표시
  reloaded: 'jdm:reloaded', // (sessionStorage) 새 판으로 스스로 새로 고친 시각
  voc: 'jdm:voc:v1',        // 인터넷이 없어 아직 보내지 못한 의견
  memos: 'jdm:memos:v1:',   // 둘째 장부터의 메모. 뒤에 저장 이름이 붙는다. 첫 장은 예전처럼 data의 memo다(2026-12-14부터)
  plan: 'jdm:plan:v1:',     // 분류와 매일 할 일. 뒤에 저장 이름이 붙는다. 할 일(data)과 따로 두어, 예전 판의 창이 할 일을 저장할 때 함께 지워지지 않게 한다(2026-12-14부터)
});

/* ───────── 설치한 앱의 첫 창(사이트판, 크롬·엣지) ─────────
   설치한 앱을 처음 열 때 창을 한 번 메모지 크기로 맞춘다(크기는 css/tokens.css의 --app-w, --app-h). 그 뒤에는 쓰는 사람이 바꾼 크기를 건드리지 않는다.
   fit은 맞춘 크기의 차례다. 기본 크기를 바꾸고 이미 설치한 창에도 한 번 적용하려면 숫자를 올린다 */
export const APP_WINDOW = Object.freeze({ fit: '3' });

/* ───────── 이사: 메모지의 주소가 바뀌었을 때 ─────────
   브라우저는 적어 둔 내용을 주소마다 따로 저장한다. 주소를 옮기면 옛 주소에 적어 둔 할 일과 메모는 새 주소로 따라가지 않는다.
   그래서 옛 주소에서 열었을 때 이사 안내를 띄워, 백업을 저장하고 새 주소에서 불러오게 한다(js/settings.js의 moveSection).
     from  옛 주소의 호스트. 이 호스트에서 열렸을 때만 안내가 뜬다
     to    새 주소(https://로 시작해 /로 끝나게). 비워 두면 어디에서도 안내가 뜨지 않는다 */
export const MOVE = Object.freeze({ from: 'jesuslovedk.github.io', to: 'https://jesuslovesyoukr.github.io/jd-memo/' });

/* ───────── 의견 보내기(VoC) ─────────
   의견은 구글 폼으로 보내고, 폼에 연결한 구글 시트에 쌓인다. 앱에는 서버가 없다.
   구글 폼에서 '미리 채워진 링크 가져오기'로 만든 링크를 보면 아래 값을 알 수 있다.
     form: 링크에서 viewform까지(…/forms/d/e/폼번호/viewform)
     fields: 링크 안의 entry.숫자. 칸마다 하나씩
   form이 비어 있으면 설정 창에 '의견 보내기'가 보이지 않는다.
   Claude 아티팩트판은 다른 주소로 보낼 수 없어, 이 폼을 새 창으로 여는 링크를 보인다. */
export const VOC = Object.freeze({
  form: 'https://docs.google.com/forms/d/e/1FAIpQLSeCPhebckWHEe3P0kqy0gjj-kyc77VEfxjaeTQUCuZPienj0w/viewform',
  fields: Object.freeze({
    kind: 'entry.1877244203',     // 종류(불편해요, 바라는 점, 좋아요)
    text: 'entry.1871823661',     // 내용
    contact: 'entry.993277434',   // 연락처(적지 않아도 된다)
    info: 'entry.1937475330',     // 기기와 판 정보. 사용자가 끄면 비워서 보낸다
  }),
});

/* ───────── 교회 절기 ─────────
   달력에 표시하는 날. 한 줄이 절기 하나다. 날짜는 세 가지 방법으로 적는다.
     fromEaster: 날수      부활절에서 며칠 뒤(앞이면 음수)
     advent: true          성탄절 전 네 번째 주일(대림절 첫째 주일)
     month: 달, day: 날    해마다 같은 날 */
/* ───────── 인형 이야기 ─────────
   taps  인형을 연달아 몇 번 누르면 이야기 카드가 열리는지. 사흘 만의 부활을 따라 3이다.
   link  카드의 '키링 보러 가기'가 여는 주소. 비워 두면 버튼이 보이지 않는다. 누를 때만 열리고 앱이 따로 보내는 것은 없다 */
export const STORY = Object.freeze({ taps: 3, link: '' });

export const CHURCH_DAYS = Object.freeze([
  { name: '사순절 시작', fromEaster: -46 },
  { name: '종려주일', fromEaster: -7 },
  { name: '성금요일', fromEaster: -2 },
  { name: '부활절', fromEaster: 0 },
  { name: '성령강림절', fromEaster: 49 },
  { name: '대림절 시작', advent: true },
  { name: '성탄절', month: 12, day: 25 },
]);

/* ───────── 한국의 공휴일과 명절 ─────────
   달력에 표시하는 날. 한 줄이 날 하나다. 2026년 12월의 법을 따른다(노동절과 제헌절은 2026년부터 공휴일).
     month, day         양력으로 해마다 같은 날
     lunar: [달, 날]    음력 날짜. 양력 날짜는 아래 LUNAR_MONTHS로 찾는다
     around: 1          앞뒤 하루씩도 같은 이름으로 쉰다(설날, 추석)
     off: true          쉬는 날(달력에 빨간 숫자). 없으면 이름만 보인다
     since              그 해부터 넣는다
     sub, subSince      대체공휴일. 'weekend'는 토요일·일요일·다른 공휴일과 겹치면, 'sunday'는 일요일·다른 공휴일과 겹치면
                        그다음 첫 평일(토요일, 일요일, 공휴일이 아닌 날)을 쉰다. subSince 해부터 적용된다.
                        같은 날 겹친 공휴일이 여럿이어도 대체공휴일은 하루다(2025년 5월 5일 어린이날과 부처님오신날 → 5월 6일 하루) */
export const KR_DAYS = Object.freeze([
  { name: '신정', month: 1, day: 1, off: true },
  { name: '설날', lunar: [1, 1], around: 1, off: true, sub: 'sunday', subSince: 2014 },
  { name: '정월대보름', lunar: [1, 15] },
  { name: '삼일절', month: 3, day: 1, off: true, sub: 'weekend', subSince: 2021 },
  { name: '노동절', month: 5, day: 1, off: true, since: 2026, sub: 'weekend', subSince: 2026 },
  { name: '어린이날', month: 5, day: 5, off: true, sub: 'weekend', subSince: 2014 },
  { name: '부처님오신날', lunar: [4, 8], off: true, sub: 'weekend', subSince: 2023 },
  { name: '단오', lunar: [5, 5] },
  { name: '현충일', month: 6, day: 6, off: true },
  { name: '제헌절', month: 7, day: 17, off: true, since: 2026, sub: 'weekend', subSince: 2026 },
  { name: '광복절', month: 8, day: 15, off: true, sub: 'weekend', subSince: 2021 },
  { name: '추석', lunar: [8, 15], around: 1, off: true, sub: 'sunday', subSince: 2014 },
  { name: '개천절', month: 10, day: 3, off: true, sub: 'weekend', subSince: 2021 },
  { name: '한글날', month: 10, day: 9, off: true, sub: 'weekend', subSince: 2021 },
  { name: '성탄절', month: 12, day: 25, off: true, sub: 'weekend', subSince: 2023 },
]);

// 선거일과 임시공휴일. 해마다 같지 않아서 정해질 때마다 한 줄씩 더한다(쉬는 날로 표시된다)
export const KR_EXTRA_DAYS = Object.freeze({
  '2024-04-10': '국회의원 선거일',
  '2024-10-01': '임시공휴일',
  '2025-01-27': '임시공휴일',
  '2025-06-03': '대통령 선거일',
  '2026-06-03': '지방선거일',
  '2028-04-12': '국회의원 선거일',  // 공직선거법이 정한 날. 법이 바뀌면 고친다
});

/* 음력 달의 첫날(양력). 한 줄이 음력 한 해이고, 1월부터 12월까지 평달 첫날의 '월일'이다(윤달은 뺀다).
   12월 첫날이 다음 해 1월이면 '01..'로 적혀 있다. 한국천문연구원 음양력 자료와 같은 값이다(2026~2028년을 대조).
   이 표에 없는 해에는 설날, 추석 같은 음력 날이 달력에 나오지 않는다. 한국천문연구원 '달력자료'에서 그 해를 찾아 한 줄을 더한다. */
export const LUNAR_MONTHS = Object.freeze({
  2019: '0205 0307 0405 0505 0603 0703 0801 0830 0929 1028 1127 1226',
  2020: '0125 0224 0324 0423 0621 0721 0819 0917 1017 1115 1215 0113',
  2021: '0212 0313 0412 0512 0610 0710 0808 0907 1006 1105 1204 0103',
  2022: '0201 0303 0401 0501 0530 0629 0729 0827 0926 1025 1124 1223',
  2023: '0122 0220 0420 0520 0618 0718 0816 0915 1015 1113 1213 0111',
  2024: '0210 0310 0409 0508 0606 0706 0804 0903 1003 1101 1201 1231',
  2025: '0129 0228 0329 0428 0527 0625 0823 0922 1021 1120 1220 0119',
  2026: '0217 0319 0417 0517 0615 0714 0813 0911 1011 1109 1209 0108',
  2027: '0207 0308 0407 0506 0605 0704 0802 0901 0930 1029 1128 1228',
  2028: '0127 0225 0326 0425 0524 0722 0820 0919 1018 1116 1216 0115',
  2029: '0213 0315 0414 0513 0612 0712 0810 0908 1008 1106 1205 0104',
  2030: '0203 0304 0403 0502 0601 0701 0730 0829 0927 1027 1125 1225',
  2031: '0123 0222 0323 0521 0620 0719 0818 0917 1016 1115 1214 0113',
  2032: '0211 0312 0410 0509 0608 0707 0806 0905 1004 1103 1203 0101',
  2033: '0131 0301 0331 0429 0528 0627 0726 0825 0923 1023 1122 0120',
  2034: '0219 0320 0419 0518 0616 0716 0814 0913 1012 1111 1211 0110',
  2035: '0208 0310 0408 0508 0606 0705 0804 0902 1001 1031 1130 1229',
  2036: '0128 0227 0328 0426 0526 0624 0822 0920 1019 1118 1218 0116',
  2037: '0215 0317 0416 0515 0614 0713 0811 0910 1009 1107 1207 0105',
  2038: '0204 0306 0405 0504 0603 0702 0801 0830 0929 1028 1126 1226',
  2039: '0124 0223 0325 0423 0523 0721 0820 0918 1018 1116 1216 0114',
  2040: '0212 0313 0411 0511 0610 0709 0808 0907 1006 1105 1204 0103',
  2041: '0201 0303 0401 0430 0530 0628 0728 0827 0925 1025 1124 1223',
  2042: '0122 0220 0420 0519 0618 0717 0816 0914 1014 1113 1212 0111',
  2043: '0210 0311 0410 0509 0607 0707 0805 0903 1003 1102 1201 1231',
  2044: '0130 0229 0329 0428 0527 0625 0725 0921 1021 1119 1219 0118',
  2045: '0217 0319 0417 0517 0615 0714 0813 0911 1010 1109 1208 0107',
  2046: '0206 0308 0406 0506 0605 0704 0802 0901 0930 1029 1128 1227',
  2047: '0126 0225 0326 0425 0525 0723 0821 0920 1019 1117 1217 0115',
  2048: '0214 0314 0413 0513 0611 0711 0810 0908 1008 1106 1206 0104',
  2049: '0202 0304 0402 0502 0531 0630 0730 0828 0927 1027 1125 1225',
  2050: '0123 0222 0323 0521 0619 0719 0817 0916 1016 1114 1214',
});

/* ───────── 아이콘 그리기 ─────────
   설치한 Claude 앱의 Dock 아이콘을 그릴 때 쓰는 값. tools/icon-maker.html, icons/source.svg와 같은 값이다. */
export const ICON = Object.freeze({
  base: 1024,         // 아래 숫자의 기준 크기
  size: 512,          // 그리는 크기
  tileRadius: 0.225,  // 모서리가 둥근 정사각형: 반지름 / 한 변
  macTile: 824,       // 맥 틀: 가운데 사각형의 한 변
  macRadius: 185.4,   // 맥 틀: 모서리 반지름
  macShadowBlur: 22,
  macShadowDrop: 11,
  pic: Object.freeze({ x: 205, y: 150, w: 723, h: 940 }),  // 인형 그림(IMAGES.doll의 meadow)을 아이콘 안에 놓는 자리. icons/source.svg의 image와 같은 값
});

/* ───────── 설치한 Claude 앱의 창을 처음 놓는 자리 ───────── */
export const PLACEMENT = Object.freeze({ anchor: 'top_right', margin: 28 });

/* ───────── 설치한 Claude 앱에서 고정했을 때의 창(js/pin.js) ─────────
   틀도 바탕도 없는 투명한 창으로 바꿔 메모지의 윤곽만 보이게 한다. 이름은 Claude 데스크톱 앱(Electron)의 창 옵션이다.
   창의 크기는 css/tokens.css의 --float-w, --float-h를 쓴다. 옵션이 하나라도 달라지면 창이 다시 만들어지므로 늘 같은 값을 보낸다 */
export const PIN_WINDOW = Object.freeze({
  frame: false,           // 제목 표시줄과 창 테두리를 없앤다
  transparent: true,      // 창의 바탕을 칠하지 않는다. 메모지의 둥근 모서리 바깥으로 뒤의 화면이 보인다
  alwaysOnTop: true,      // 다른 창 위에 둔다
  dragHeight: 0,          // 앱이 창 위쪽에 깔아 주는 끌기 띠를 없앤다. 끄는 자리는 css/app.css가 정한다(위쪽 그림)
  hasShadow: false,       // 창 그림자를 끈다. 투명한 창의 그림자는 맥에서 윤곽 밖에 자국으로 남기도 한다
  resizable: false,       // 투명한 창은 크기를 바꾸면 투명이 풀리는 기기가 있다(Electron 문서). 메모지 크기로 고정한다
  maximizable: false,     // 끄는 자리를 두 번 눌러도 커지지 않게
  fullscreenable: false,
});
