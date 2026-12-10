// 그림 점검(크롬 엔진). js/config.js의 IMAGES에 적은 인형과 어린 양의 그림 파일을 본다.
//   테마마다 제 그림이 뜨는지(초원·눈·성탄), 그림이 깨지지 않고 읽히는지, 인형 그림 세 장의 크기가 같은지
//   그려 둔 기본 그림(svg)과 인형의 손은 숨는지
//   인형이 종이 뒤에서 가슴 위만 내다보는지(보이는 높이가 css/tokens.css의 --art-doll-peek이고 그 아래는 종이에 가린다),
//   어린 양이 종이의 위쪽 가장자리에 앉는지, 머리가 창 위로 잘리지 않는지, 고정·설정 버튼을 가리지 않는지
//     컴퓨터의 보통 창, 휴대폰, 눕힌 휴대폰(낮은 화면), 컴퓨터의 작은 창(촘촘한 배치), 태블릿에서 테마 세 가지로
//   그림을 눌러도 인형이 뛰고 어린 양이 한마디를 건네는지
//   그림 파일을 받지 못하면 그려 둔 기본 그림으로 돌아가는지(인형, 어린 양 따로)
//   그림 파일이 sw.js의 APP_FILES에 있어 인터넷 없이도 뜨는지, 파일이 가벼운지
//   한 파일로 묶은 판(Claude 아티팩트판)에 그림이 들어 있고 읽히는지
//
// 쓰는 법: node tests/art-chrome.cjs [결과 폴더]
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { serve } = require('./serve.cjs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'jdm-art'));
fs.mkdirSync(OUT, { recursive: true });
const THEMES = ['meadow', 'snow', 'xmas'];
const MAX_BYTES = 120 * 1024;  // 그림 한 장의 크기. 이보다 크면 처음 열 때와 새 판을 받을 때 무겁다

const problems = [];
const check = (name, ok, detail = '') => { if (!ok) problems.push(name + ' ' + detail); console.log(`${ok ? '통과' : '어긋남'}  ${name}${detail ? '  ' + detail : ''}`); };
const boot = async (page) => { await page.waitForFunction(() => !document.getElementById('desk').hasAttribute('data-boot')); await page.waitForTimeout(250); };
const setTheme = async (page, theme) => { await page.evaluate((t) => { window.__jdm.fn.setTheme(t); window.__jdm.fn.render(); }, theme); await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); await page.waitForTimeout(150); };
// 지금 화면의 그림 상태. 페이지 안에서 도는 함수라 바깥의 것을 쓰지 않는다
const look = () => {
  const d = document, shown = (n) => !!n && n.getBoundingClientRect().width > 0, r = (n) => { const b = n.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height }; };
  const doll = d.querySelector('img.doll-custom'), lamb = d.querySelector('img.lamb-custom'), wrap = d.getElementById('doll-wrap'), paper = r(d.querySelector('.paper')), scene = r(d.querySelector('.scene')), ctrls = r(d.querySelector('.ctrls'));
  return {
    theme: d.getElementById('desk').dataset.theme || 'meadow', custom: d.getElementById('desk').classList.contains('custom-doll'),
    doll: doll ? { src: doll.getAttribute('src'), w: doll.naturalWidth, h: doll.naturalHeight, shown: shown(doll) } : null,
    lamb: lamb ? { src: lamb.getAttribute('src'), w: lamb.naturalWidth, h: lamb.naturalHeight, shown: shown(lamb), act: lamb.dataset.act } : null,
    svgDoll: shown(d.querySelector('svg.doll')), svgLamb: shown(d.querySelector('svg.lamb')), hands: shown(d.querySelector('.hands')),
    box: { doll: r(wrap), lamb: lamb ? r(lamb) : null, paper, scene, ctrls }, view: [innerWidth, innerHeight],
    // 인형이 종이 위로 보이는 높이(값 × 태블릿 배율)와, 종이 가장자리 바로 아래에서 인형 자리를 눌렀을 때 닿는 것(종이여야 한다)
    peek: parseFloat(getComputedStyle(d.getElementById('desk')).getPropertyValue('--art-doll-peek')) * (parseFloat(getComputedStyle(d.getElementById('desk')).getPropertyValue('--pad-zoom')) || 1),
    under: (() => { const b = wrap.getBoundingClientRect(), e = d.elementFromPoint(b.left + b.width / 2, paper.top + 6); return e ? (e.closest('.paper') ? 'paper' : e.closest('#doll-wrap') ? 'doll' : e.className || e.tagName) : ''; })(),
  };
};

