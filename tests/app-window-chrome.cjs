// 설치한 앱의 창 점검(크롬 엔진, 진짜 창). 크롬·엣지로 설치한 앱(주소창 없는 창)을 처음 열 때의 크기와 모습을 본다.
//   처음 열면 메모지가 들어가는 자리가 css/tokens.css의 --app-w × --app-h로 맞춰지는지, 보통 배치(찌그러지지 않은 제 모양)로 열리는지,
//   메모지가 창을 가득 채워 둘레에 바탕이 남지 않는지
//   그 뒤에는 쓰는 사람이 바꾼 크기를 건드리지 않는지(다시 열어도 그대로)
//   창을 넓히면 메모지가 제 크기로 가운데에 놓이고, 560px 이하로 낮추면 촘촘한 배치로 가득 채우는지
//   예전 크기로 맞췄다는 표시가 남은 창(이미 설치한 사람)은 한 번 새 크기로 맞춰지는지
//   화면이 낮으면 화면에 들어가는 만큼만 열고, 아래로 넘어간 창은 보이는 자리로 옮기는지
//   설치하는 순간(페이지가 새로 열리지 않고 창만 앱 창으로 바뀔 때)에도 크기를 맞추는지
//   브라우저의 탭으로 열었을 때는 창 크기에 손대지 않고, 낮은 창에서도 메모지가 가운데에 놓이는지
//   가득 채우는 규칙이 마우스로 쓰는 기기의 낮은 앱 창에만 걸려 있는지(휴대폰에 설치한 앱은 해당하지 않는다)
//
// 진짜 창을 띄우므로 화면이 있어야 한다. 화면이 없는 곳에서는 xvfb-run으로 돌린다.
// 쓰는 법: xvfb-run -a node tests/app-window-chrome.cjs [결과 폴더]
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { serve } = require('./serve.cjs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'jdm-app-window'));
fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const tokens = fs.readFileSync(path.join(ROOT, 'css/tokens.css'), 'utf8');
const px = (name) => Number((tokens.match(new RegExp(name + ':\\s*([\\d.]+)px')) || [])[1]);
const W = px('--app-w'), H = px('--app-h');
const FIT = (fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8').match(/APP_WINDOW = Object\.freeze\(\{ fit: '(\d+)'/) || [])[1];  // 맞춘 크기의 차례

const problems = [];
const check = (name, ok, detail = '') => { if (!ok) problems.push(name + ' ' + detail); console.log(`${ok ? '통과' : '어긋남'}  ${name}${detail ? '  ' + detail : ''}`); };
const near = (a, b, slack = 2) => Math.abs(a - b) <= slack;
const boot = async (page) => { await page.waitForFunction(() => !document.getElementById('desk').hasAttribute('data-boot')); await page.waitForTimeout(500); };
// 지금 창과 화면의 모습. 페이지 안에서 도는 함수라 바깥의 것을 쓰지 않는다
const look = () => {
  const pad = document.querySelector('.pad').getBoundingClientRect(), cs = getComputedStyle(document.querySelector('.pad'));
  return { standalone: matchMedia('(display-mode: standalone)').matches, inner: [innerWidth, innerHeight], frame: [outerWidth - innerWidth, outerHeight - innerHeight],
    sized: localStorage.getItem('jdm:sized'), scene: Math.round(document.querySelector('.scene').getBoundingClientRect().height),
    pad: [Math.round(pad.width), Math.round(pad.height)], padLeft: Math.round(pad.left), radius: cs.borderTopLeftRadius };
};
const resize = async (page, w, h) => { await page.evaluate(([w, h]) => window.resizeTo(w + (outerWidth - innerWidth), h + (outerHeight - innerHeight)), [w, h]); await page.waitForTimeout(700); };

(async () => {
  check('--app-w가 480px 이하이고 --app-h가 560px보다 높다(보통 배치로, 메모지가 창을 가득 채워 열린다)', W > 0 && W <= 480 && H > 560, `--app-w ${W}, --app-h ${H}`);
  const server = await serve(8152);
  const openApp = async (dir) => {
    const ctx = await chromium.launchPersistentContext(dir, { executablePath: CHROME, headless: false, viewport: null, locale: 'ko-KR', args: ['--app=' + server.url, '--window-size=900,900', '--no-first-run', '--no-default-browser-check'] });
    const page = ctx.pages()[0] || await ctx.waitForEvent('page');
    page.on('pageerror', (e) => problems.push('스크립트 오류: ' + e.message));
    await page.waitForLoadState('load'); await boot(page);
    return { ctx, page };
  };

  /* ── 1. 처음 연 앱 창 ── */
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jdm-appwin-'));
    const { ctx, page } = await openApp(dir);
    const first = await page.evaluate(look);
    check('주소창 없는 앱 창으로 열렸다', first.standalone, JSON.stringify(first));
    check(`처음 열면 메모지가 들어가는 자리가 ${W}×${H}로 맞춰진다`, near(first.inner[0], W) && near(first.inner[1], H) && first.sized === FIT, JSON.stringify({ inner: first.inner, sized: first.sized }));
    check('보통 배치로 열리고 메모지가 창을 가득 채운다(둘레에 바탕이 없다)', first.scene === 128 && near(first.pad[0], first.inner[0], 1) && near(first.pad[1], first.inner[1], 1) && first.padLeft === 0 && first.radius === '0px', JSON.stringify({ scene: first.scene, pad: first.pad, radius: first.radius }));
    await page.screenshot({ path: path.join(OUT, 'app-window-first.png') });

    await resize(page, 700, 800);
    const big = await page.evaluate(look);
    check('창을 넓히면 메모지가 제 크기로 가운데에 놓인다', big.scene === 128 && big.pad[0] === 400 && big.padLeft > 100 && big.radius !== '0px', JSON.stringify({ inner: big.inner, scene: big.scene, pad: big.pad, left: big.padLeft, radius: big.radius }));
    await page.reload(); await boot(page);
    const kept = await page.evaluate(look);
    check('그 뒤에는 쓰는 사람이 바꾼 크기를 건드리지 않는다(다시 열어도 그대로)', near(kept.inner[0], 700) && near(kept.inner[1], 800) && kept.sized === FIT, JSON.stringify(kept.inner));

    await resize(page, 700, 500);
    const wide = await page.evaluate(look);
    check('낮게 줄이면 넓은 창에서도 촘촘한 배치로 메모지가 가득 채운다', wide.scene === 86 && near(wide.pad[0], wide.inner[0], 1) && wide.padLeft === 0, JSON.stringify({ inner: wide.inner, pad: wide.pad }));
    await resize(page, 384, 540);
    const small = await page.evaluate(look);
    check('작게 줄여도(384×540) 촘촘한 배치로 가득 채운다', small.scene === 86 && near(small.pad[0], small.inner[0], 1) && near(small.pad[1], small.inner[1], 1) && small.radius === '0px', JSON.stringify({ inner: small.inner, scene: small.scene, pad: small.pad }));
    await ctx.close();
  }

  /* ── 2. 예전 크기로 맞췄다는 표시가 남은 창(이미 설치한 사람) ── */
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jdm-appwin-'));
    const { ctx, page } = await openApp(dir);
    for (const [old, w, h] of [['1', 400, 728], ['2', 384, 540]]) {  // 1: 400×728로 맞춘 창, 2: 384×540(촘촘한 배치)으로 맞춘 창
      await page.evaluate((v) => localStorage.setItem('jdm:sized', v), old); await resize(page, w, h);
      await page.reload(); await boot(page);
      const again = await page.evaluate(look);
      check(`예전 크기(${w}×${h}, 표시 ${old})로 맞춘 창은 한 번 새 크기로 맞춰진다`, near(again.inner[0], W) && near(again.inner[1], H) && again.sized === FIT && again.scene === 128, JSON.stringify({ inner: again.inner, sized: again.sized, scene: again.scene }));
    }

    // 낮은 화면(작업 표시줄을 뺀 높이가 LOW인 화면을 흉내 낸다): 화면에 들어가는 만큼만 열고, 아래로 넘어간 창은 위로 옮긴다
    const LOW = 620;
    await ctx.addInitScript((low) => { for (const [k, v] of [['availHeight', low], ['availTop', 0]]) Object.defineProperty(Screen.prototype, k, { configurable: true, get: () => v }); }, LOW);
    await page.evaluate(() => { localStorage.setItem('jdm:sized', '2'); window.moveTo(120, 260); }); await page.waitForTimeout(500);
    const wasY = await page.evaluate(() => screenY);  // 옮기기 전의 자리. 이 높이에서 LOW만큼 열면 화면 아래로 넘어간다
    await page.reload(); await boot(page);
    const low = await page.evaluate(() => ({ inner: [innerWidth, innerHeight], outer: [outerWidth, outerHeight], y: screenY, avail: screen.availHeight, sized: localStorage.getItem('jdm:sized'), scene: Math.round(document.querySelector('.scene').getBoundingClientRect().height) }));
    check('화면이 낮으면 화면에 들어가는 높이로만 연다', low.avail === LOW && near(low.outer[1], LOW) && near(low.inner[0], W) && low.sized === FIT, JSON.stringify(low));
    check('그때 아래로 넘어간 창은 보이는 자리로 옮긴다', wasY > 100 && low.y + low.outer[1] <= LOW + 2 && low.y >= 0, JSON.stringify({ wasY, y: low.y, outer: low.outer }));
    check('그 높이에서도 보통 배치다(560px보다 높다)', low.inner[1] > 560 && low.scene === 128, JSON.stringify({ inner: low.inner, scene: low.scene }));
    await page.screenshot({ path: path.join(OUT, 'app-window-low-screen.png') });
    await ctx.close();
  }
  await server.close();

  /* ── 3. 브라우저의 탭, 설치하는 순간, 휴대폰 ── */
  const tabServer = await serve(8153);
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  {
    const ctx = await browser.newContext({ viewport: { width: 700, height: 500 }, locale: 'ko-KR' }); const page = await ctx.newPage();
    // 창 크기 바꾸기를 받아 적고, '앱 창인가'를 묻는 답을 점검이 바꿀 수 있게 한다(설치하는 순간을 흉내 낸다)
    await page.addInitScript(() => {
      window.__resized = []; window.resizeTo = (w, h) => window.__resized.push([w, h]); window.moveTo = () => {};
      const real = window.matchMedia.bind(window), APP = '(display-mode: standalone)', state = { on: false, heard: [] };
      window.matchMedia = (q) => (q !== APP ? real(q) : { get matches() { return state.on; }, media: q, addEventListener: (type, fn) => state.heard.push(fn), removeEventListener() {} });
      window.__becomeApp = () => { state.on = true; state.heard.forEach((fn) => fn({ matches: true, media: APP })); };
    });
    await page.goto(tabServer.url); await boot(page);
    const tab = await page.evaluate(look), calls = await page.evaluate(() => window.__resized);
    check('브라우저의 탭에서는 창 크기에 손대지 않는다', !tab.standalone && !calls.length && tab.sized === null, JSON.stringify({ calls, sized: tab.sized }));
    check('탭에서는 낮은 창에서도 메모지가 제 너비로 가운데에 놓인다', tab.scene === 86 && tab.pad[0] === 400 && tab.padLeft > 100, JSON.stringify({ scene: tab.scene, pad: tab.pad, left: tab.padLeft }));

    // 설치하는 순간: 페이지는 그대로이고 창만 앱 창으로 바뀐다
    await page.evaluate(() => window.__becomeApp()); await page.waitForTimeout(900);
    const now = await page.evaluate(look), fit = await page.evaluate(() => window.__resized), room = await page.evaluate(() => [screen.availWidth, screen.availHeight]);
    const want = [Math.min(W + Math.max(0, now.frame[0]), room[0]), Math.min(H + Math.max(0, now.frame[1]), room[1])];  // 화면(화면 없는 크롬은 800×600)에 들어가는 만큼
    check('설치하는 순간(창만 앱 창으로 바뀔 때)에도 크기를 맞춘다', fit.length === 1 && fit[0][0] === want[0] && fit[0][1] === want[1] && now.sized === FIT, JSON.stringify({ fit, want, frame: now.frame, room, sized: now.sized }));
    await page.evaluate(() => window.__becomeApp()); await page.waitForTimeout(700);
    check('한 번 맞춘 뒤에는 다시 맞추지 않는다', (await page.evaluate(() => window.__resized.length)) === 1);

    // 가득 채우는 규칙은 마우스로 쓰는 기기의 앱 창에만 걸려 있다(휴대폰에 설치한 앱은 해당하지 않는다)
    const rule = await page.evaluate(() => { for (const sheet of document.styleSheets) { let rules = []; try { rules = sheet.cssRules; } catch { rules = []; /* 다른 곳의 글꼴 스타일은 읽을 수 없다 */ } for (const r of rules) if (r.media && /display-mode:\s*standalone/.test(r.conditionText || r.media.mediaText)) return r.conditionText || r.media.mediaText; } return ''; });
    check('가득 채우는 규칙은 마우스로 쓰는 기기의 낮은 앱 창에만 걸린다', /pointer:\s*fine/.test(rule) && /max-height:\s*560px/.test(rule), rule);
    await ctx.close();
  }
  await browser.close(); await tabServer.close();

  console.log(problems.length ? `\n어긋난 항목 ${problems.length}개\n- ` + problems.join('\n- ') : '\n모두 통과');
  console.log('찍은 화면: ' + OUT);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
