// 스크립트가 만드는 글귀. 처음부터 화면에 있는 글귀(탭 이름, 버튼 이름, 입력 칸의 안내)는 index.html에 있다.

export const WEEKDAYS = Object.freeze(['일', '월', '화', '수', '목', '금', '토']);

export const TEXT = Object.freeze({
  undo: '되돌리기',

  date: {
    day: (month, day, weekday) => `${month}월 ${day}일 ${weekday}요일`,
    month: (year, month) => `${year}년 ${month}월`,
  },

  todo: {
    count: (done, total, hold) => `완료 ${done} / ${total}` + (hold ? ` (보류 ${hold})` : ''),
    emptyToday: '오늘도 함께 걸어요',
    emptyOther: '이 날의 할 일을 적어 보세요',
    allDone: '할 일을 모두 마쳤어요',   // 그날의 할 일을 모두 마쳤을 때(인형이 뛰면서). '수고'는 윗사람이 아랫사람에게 하는 말이라 쓰지 않는다
    overdue: (n) => `지난 할 일 ${n}개 살펴보기`,        // 지난 할 일 알림을 여는 버튼
    carry: (n) => `지난 할 일 ${n}개 오늘로 가져오기`,   // 알림 기능을 껐을 때의 버튼
    carried: (n) => `지난 할 일 ${n}개를 오늘로 가져왔어요`,
    deleted: '할 일을 지웠어요',
    full: (n) => `하루에 ${n}개까지 적을 수 있어요`,   // 가득 찬 날에 더 적거나 옮기려 할 때
    hold: '보류',
    checkLabel: (text) => `${text} 완료 표시`,
    editLabel: (text) => `${text} 고치기`,
    deleteLabel: (text) => `${text} 지우기`,
    unholdLabel: (text) => `${text} 보류 풀기`,
    editField: '할 일 고치기',
    countIn: (name, done, total, hold) => `${name} 완료 ${done} / ${total}` + (hold ? ` (보류 ${hold})` : ''),  // 분류 칩으로 거른 동안
    emptyIn: (name) => `${name}에 적은 할 일이 없어요`,
    placeholder: '할 일을 적어 보세요',
    placeholderIn: (name) => `${name} 할 일을 적어 보세요`,  // 분류 칩으로 거른 동안. 여기서 적으면 그 분류로 들어간다
    routineMark: '매일 할 일',  // 매일 할 일에서 온 할 일의 ↻ 표시를 화면 읽기 프로그램이 읽는 말
  },

  // 할 일 분류(js/cats.js). 칩 줄, 분류 장, 고칠 때의 분류 칩, 묶어 보기. 화면에서는 '카테고리'라고 부른다(2026-12-14.4부터)
  cats: {
    all: '전체',
    none: '카테고리 없음',
    manage: '카테고리 수정',
    moveLabel: (name) => `${name} 순서 옮기기`,   // 카테고리 장의 줄 앞 손잡이(화면 읽기 프로그램용)
    moveHint: '끌거나 ↑↓로 순서를 바꿔요',
    oldWindow: '예전 판이 열린 다른 창이 있어요. 그 창을 닫거나 새로 고쳐야 새 색이 남아요.',
    groupToggle: '카테고리별로 묶어 보기',  // 칩 줄의 '전체' 옆 버튼(눌린 채면 묶어 본다). 설정 창의 '카테고리별로 묶기'와 같은 설정
    make: '카테고리 만들기',  // 분류가 하나도 없을 때 도구 줄에 보이는 칩
    newChip: '새 카테고리',   // 할 일을 고칠 때 그 자리에서 분류를 만드는 칩
    newName: '새 카테고리 이름',
    tagLabel: ', 카테고리 ',   // 할 일 글 끝의 분류 이름표 앞에 화면 읽기 프로그램만 읽는 말
    rowLabel: '카테고리로 보기',
    pickLabel: (text) => `${text}의 카테고리`,
    colorLabel: (name) => `${name} 색 고르기`,   // 카테고리 장의 색 동그라미. 누르면 컬러차트가 열린다
    newColorLabel: '새 카테고리의 색 고르기',
    chartLabel: (name) => `${name}의 색`,           // 컬러차트(화면 읽기 프로그램용 이름)
    newChartLabel: '새 카테고리의 색',
    colorAlso: (color, names) => `${color}(${names.join(', ')})`,  // 다른 카테고리도 쓰는 색. 그 카테고리의 이름을 함께 알린다
    // 색 이름(js/config.js의 CAT_COLORS). 컬러차트의 칸에 마우스를 올리면 보이고 화면 읽기 프로그램이 읽는다
    colorNames: { blue: '하늘색', orange: '주황', green: '연두', violet: '보라', rose: '분홍', teal: '청록', brown: '갈색', olive: '올리브',
      grape: '자주', indigo: '남보라', emerald: '초록', wine: '와인색', slate: '회청색', salmon: '다홍', khaki: '카키', plum: '자두색',
      mauve: '모브', moss: '이끼색', cherry: '체리', lavender: '라벤더', honey: '꿀색', forest: '진초록', sage: '세이지', cobalt: '파랑' },
    nameLabel: (name) => `${name} 이름`,
    deleteLabel: (name) => `${name} 카테고리 지우기`,
    count: (n) => `${n}개`,
    added: (name) => `'${name}' 카테고리를 만들었어요`,
    deleted: (name) => `'${name}' 카테고리를 지웠어요. 할 일은 그대로 있어요`,
    full: (n) => `카테고리는 ${n}개까지 만들 수 있어요`,
    same: '같은 이름의 카테고리가 있어요',
    empty: '아직 만든 카테고리가 없어요',
    groupCount: (done, total) => `${done}/${total}`,
    addTo: (name) => `${name}에 할 일 더하기`,   // 묶어 볼 때 묶음 제목의 ＋
    addToNone: '카테고리 없이 할 일 더하기',
    adderLabel: (name) => `${name}에 더할 할 일`,  // ＋를 누르면 묶음 끝에 열리는 칸(화면 읽기 프로그램용 이름)
    adderLabelNone: '카테고리 없이 더할 할 일',
    fold: (name) => `${name} 접기`,
    unfold: (name) => `${name} 펴기`,
  },

  // 매일 할 일(js/routine.js)
  routine: {
    open: '매일 할 일',
    example: '묵상',          // 처음 열었을 때 예로 보여 주는 매일 할 일. 진하게 보인다
    exampleTitle: '이렇게 시작해 보세요',
    exampleAdd: '넣기',
    exampleAddLabel: (text) => `매일 할 일로 넣기: ${text}`,
    add: '추가',
    save: '고치기',
    editing: (text) => `'${text}' 고치는 중`,
    cancel: '그만두기',
    everyDay: '매일',
    weekdays: '평일',
    weekend: '주말',
    days: (names) => names.join('·'),
    editLabel: (text) => `${text} 고치기`,
    deleteLabel: (text) => `${text} 지우기`,
    dayLabel: (name) => `${name}요일`,
    added: '매일 할 일로 적었어요. 오늘 할 일에도 넣었어요',
    addedLater: '매일 할 일로 적었어요. 고른 요일에 들어가요',  // 오늘은 고른 요일이 아니라 넣지 않았을 때
    saved: '고쳤어요',
    deleted: '매일 할 일을 지웠어요. 오늘 들어간 것은 그대로 있어요',
    full: (n) => `매일 할 일은 ${n}개까지 적을 수 있어요`,
    empty: '매일 할 일을 적어 주세요',
    noneYet: '적어 둔 매일 할 일이 없어요',
  },

  cal: {
    today: '오늘',
    labelToday: ', 오늘',
    labelCount: (n) => `, 할 일 ${n}개`,
    none: '적어 둔 할 일이 없어요',
    left: (n, first) => `남은 할 일 ${n}개: ${first}`,
    held: (n) => `보류한 할 일 ${n}개가 있어요`,
    allDone: (n) => `할 일 ${n}개를 모두 마쳤어요`,
    substitute: '대체공휴일',  // 공휴일이 주말이나 다른 공휴일과 겹쳐 대신 쉬는 날
    labelOff: ', 쉬는 날',     // 화면 읽기 프로그램이 달력 칸을 읽을 때 붙인다
  },

  memo: {
    count: (n) => `메모 ${n}장`,
    untitled: '새 메모',          // 아무것도 적지 않은 메모의 제목
    today: '오늘',
    yesterday: '어제',
    date: (m, d) => `${m}월 ${d}일`,
    fullDate: (y, m, d) => `${y}. ${m}. ${d}.`,
    deleted: '메모를 지웠어요',
    emptied: '첫 메모를 비웠어요',  // 첫 장은 지우지 않고 비운다
    full: (n) => `메모는 ${n + 1}장까지 쓸 수 있어요`,
    openLabel: (title, when) => `${title}, ${when} 고침`,
    saving: '저장 중…',
    saved: '자동 저장됨',
    failed: '이 기기에 저장하지 못했어요',
  },

  remind: {
    title: (n) => `지난 할 일 ${n}개`,
    today: '오늘로',
    hold: '보류',
    doneLabel: (text) => `${text} 완료로 표시`,
    todayLabel: (text) => `${text} 오늘로 가져오기`,
    holdLabel: (text) => `${text} 보류`,
    markedDone: '완료로 표시했어요',
    movedToday: '오늘로 가져왔어요',
    held: '보류해 두었어요',
    none: '지난 할 일이 없어요',   // 설정 창의 '지난 할 일 보기'를 눌렀는데 남은 것이 없을 때
  },

  settings: {
    title: '설정',
    theme: '테마',
    remind: '지난 할 일',
    remindHint: '못 한 일을 다음 날 처음 열 때 한 장에 모아 보여 줘요.',
    remindAuto: '열 때 스스로 보여 주기',
    remindOn: '켜 두기',
    remindOff: '꺼 두기',
    remindOpen: '지난 할 일 보기',
    cats: '할 일 카테고리',
    catsHint: '카테고리를 만들면 할 일 탭 위에 칩이 생기고, 칩을 누르면 그 카테고리만 보여요.',
    catsView: '보는 방법',
    catsFlat: '한 목록으로',
    catsGroup: '카테고리별로 묶기',
    catsOpen: '카테고리 수정',
    story: '예수님 인형 이야기',
    storyHint: '일상의 모든 순간, 예수님과 함께. 인형을 톡톡톡 세 번 눌러도 열려요.',
    storyOpen: '이야기 보기',
    save: '저장',
    backupSave: '백업 저장',
    backupLoad: '백업 불러오기',
    backupFile: '백업 파일 고르기',
    backupNote: '불러오면 지금 내용과 합쳐져요.',
    safariPhone: '사파리는 일주일 넘게 열지 않은 사이트의 내용을 지울 수 있어요. 홈 화면에 추가해 두면 지워지지 않아요.',
    safariDesktop: '사파리는 일주일 넘게 열지 않은 사이트의 내용을 지울 수 있어요. 가끔 백업을 저장해 두세요.',
    install: '앱으로 설치',
    installPhone: '홈 화면에서 앱처럼 열 수 있어요.',
    installDesktop: '주소창 없는 작은 창으로 열 수 있어요.',
    installPhoneButton: '홈 화면에 추가',
    installDesktopButton: '이 컴퓨터에 설치',
    iosTitle: '홈 화면에 추가',
    iosHow: "공유 버튼을 누르고 '홈 화면에 추가'를 고르면 앱처럼 열 수 있어요.",
    iosNote: '홈 화면 앱은 사파리와 따로 저장해요. 쓰던 내용은 백업 저장과 불러오기로 옮겨요.',
    shortcuts: '단축키',
    shortcutList: [  // [누르는 키들, 하는 일]. 동작은 js/keys.js에 있다
      [['Enter'], '할 일 추가'],
      [['←', '→'], '하루 앞뒤로'],
      [['1', '2', '3'], '탭 바꾸기'],
      [['T'], '오늘로'],
      [['N'], '할 일 입력 칸으로'],
      [['Alt', '↑', '↓'], '고른 할 일의 순서 바꾸기'],
    ],
  },

  sync: {  // 설정 창의 '저장' 안내. 키는 js/config.js의 SYNC_MODE 값이다
    synced: 'Claude 계정에 저장돼요. 다른 기기에서 열어도 같은 내용이 보여요.',
    stalled: '계정 저장소에 닿지 못하고 있어요. 지금은 이 기기에 저장하고, 연결되면 맞춰 둘게요.',
    connecting: '계정 저장소에 연결하는 중이에요.',
    waiting: '계정 저장소에 아직 닿지 못했어요. 지금은 이 기기에 저장하고, 연결되면 맞춰 둘게요.',
    readonly: '계정 저장소를 쓸 수 없어서 지금은 이 브라우저에만 저장돼요.',
    full: '계정 저장소가 가득 찼어요. 지금은 이 브라우저에만 저장돼요.',
    local: '이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 함께 지워져요.',
  },

  move: {  // 주소를 옮긴 뒤 옛 주소에서 띄우는 이사 안내(js/config.js의 MOVE)
    title: '메모지가 이사했어요',
    how: "여기 적어 둔 내용은 새 주소로 저절로 옮겨지지 않아요. 먼저 '백업 저장'을 누르고, 새 주소의 설정에서 '백업 불러오기'로 그 파일을 골라 주세요.",
    open: '새 주소 열기',
    where: '새 주소',
    after: '옮긴 뒤에는 새 주소에서 써 주세요. 설치해 둔 앱도 새 주소에서 다시 설치해요.',
  },

  backup: {
    shareTitle: (app) => `${app} 백업`,
    fileName: (app, day) => `${app.replace(/\s+/g, '-')}-백업-${day}.json`,
    shared: '백업 파일을 내보냈어요',
    saved: '백업 파일을 저장했어요',
    unreadable: '파일을 읽지 못했어요',
    notBackup: '메모지 백업 파일이 아니에요',
    merged: '백업을 불러와 합쳤어요',
    same: '백업과 지금 내용이 같아요',
  },

  pin: {
    on: '고정 켜짐',
    off: '고정 꺼짐',
    helpLabel: '고정 안내',
    helpTitle: '창을 항상 맨 위에 두기',
    helpBrowser: '이 브라우저에서는 고정을 쓸 수 없어요. 크롬이나 엣지에서 열면 메모지가 작은 창으로 떠서 다른 창 위에 있어요.',
    helpInstall: '고정은 설치한 앱에서 쓸 수 있어요. 앱으로 설치하면 윈도우와 맥에서 작은 창으로 띄워 둘 수 있어요.',
    helpInstalled: '이 컴퓨터에 앱이 설치돼 있어요. 설치한 앱에서 고정 버튼을 눌러 주세요.',
    helpClaude: '고정은 설치한 앱에서 쓸 수 있어요. Claude 데스크톱 앱에서 이 페이지를 열고 메뉴의 앱으로 설치(Install as app)를 누르면 돼요.',
    install: '앱으로 설치',
    open: '앱 열기',
    nextOpen: '앱을 다시 열면 적용돼요',
    dragHint: '위쪽 그림을 끌면 창이 움직여요',   // 윤곽만 보이는 창으로 바뀐 직후
    denied: '고정 권한이 꺼져 있어요',
    unavailable: '이 창에서는 고정을 쓸 수 없어요',
    permission: '권한 열기',
    installStarted: '앱 설치를 시작했어요',
    installFailed: '지금은 설치할 수 없어요',
  },

  update: {
    ready: '새 판이 준비됐어요',
    reload: '새로 고침',
  },

  voc: {
    title: '의견 보내기',
    kinds: ['불편해요', '바라는 점', '좋아요'],  // 종류. 고른 글자 그대로 시트에 적힌다
    kindLabel: '의견 종류',
    text: '불편한 점이나 바라는 점을 적어 주세요',
    contact: '연락처(적지 않아도 돼요)',
    withInfo: '기기·판 정보 함께 보내기',
    send: '보내기',
    note: '보낸 내용은 메모지를 만든 사람의 구글 시트에 저장돼요. 적어 둔 할 일과 메모는 보내지 않아요.',
    open: '의견 남기기(새 창)',
    openNote: '이 화면에서는 바로 보낼 수 없어 구글 폼을 새 창으로 열어요.',
    empty: '보낼 내용을 적어 주세요',
    sent: '의견을 보냈어요. 고마워요',
    queued: '인터넷이 연결되면 보낼게요',
    flushed: (n) => `미뤄 둔 의견 ${n}건을 보냈어요`,
    full: '보내지 못한 의견이 많아 더 모아 둘 수 없어요',
  },

  // 위쪽 그림을 누르면 뜨는 한마디. 날마다 다른 줄에서 시작하고 누를 때마다 다음 줄로 넘어간다.
  // 여기의 한마디는 모두 성경 말씀을 쉬운 말로 풀어 쓴 것이다(own: true). 끝에는 '(요 3:16)'처럼 줄여 쓴 장절만 붙는다(2026-12-23부터. 전에는 '(요한복음 3:16)').
  // 풀어 썼다는 것은 index.html의 이야기 카드에 있는 출처 글(.story-note)이 알린다.
  // 번역본의 본문을 그대로 넣으려면 text를 고치고 own을 지운다. 번역본은 저작물이니 넣기 전에 그 번역본의 이용 조건을 확인하고, 출처 글도 함께 고친다
  cross: {  // 언덕 위의 십자가: 대속과 사랑
    verses: [
      { text: '우리의 허물 때문에 그분께서 대신 찔리셨어요. 그 상처로 우리가 나았어요.', ref: '사 53:5', own: true },
      { text: '우리의 죄를 친히 짊어지고 십자가에 달리셨어요. 우리가 새 삶을 살도록요.', ref: '벧전 2:24', own: true },
      { text: '아직 죄인이던 우리를 위해 예수님께서 죽으셨어요. 하나님의 사랑이 그렇게 드러났어요.', ref: '롬 5:8', own: true },
      { text: '하나님께서 당신을 이토록 사랑하셔서 외아들을 내어 주셨어요.', ref: '요 3:16', own: true },  // 본문의 '세상'을 듣는 사람에게 건네는 말로 풀었다
      { text: '사랑은 여기에 있어요. 하나님께서 먼저 우리를 사랑하셨어요.', ref: '요일 4:10', own: true },
      { text: '나를 사랑하셔서, 나를 위해 자기 몸을 내어 주신 분이에요.', ref: '갈 2:20', own: true },
    ],
    line: (text, ref) => `${text} (${ref})`,  // 풀어 쓴 한마디와 본문 그대로인 한마디가 같은 모양이다
  },
  doll: {  // 인형: 함께하심, 담대함, 평안
    motto: '언제나 함께, 임마누엘',  // 인형이 건네는 첫마디이자 이 메모지의 부제
    lines: [
      { text: '혼자가 아니에요. 세상 끝 날까지 늘 함께 있겠다고 하셨어요.', ref: '마 28:20', own: true },
      { text: '버거운 날에도 용기를 내요. 예수님께서 이미 세상을 이기셨어요.', ref: '요 16:33', own: true },
      { text: '어디로 가든 하나님께서 함께 계세요. 그러니 굳세고 담대하게요.', ref: '수 1:9', own: true },
      { text: '두려워하지 말아요. 하나님께서 붙들어 주고 도와주겠다고 하셨어요.', ref: '사 41:10', own: true },
      { text: '지치고 짐이 무거운 날엔 그냥 오라고 하셨어요. 쉬게 해 주겠다고요.', ref: '마 11:28', own: true },
      { text: '세상이 주는 것과는 다른 평안을 주셨어요. 걱정은 잠시 내려놓아요.', ref: '요 14:27', own: true },
    ],
    feast: {  // 그날에는 이 한마디가 먼저 나온다. 이름은 js/config.js의 CHURCH_DAYS와 같아야 한다
      부활절: { text: '예수님께서 다시 살아나셨어요! 무덤은 비어 있어요.', ref: '눅 24:6', own: true },
      성탄절: { text: '임마누엘! 하나님께서 우리와 함께 계시려고 오셨어요.', ref: '마 1:23', own: true },
    },
  },
  lamb: {  // 어린 양: 선한 목자의 돌보심
    lines: [
      { text: '예수님은 선한 목자세요. 양을 위해 목숨까지 내어 주시는 분이에요.', ref: '요 10:11', own: true },
      { text: '주님께서 나의 목자시니, 내게 부족한 것이 없어요.', ref: '시 23:1', own: true },
      { text: '목자처럼 어린 양을 품에 안아 주시는 분이에요.', ref: '사 40:11', own: true },
      { text: '걱정은 모두 맡겨요. 하나님께서 돌보고 계세요.', ref: '벧전 5:7', own: true },
    ],
  },

  diag: {
    version: (v) => `판 ${v}`,
    versionLabel: (v) => `판 ${v}. 빠르게 다섯 번 누르면 진단 정보가 열려요`,
    title: '진단 정보',
    copy: '복사',
    copied: '진단 정보를 복사했어요',
    copyFailed: '복사하지 못했어요',
    update: '새 판 확인',
    updateAsked: '새 판이 있는지 확인했어요',
    updateNone: '이 화면에서는 새 판을 확인할 수 없어요',
    back: '설정으로',
    rows: {  // 진단 정보의 항목 이름
      version: '판', device: '기기', browser: '브라우저', place: '여는 곳', screen: '화면', theme: '테마', lang: '언어',
      save: '저장', items: '할 일', memo: '메모', usage: '저장 용량', keep: '오래 보관', sw: '서비스 워커', caches: '받아 둔 파일',
      voc: '못 보낸 의견', online: '인터넷',
    },
    place: { claude: 'Claude 아티팩트', app: '설치한 앱', home: '홈 화면 앱', file: '파일로 연 판', site: '브라우저' },
    yes: '예', no: '아니요', unknown: '알 수 없음', none: '없음',
    items: (days, items, done) => `${days}일, ${items}개(완료 ${done})`,
    chars: (n) => `${n}자`,
    usage: (used, quota) => `${used} / ${quota}`,
    swOn: '맡고 있음', swOff: '없음',
    caches: (names, files) => `${names} (${files}개)`,
    count: (n) => `${n}건`,
  },
});
