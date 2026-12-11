# 인스타그램에 올리는 소개 카드(1080x1350, 4:5) 8장을 HTML 한 장에 만든다. 한 장씩 PNG로 찍는 것은 make.cjs가 한다.
# 쓰는 법: python3 ig.py 작업폴더   (make.cjs가 부른다)
# 작업폴더에는 make.cjs가 만든 info.json, shots-ig/(스크린샷), cover-icon.png가 있어야 한다.
#
# 카드의 글은 2026-12-10에 받은 소개 문구다. 제목과 네 문단을 받은 그대로 쓴다(아래 TITLE, HEART, THREE, MOMENTS, REMEMBER, HOPE).
#   1 표지(제목) · 2 만든 마음 · 3 세 가지 기능 · 4~6 세 순간(달력, 할 일, 메모지) · 7 기억 · 8 소망과 시작하는 법
# 문구 말고 더한 글은 앱 이름, 기능 이름표, 넘겨 보라는 말, 시작하는 법(QR, 주소, 기기별 설치)뿐이다.
# 카드를 더하거나 빼면 N도 고친다. QR 코드가 든 카드의 번호가 바뀌면 check_qr.py의 QR_CARD도 고친다.
import io, json, pathlib, sys

import segno

WORK = pathlib.Path(sys.argv[1]).resolve()
INFO = json.loads((WORK / 'info.json').read_text(encoding='utf-8'))
FONTS = pathlib.Path(INFO['fonts'])            # node_modules/@fontsource
URL = INFO['url'].replace('https://', '').rstrip('/')   # 카드 아래에 적는 주소

# ── 받은 문구(그대로) ──  \n은 줄을 바꾸는 자리다(카드에서 한 줄씩 놓는 조각이 된다, br()). 카드의 큰 글씨에 맞춰 문장이 갈리는 곳에만 넣었다
APP_NAME = '언제나 함께'  # 앱 이름(index.html의 title, 매니페스트의 name과 같다). 카드 왼쪽 위와 표지에 쓴다
TITLE = ('일상의 모든 순간,', '예수님과 함께')
HEART = '바쁜 업무 속에서도 예수님과 동행하는 하루를 보내기를 바라는 마음으로 만든 메모지입니다.'
THREE = '일정을 확인하는 달력부터\n오늘의 할 일을 정리하는 투두리스트,\n크고 작은 생각을 기록하는 메모지까지!\n직장인에게 꼭 필요한 세 가지 기능을 한 장에 담았어요.'
# 세 순간: (문구의 한 줄, 기능 이름표, 문구에서 그 기능을 이르는 말, 세 가지 기능 카드의 스크린샷, 그 순간의 카드에 쓰는 스크린샷)
# 순간의 카드는 테마를 하나씩 달리해(풀밭, 눈 오는 날, 성탄) 테마마다 다른 인형을 보여 준다
MOMENTS = [
    ('하루를 계획하는 순간에도,', '달력', '일정을 확인하는 달력', 'cal', 'cal'),
    ('해야 할 일들로 분주한 순간에도,', '할 일', '오늘의 할 일을 정리하는 투두리스트', 'todo', 'todo-snow'),
    ('잠시 생각을 정리하는 순간에도', '메모지', '크고 작은 생각을 기록하는 메모지', 'memo', 'memo-xmas'),
]
SAY = ('언제나 함께,', '임마누엘')  # 인형이 건네는 첫마디(js/text.js의 TEXT.doll.motto). 7번 카드의 말풍선
REMEMBER = '늘 함께하시는 예수님을 기억할 수 있기를 바라요.'
HOPE = '평범한 일상 속에서도 예수님과 함께하는 기쁨을 누리며,\n우리의 모든 하루가 주님과 동행하는 하루가 되기를 소망합니다.'