(async () => {
  const config = await import(pathToFileURL(path.join(ROOT, 'js/config.js')).href);
  const IMAGES = config.IMAGES, dollOf = (t) => (typeof IMAGES.doll === 'string' ? IMAGES.doll : IMAGES.doll[t] || IMAGES.doll.meadow);
  const files = [...new Set([...THEMES.map(dollOf), IMAGES.lamb])];
  const server = await serve(8150);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true });
  const open = async (opts = {}, before) => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 760 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', ...opts });
    await ctx.route('https://fonts.googleapis.com/**', (r) => r.abort());
    if (before) await before(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('스크립트 오류: ' + e.message));
    await page.clock.install({ time: new Date('2026-12-08T10:00:00+09:00') });
    await page.goto(server.url); await boot(page);
    return { ctx, page };
  };

  /* ── 1. 파일 ── */
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('그림 파일이 저장소에 있고 가볍다', files.every((f) => fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).size < MAX_BYTES), files.map((f) => `${f} ${fs.existsSync(path.join(ROOT, f)) ? Math.round(fs.statSync(path.join(ROOT, f)).size / 1024) + 'KB' : '없음'}`).join(', '));
  check('그림 파일이 sw.js의 APP_FILES에 있다(인터넷 없이도 뜬다)', files.every((f) => sw.includes(`'./${f}'`)), files.filter((f) => !sw.includes(`'./${f}'`)).join(', '));

  /* ── 2. 테마마다 제 그림 ── */
  {
    const { ctx, page } = await open();
    const sizes = [];
    for (const theme of THEMES) {
      await setTheme(page, theme); const s = await page.evaluate(look); sizes.push(`${s.doll && s.doll.w}×${s.doll && s.doll.h}`);
      check(`${theme}: 인형과 어린 양의 그림이 뜬다`, s.custom && !!s.doll && s.doll.shown && s.doll.src === dollOf(theme) && s.doll.w > 0 && !!s.lamb && s.lamb.shown && s.lamb.src === IMAGES.lamb && s.lamb.w > 0, JSON.stringify({ doll: s.doll, lamb: s.lamb }));
      check(`${theme}: 그려 둔 기본 그림과 인형의 손은 숨는다`, !s.svgDoll && !s.svgLamb && !s.hands, JSON.stringify({ svgDoll: s.svgDoll, svgLamb: s.svgLamb, hands: s.hands }));
    }
    check('인형 그림 세 장의 크기가 같다(테마를 바꿔도 자리가 같다)', new Set(sizes).size === 1, sizes.join(', '));

    // 그림을 눌러도 예전처럼 반응한다
    await setTheme(page, 'meadow');
    await page.click('img.doll-custom'); await page.waitForTimeout(60);
    check('인형 그림을 누르면 인형이 뛴다', await page.evaluate(() => document.getElementById('doll-wrap').classList.contains('bounce')));
    await page.clock.runFor(1500); await page.waitForTimeout(100);
    await page.click('img.lamb-custom'); await page.waitForTimeout(150);
    const said = await page.evaluate(() => (document.getElementById('toast').hidden ? '' : document.getElementById('toast-text').textContent));
    check('어린 양 그림을 누르면 한마디를 건넨다', said.length > 4, said.slice(0, 30));
    await ctx.close();
  }

  /* ── 3. 자리: 인형은 종이 뒤에서 가슴 위만, 어린 양은 종이 가장자리에. 잘리지 않고, 버튼을 가리지 않는다 ── */
  for (const [name, opts, pinned, slack] of [
    ['컴퓨터의 보통 창 1000×760', { viewport: { width: 1000, height: 760 } }, false, 8],
    ['휴대폰 390×844', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, false, 8],
    ['작은 휴대폰 360×640', { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }, false, 8],
    ['눕힌 휴대폰 667×375', { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true }, false, 8],
    ['컴퓨터의 작은 창 384×470', { viewport: { width: 384, height: 470 } }, true, 8],
    ['컴퓨터의 좁은 작은 창 300×420', { viewport: { width: 300, height: 420 } }, true, 8],
    ['태블릿 820×1180', { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }, false, 12],  // 메모지 전체를 키우므로 겹치는 높이도 커진다
  ]) {
    const { ctx, page } = await open({ deviceScaleFactor: 2, ...opts });
    if (pinned) await page.evaluate(() => { document.documentElement.setAttribute('data-fill', ''); document.getElementById('pin-btn').setAttribute('aria-pressed', 'true'); });
    const bad = [];
    for (const theme of THEMES) {
      await setTheme(page, theme); const s = await page.evaluate(look), b = s.box;
      const seated = (x) => x.bottom > b.paper.top && x.bottom <= b.paper.top + slack;
      const seen = b.paper.top - b.doll.top, hidden = b.doll.bottom - b.paper.top, part = seen / b.doll.height;  // 종이 위로 보이는 높이, 종이에 가린 높이, 보이는 몫
      if (Math.abs(seen - s.peek) > 1.5) bad.push(`${theme}: 인형이 보이는 높이가 --art-doll-peek과 다르다(${seen.toFixed(1)}, 값 ${s.peek.toFixed(1)})`);
      if (part < 0.55 || part > 0.72) bad.push(`${theme}: 가슴 위만 보이지 않는다(그림 높이의 ${(part * 100).toFixed(0)}%가 보인다)`);
      if (hidden < 14) bad.push(`${theme}: 종이에 가린 높이가 모자라 뛸 때 그림의 끝이 보인다(${hidden.toFixed(1)})`);
      if (s.under !== 'paper') bad.push(`${theme}: 인형이 종이 뒤에 있지 않다(종이 가장자리 아래에서 닿는 것: ${s.under})`);
      if (!seated(b.lamb)) bad.push(`${theme}: 어린 양이 종이 가장자리에 앉지 않았다(아래 ${b.lamb.bottom.toFixed(1)}, 종이 위 ${b.paper.top.toFixed(1)})`);
      if (b.doll.top < b.scene.top || b.doll.top < 0) bad.push(`${theme}: 인형의 머리가 잘린다(위 ${b.doll.top.toFixed(1)})`);
      if (b.doll.left < b.scene.left || b.lamb.right > b.scene.right) bad.push(`${theme}: 그림이 옆으로 나간다`);
      if (b.lamb.left < b.doll.left + b.doll.width / 2) bad.push(`${theme}: 어린 양이 인형을 가린다`);
      if (b.lamb.right > b.ctrls.left && b.lamb.top < b.ctrls.bottom) bad.push(`${theme}: 어린 양이 버튼과 겹친다`);
      if (b.doll.right > b.ctrls.left && b.doll.top < b.ctrls.bottom) bad.push(`${theme}: 인형이 버튼과 겹친다`);
      if (name.startsWith('휴대폰') || name.startsWith('컴퓨터의 작은 창')) await page.screenshot({ path: path.join(OUT, `art-${name.replace(/[^\w가-힣]+/g, '-')}-${theme}.png`), animations: 'disabled', caret: 'hide', clip: { x: 0, y: 0, width: s.view[0], height: Math.min(s.view[1], 300) } });
    }
    check(`${name}: 인형은 종이 뒤에서 가슴 위만 보이고 어린 양은 종이 가장자리에 앉으며, 잘리거나 버튼을 가리지 않는다`, !bad.length, bad.join(' / '));
    await ctx.close();
  }

  /* ── 4. 그림 파일을 받지 못하면 기본 그림으로 ── */
  {
    const { ctx, page } = await open({}, (c) => c.route('**/images/doll-*', (r) => r.abort()));
    await page.waitForTimeout(300); const s = await page.evaluate(look);
    check('인형 그림을 받지 못하면 그려 둔 인형으로 돌아간다(손도 다시 보인다)', !s.custom && s.svgDoll && s.hands && !s.doll, JSON.stringify({ custom: s.custom, svgDoll: s.svgDoll, hands: s.hands, doll: s.doll }));
    check('그때도 어린 양 그림은 그대로 뜬다', !!s.lamb && s.lamb.shown && s.lamb.w > 0 && !s.svgLamb);
    await ctx.close();
  }
  {
    const { ctx, page } = await open({}, (c) => c.route('**/images/lamb*', (r) => r.abort()));
    await page.waitForTimeout(300); const s = await page.evaluate(look);
    check('어린 양 그림을 받지 못하면 그려 둔 어린 양으로 돌아간다', s.svgLamb && !s.lamb && s.custom && !!s.doll && s.doll.w > 0, JSON.stringify({ svgLamb: s.svgLamb, lamb: s.lamb }));
    await ctx.close();
  }

  /* ── 5. 한 파일로 묶은 판 ── */
  {
    const { makeSingle } = await import(pathToFileURL(path.join(ROOT, 'tools/make-single.mjs')).href);
    const html = makeSingle('artifact'), file = path.join(OUT, 'single.html'); fs.writeFileSync(file, html);
    const left = files.filter((f) => html.includes(`'${f}'`)), inlined = (html.match(/'data:image\/[a-z+]+;base64,/g) || []).length;
    check('한 파일로 묶은 판에는 그림이 파일 안에 들어 있다', !left.length && inlined === files.length, JSON.stringify({ left, inlined }));
    const ctx = await browser.newContext({ viewport: { width: 400, height: 720 }, locale: 'ko-KR' }); const page = await ctx.newPage();
    await page.goto(pathToFileURL(file).href); await boot(page);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); await page.waitForTimeout(200);
    const s = await page.evaluate(look);
    check('한 파일로 묶은 판에서도 그림이 뜬다', s.custom && !!s.doll && s.doll.w > 0 && s.doll.src.startsWith('data:image/') && !!s.lamb && s.lamb.w > 0, JSON.stringify({ custom: s.custom, w: s.doll && s.doll.w, lamb: s.lamb && s.lamb.w }));
    await ctx.close();
  }

  await browser.close(); await server.close();
  console.log(problems.length ? `\n어긋난 항목 ${problems.length}개\n- ` + problems.join('\n- ') : '\n모두 통과');
  console.log('찍은 화면: ' + OUT);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