def qr_svg(url):
    """주소의 QR 코드(SVG). 오류 정정 Q, 모듈 4px, 여백 없음, 앱의 초록색. 크기는 viewBox로만 적어 CSS의 너비를 따르게 한다. build.py와 같다."""
    b = io.BytesIO()
    segno.make(url, error='q', micro=False).save(b, kind='svg', scale=4, border=0, dark='#2e5e4e', xmldecl=False, omitsize=True)
    return b.getvalue().decode()


QR = qr_svg(INFO['url'])
N = 8


def top(i):
    return (f'<div class="top"><span class="brand"><img src="cover-icon.png" alt="">{APP_NAME}</span>'
            f'<span class="pg">{i} / {N}</span></div>')


def foot():
    return f'<div class="foot"><span>{URL}</span></div>'


def br(text):
    """\n으로 나눈 조각을 한 줄씩 놓는다. 조각마다 따로 줄 길이를 고르게 맞춘다(text-wrap: balance). <br>만 넣으면 뒤 조각의 마지막 낱말이 홀로 남는다"""
    return ''.join(f'<span class="ln">{part}</span>' for part in text.split('\n'))


def phone(img, cls=''):
    return f'<figure class="phone {cls}"><img src="shots-ig/{img}.png" alt=""></figure>'


S = []
# 1. 표지
S.append(f'''<section class="slide cover">{top(1)}
  <div class="cover-main">
    <img class="cover-icon" src="cover-icon.png" alt="">
    <p class="app">{APP_NAME}</p>
    <h1>{TITLE[0]}<br>{TITLE[1]}</h1>
  </div>
  <div class="swipe">옆으로 넘겨 보세요 <span>→</span></div>
</section>''')

# 2. 만든 마음
S.append(f'''<section class="slide heart">{top(2)}
  <p class="say">{br(HEART)}</p>
  {phone('todo', 'hero')}
  {foot()}
</section>''')

# 3. 세 가지 기능
S.append(f'''<section class="slide">{top(3)}
  <p class="say small">{br(THREE)}</p>
  <div class="trio">''' + ''.join(
    f'<figure><div class="mini"><img src="shots-ig/{img}.png" alt=""></div><figcaption>{label}</figcaption></figure>' for _, label, _, img, _ in MOMENTS) + f'''</div>
  {foot()}
</section>''')

# 4~6. 세 순간
for k, (line, label, what, _, img) in enumerate(MOMENTS):
    S.append(f'''<section class="slide moment">{top(4 + k)}
  <div class="line"><span class="chip">{label}</span><h2>{line}</h2></div>
  {phone(img)}
  <p class="what">{what}</p>
  {foot()}
</section>''')

# 7. 기억
S.append(f'''<section class="slide moment remember">{top(7)}
  <div class="line"><h2>{REMEMBER}</h2></div>
  <div class="stage">{phone('doll')}<p class="bubble">{SAY[0]} {SAY[1]}</p></div>
  <p class="what">인형을 톡 누르면 한마디를 건네요</p>
  {foot()}
</section>''')

# 8. 소망, 그리고 시작하는 법
S.append(f'''<section class="slide end">{top(8)}
  <p class="say hope">{br(HOPE)}</p>
  <div class="start">
    <div class="addr"><p class="addr-cap">주소창에 이렇게 적어 주세요</p><p class="addr-url">{URL}</p><p class="free">가입 없이 · 인터넷 없이도 · 휴대폰과 컴퓨터</p></div>
    <div class="qr-card"><div class="qr">{QR}</div><div><p class="qr-cap">휴대폰은 카메라로<br>비추면 바로 열려요</p></div></div>
    <div class="plat">
      <div><b>아이폰</b><span>사파리 → 공유 버튼 → <em>홈 화면에 추가</em></span></div>
      <div><b>안드로이드</b><span>크롬 → 메모지 설정 → <em>홈 화면에 추가</em></span></div>
      <div><b>컴퓨터</b><span>크롬·엣지 → 메모지 설정 → <em>이 컴퓨터에 설치</em></span></div>
    </div>
  </div>
  {foot()}
</section>''')

FONT_LINKS = ''.join(f'<link rel="stylesheet" href="{(FONTS / f / "index.css").as_uri()}">' for f in ('jua', 'gowun-dodum'))
CSS = '''
:root { --ink:#3B2F27; --soft:#7A6A5C; --line:#E6DCCB; --paper:#FFFDF7; --accent:#2E6B53; --accent-soft:#E3EFE6; --red:#C8443A; }
* { box-sizing: border-box; }
body { margin: 0; background: #888; font-family: "Gowun Dodum", "Noto Sans CJK KR", sans-serif; color: var(--ink); word-break: keep-all; }
.slide { width: 1080px; height: 1350px; margin: 0 0 20px; padding: 56px 64px 48px; display: flex; flex-direction: column; justify-content: space-between; align-items: stretch; overflow: hidden;
  background: linear-gradient(#DCEEF7 0, #F2F8F0 300px, var(--paper) 520px); position: relative; }
h1, h2, .pg, .brand, .app, .chip, .swipe, figcaption, .url, .what, .plat b, em { font-family: "Jua", "Noto Sans CJK KR", sans-serif; font-weight: 400; font-style: normal; }
p { margin: 0; }
.top { display: flex; justify-content: space-between; align-items: center; }
.brand { display: flex; align-items: center; gap: 14px; font-size: 30px; color: var(--accent); }
.brand img { width: 52px; height: 52px; border-radius: 14px; box-shadow: 0 2px 8px rgba(60,40,20,.15); }
.pg { font-size: 28px; color: var(--soft); background: rgba(255,255,255,.8); padding: 6px 20px; border-radius: 999px; }
.foot { display: flex; justify-content: center; padding-top: 18px; border-top: 3px dashed #DCCBAE; font-size: 26px; color: var(--soft); }
em { color: var(--accent); }
/* 앱 화면. 아래쪽은 카드에 맞게 잘라 낸다 */
.phone { margin: 0 auto; flex: none; width: 500px; height: 760px; border-radius: 40px; overflow: hidden; box-shadow: 0 18px 46px -12px rgba(50,40,20,.38); background: #fff; }
.phone img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; }
/* 받은 문구를 크게 적는 글 */
.say { font-size: 58px; line-height: 1.5; color: var(--ink); text-wrap: balance; text-align: center; }
.say.small { font-size: 44px; line-height: 1.55; }
.say .ln { display: block; text-wrap: balance; }
/* 1. 표지 */
.cover { background: linear-gradient(#CFE8F5 0, #EAF5EE 55%, var(--paper) 100%); }
.cover-main { display: flex; flex-direction: column; align-items: center; text-align: center; }
.cover-icon { width: 430px; height: 430px; border-radius: 100px; box-shadow: 0 24px 60px -18px rgba(50,40,20,.45); }
.app { margin-top: 54px; font-size: 44px; color: var(--accent); }
.cover h1 { margin: 22px 0 0; font-size: 96px; line-height: 1.25; color: var(--ink); letter-spacing: -1px; }
.swipe { align-self: center; font-size: 38px; color: #fff; background: var(--accent); padding: 22px 48px; border-radius: 999px; box-shadow: 0 10px 26px -10px rgba(30,70,50,.6); }
.swipe span { margin-left: 8px; }
/* 2. 만든 마음 */
.heart .say { padding: 10px 10px 0; }
.heart .hero { width: 590px; height: 770px; }
/* 3. 세 가지 기능 */
.trio { display: flex; gap: 26px; justify-content: center; }
.trio figure { margin: 0; flex: 1; display: flex; flex-direction: column; align-items: center; gap: 20px; }
.mini { width: 100%; height: 560px; border-radius: 28px; overflow: hidden; box-shadow: 0 14px 34px -12px rgba(50,40,20,.36); background: #fff; }
.mini img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; }
.trio figcaption { font-size: 40px; color: #fff; background: var(--accent); padding: 8px 30px; border-radius: 999px; }
/* 4~7. 세 순간과 기억 */
.line { display: flex; flex-direction: column; align-items: center; gap: 18px; text-align: center; }
.chip { font-size: 34px; color: var(--accent); background: #fff; border: 2.5px dashed var(--accent); padding: 8px 28px; border-radius: 999px; }
.line h2 { margin: 0; font-size: 68px; line-height: 1.25; color: var(--accent); text-wrap: balance; }
.moment .phone { width: 464px; height: 833px; }  /* 화면 전체가 보이는 비율(390:700) */
.remember .line h2 { font-size: 64px; }
/* 7. 인형이 건네는 한마디를 말풍선으로 크게 보여 준다. 화면 속 하늘(인형 옆, 설정 버튼 아래, 탭 위)에 한 줄로 놓고 화면 오른쪽 밖으로 나가게 둔다. 꼬리는 인형 쪽을 가리킨다 */
.stage { position: relative; align-self: center; }
.bubble { position: absolute; left: 200px; top: 60px; padding: 12px 26px; white-space: nowrap; font-family: "Jua", "Noto Sans CJK KR", sans-serif; font-size: 32px; line-height: 1.25; color: var(--accent); text-align: center;
  background: #fff; border: 3px solid var(--accent); border-radius: 30px; box-shadow: 0 10px 24px -10px rgba(30,70,50,.45); }
.bubble::after { content: ""; position: absolute; left: -15px; bottom: 26px; width: 24px; height: 24px; background: #fff; border-left: 3px solid var(--accent); border-bottom: 3px solid var(--accent); transform: rotate(45deg); border-radius: 0 0 0 6px; }
.what { text-align: center; font-size: 38px; color: var(--soft); }
/* 8. 소망과 시작하는 법 */
.end .say.hope { font-size: 46px; line-height: 1.55; }
.start { display: flex; flex-direction: column; gap: 22px; }
/* 주소가 먼저다. 컴퓨터로 보는 사람은 QR 코드를 찍을 수 없고, 인스타그램은 그림 속 글자를 눌러 열 수 없다 */
.addr { padding: 26px 36px 24px; background: var(--accent); border-radius: 30px; text-align: center; box-shadow: 0 10px 26px -12px rgba(30,70,50,.55); }
.addr-cap { font-size: 30px; color: #DCEFE4; }
.addr-url { margin-top: 6px; font-family: "Jua", "Noto Sans CJK KR", sans-serif; font-size: 50px; line-height: 1.2; color: #fff; letter-spacing: .5px; }
.addr .free { margin-top: 10px; color: #DCEFE4; }
.qr-card { display: flex; align-items: center; gap: 32px; padding: 20px 36px; background: #fff; border-radius: 30px; box-shadow: 0 8px 26px -12px rgba(60,40,20,.3); }
.qr { width: 190px; flex: none; } .qr svg { display: block; width: 100%; height: auto; }
.qr-cap { font-size: 34px; color: var(--soft); }
.url { margin-top: 10px; font-size: 38px; line-height: 1.3; color: var(--accent); }
.free { margin-top: 14px; font-size: 27px; color: var(--soft); }
.plat { display: flex; flex-direction: column; gap: 14px; }
.plat div { display: flex; align-items: center; gap: 22px; padding: 20px 30px; background: #fff; border: 2px solid var(--line); border-radius: 22px; }
.plat b { flex: none; width: 190px; font-size: 36px; color: var(--ink); }
.plat span { font-size: 31px; color: var(--soft); }
'''

html = f'<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">{FONT_LINKS}<style>{CSS}</style></head><body>{"".join(S)}</body></html>'
assert len(S) == N, f'카드 수 {len(S)}가 N={N}과 다르다'
(WORK / 'ig.html').write_text(html, encoding='utf-8')
print('인스타 카드 HTML: ig.html,', len(S), '장')
