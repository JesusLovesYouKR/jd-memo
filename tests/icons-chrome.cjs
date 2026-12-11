// 아이콘 점검(크롬 엔진). icons/의 PNG와 그 원본 그림(icons/source.svg), 앱이 스스로 그리는 아이콘을 본다.
//   icons/에 PNG 10개가 있고 이름대로의 크기인지, 매니페스트 두 개와 index.html이 가리키는 아이콘 파일이 있고 적힌 크기와 같은지
//   아이콘 아래에 붙는 앱 이름이 창 제목, 매니페스트, 아이폰 홈 화면 이름, js/config.js에서 모두 같은지
//   icons/의 PNG가 tools/icon-maker.html이 icons/source.svg로 만드는 그림과 같은지
//     (원본 그림만 고치고 PNG를 다시 만들지 않은 경우를 잡는다. 파일을 가볍게 하려고 색 수를 줄인 만큼의 차이는 넘긴다)
//   가득 찬 아이콘(안드로이드, 아이폰)에 투명한 곳이 없는지, 인형이 가운데 80% 원(안드로이드가 남기는 자리) 안에 있는지
//   작은 아이콘(16·32·48픽셀)에 얼굴이 크게 들어오는지
//   앱이 스스로 그리는 아이콘(설치한 Claude 앱의 Dock 아이콘, js/art.js의 drawIcon)이 icons/와 같은 그림인지: 사이트판과 한 파일로 묶은 판
//   인형 그림 파일을 읽지 못하면 그려 둔 기본 인형으로 그리는지
//   인터넷 없이 쓰려고 받아 두는 아이콘(sw.js의 APP_FILES)이 가벼운지
//
// 쓰는 법: node tests/icons-chrome.cjs [결과 폴더]
//          node tests/icons-chrome.cjs [결과 폴더] --write   icons/source.svg로 PNG 10개를 다시 만들어 icons/에 적는다.
//                                                           pngquant가 있으면 큰 파일(180픽셀 이상)의 색 수를 줄여 가볍게 한다
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { serve } = require('./serve.cjs');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2), WRITE = args.includes('--write');
const OUT = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(os.tmpdir(), 'jdm-icons'));
fs.mkdirSync(OUT, { recursive: true });
const SAME = 2.5;          // 같은 그림으로 보는 차이(0~255, 모든 점의 평균). 색 수를 줄인 파일은 0.5~1쯤 다르다
const SAME_ART = 6;        // 앱이 그린 아이콘과 icons/의 차이. 앱은 더 작은 인형 그림(images/)으로 그려 가장자리가 조금 다르다
const MAX_EACH = 120 * 1024, MAX_SAVED = 150 * 1024;  // 받아 두는 아이콘 한 장과 모두의 크기

const problems = [];
const check = (name, ok, detail = '') => { if (!ok) problems.push(name + ' ' + detail); console.log(`${ok ? '통과' : '어긋남'}  ${name}${detail ? '  ' + detail : ''}`); };
const read = (rel) => fs.readFileSync(path.join(ROOT, rel));
const pngSize = (rel) => { const b = read(rel); return b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };
const boot = async (page) => { await page.waitForFunction(() => !document.getElementById('desk').hasAttribute('data-boot')); await page.waitForTimeout(250); };

// 아래 함수들은 페이지 안에서 돈다. 바깥의 것을 쓰지 않는다
// 그림 두 장의 차이: 투명도를 곱한 색과 투명도의 차이를 모든 점에서 평균한다
const diffIn = async ([a, b]) => {
  const px = async (url) => { const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }; };
  const p = await px(a), q = await px(b);
  if (p.w !== q.w || p.h !== q.h) return { size: [p.w, p.h, q.w, q.h], mean: Infinity };
  let sum = 0;
  for (let i = 0; i < p.d.length; i += 4) { const pa = p.d[i + 3] / 255, qa = q.d[i + 3] / 255; sum += Math.abs(p.d[i] * pa - q.d[i] * qa) + Math.abs(p.d[i + 1] * pa - q.d[i + 1] * qa) + Math.abs(p.d[i + 2] * pa - q.d[i + 2] * qa) + Math.abs(p.d[i + 3] - q.d[i + 3]); }
  return { size: [p.w, p.h], mean: Math.round(sum / p.d.length * 100) / 100 };
};
// 그림 한 장의 모습. 하늘(푸르스름하고 밝은 점)이 아닌 점이 어디에 얼마나 있는지를 센다. 메모지는 그림의 아래쪽(높이의 78%부터)이라 그 위만 본다
const lookIn = async (url) => {
  const img = new Image(); img.src = url; await img.decode();
  const n = img.naturalWidth, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, n, n).data, sky = (i) => d[i + 2] - d[i] >= 8 && d[i + 1] >= 200;
  let clear = 0, mid = 0, midAll = 0, out = 0, outAll = 0, all = 0, body = 0;
  for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
    const i = (y * n + xx) * 4, u = (xx + .5) / n, v = (y + .5) / n, solid = !sky(i);
    if (d[i + 3] < 255) clear++;
    all++; if (solid) body++;
    if (u > .35 && u < .65 && v > .35 && v < .65) { midAll++; if (solid) mid++; }
    if (v < .78 && Math.hypot(u - .5, v - .5) > .4) { outAll++; if (solid) out++; }
  }
  const at = (u, v) => { const i = (Math.floor(v * n) * n + Math.floor(u * n)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  return { n, clear, mid: Math.round(mid / midAll * 1000) / 1000, outside: Math.round(out / outAll * 10000) / 10000, body: Math.round(body / all * 1000) / 1000, hand: at(303 / 1024, 802 / 1024) };
};

(async () => {
  const server = await serve(8154);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const newPage = async (setup) => {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 720 }, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());  // 도구 화면의 글꼴. 점검은 인터넷을 쓰지 않는다
    if (setup) await setup(ctx);
    const page = await ctx.newPage(); page.on('pageerror', (e) => problems.push('스크립트 오류: ' + e.message));
    return { ctx, page };
  };

  /* ── 1. 도구가 원본 그림으로 만드는 PNG ── */
  const tool = await newPage();
  await tool.page.goto(server.url + 'tools/icon-maker.html');
  await tool.page.waitForFunction(() => !document.getElementById('all').disabled, null, { timeout: 15000 });
  const made = await tool.page.evaluate(() => window.makeIcons());
  const names = Object.keys(made);
  await tool.page.screenshot({ path: path.join(OUT, 'icon-maker.png'), fullPage: true });

  if (WRITE) {
    for (const name of names) {
      const file = path.join(ROOT, 'icons', name); fs.writeFileSync(file, Buffer.from(made[name].split(',')[1], 'base64'));
      const [w] = pngSize('icons/' + name); let note = '';
      if (w >= 180) { try { execFileSync('pngquant', ['--quality=70-95', '--speed', '1', '--strip', '--skip-if-larger', '--force', '--output', file, file], { stdio: 'ignore' }); note = ' (색 수를 줄였다)'; } catch { note = ' (pngquant가 없거나 줄이지 못해 그대로 두었다)'; } }
      console.log(`적음  icons/${name}  ${fs.statSync(file).size}바이트${note}`);
    }
  }

  /* ── 2. 파일과 적힌 크기 ── */
  const here = names.filter((n) => fs.existsSync(path.join(ROOT, 'icons', n)));
  check(`icons/에 PNG ${names.length}개가 있다`, names.length === 10 && here.length === names.length, names.filter((n) => !here.includes(n)).join(', '));
  const wrongSize = [];
  for (const mf of ['manifest.webmanifest', 'manifest.mac.webmanifest']) {
    for (const ic of JSON.parse(read(mf).toString('utf8')).icons) {
      const size = fs.existsSync(path.join(ROOT, ic.src)) ? pngSize(ic.src) : null;
      if (!size || ic.sizes !== `${size[0]}x${size[1]}` || ic.type !== 'image/png') wrongSize.push(`${mf}: ${ic.src} ${ic.sizes} → ${size}`);
    }
  }
  check('매니페스트의 아이콘이 모두 있는 파일이고 적힌 크기와 같다', !wrongSize.length, wrongSize.join(' / '));
  const linked = [...read('index.html').toString('utf8').matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  // 앱 이름: 창 제목, 화면 읽기용 제목, 아이폰 홈 화면 이름, 매니페스트 두 개의 name과 short_name, 백업 파일 이름(APP.name)이 모두 같다
  const html = read('index.html').toString('utf8'), cfg = read('js/config.js').toString('utf8');
  const appNames = { title: (html.match(/<title>([^<]+)<\/title>/) || [])[1], h1: (html.match(/<h1 class="sr">([^<]+)<\/h1>/) || [])[1], apple: (html.match(/apple-mobile-web-app-title" content="([^"]+)"/) || [])[1], config: (cfg.match(/\n  name: '([^']+)'/) || [])[1] };
  for (const mf of ['manifest.webmanifest', 'manifest.mac.webmanifest']) { const m = JSON.parse(read(mf).toString('utf8')); appNames[mf + ' name'] = m.name; appNames[mf + ' short_name'] = m.short_name; }
  check('앱 이름이 모든 곳에서 같다', new Set(Object.values(appNames)).size === 1 && !!appNames.title, JSON.stringify(appNames));
  check('index.html이 가리키는 아이콘 파일이 있다', linked.length >= 3 && linked.every((f) => fs.existsSync(path.join(ROOT, f))), linked.join(', '));

  /* ── 3. icons/의 PNG는 원본 그림으로 만든 것 그대로다 ── */
  const stale = [];
  for (const name of here) { const d = await tool.page.evaluate(diffIn, [made[name], '../icons/' + name + '?t=' + Date.now()]); if (!(d.mean <= SAME)) stale.push(`${name} ${JSON.stringify(d)}`); }
  check('icons/의 PNG가 icons/source.svg로 만든 그림과 같다(원본을 고쳤으면 PNG도 다시 만든다)', !stale.length, stale.join(' / '));

  /* ── 4. 그림의 모습 ── */
  for (const name of ['maskable-192.png', 'maskable-512.png', 'apple-touch-icon.png']) {
    const s = await tool.page.evaluate(lookIn, '../icons/' + name + '?t=' + Date.now());
    check(`${name}: 투명한 곳이 없고 인형이 가운데 80% 원 안에 있다`, s.clear === 0 && s.mid >= .9 && s.outside <= .01, JSON.stringify({ clear: s.clear, mid: s.mid, outside: s.outside }));
  }
  for (const name of ['small-16.png', 'small-32.png', 'small-48.png']) {
    const s = await tool.page.evaluate(lookIn, '../icons/' + name + '?t=' + Date.now());
    check(`${name}: 얼굴이 크게 들어온다`, s.body >= .55, JSON.stringify({ body: s.body }));
  }

  /* ── 5. 앱이 스스로 그리는 아이콘(설치한 Claude 앱의 Dock 아이콘) ── */
  const want = { full: made['maskable-512.png'], mac: made['mac-512.png'], tile: made['icon-512.png'] };
  {
    const { ctx, page } = await newPage(); await page.goto(server.url); await boot(page);
    for (const shape of ['full', 'mac', 'tile']) {
      const png = await page.evaluate((sh) => window.__jdm.fn.drawIcon(512, sh), shape);
      const d = png ? await tool.page.evaluate(diffIn, [png, want[shape]]) : { mean: Infinity };
      check(`사이트판: 앱이 그리는 아이콘(${shape})이 icons/와 같은 그림이다`, d.mean <= SAME_ART, JSON.stringify(d));
      if (png && shape === 'mac') fs.writeFileSync(path.join(OUT, 'drawn-mac.png'), Buffer.from(png.split(',')[1], 'base64'));
    }
    await page.evaluate(() => { window.__jdm.fn.setTheme('snow'); window.__jdm.fn.render(); });
    const snow = await page.evaluate(() => window.__jdm.fn.drawIcon(512, 'full'));
    const d = snow ? await tool.page.evaluate(diffIn, [snow, want.full]) : { mean: Infinity };
    check('테마를 바꿔도 아이콘은 같은 그림이다(풀밭 테마의 인형)', d.mean <= SAME_ART, JSON.stringify(d));
    await ctx.close();
  }
  {
    const { makeSingle } = await import(pathToFileURL(path.join(ROOT, 'tools/make-single.mjs')).href);
    const file = path.join(OUT, 'single.html'); fs.writeFileSync(file, makeSingle('artifact'));
    const { ctx, page } = await newPage(); await page.goto(pathToFileURL(file).href); await boot(page);
    const png = await page.evaluate(() => window.__jdm.fn.drawIcon(512, 'full'));
    const d = png ? await tool.page.evaluate(diffIn, [png, want.full]) : { mean: Infinity };
    check('한 파일로 묶은 판: 앱이 그리는 아이콘이 icons/와 같은 그림이다', d.mean <= SAME_ART, JSON.stringify(d));
    await ctx.close();
  }
  {
    const { ctx, page } = await newPage((c) => c.route('**/images/doll-meadow*', (r) => r.abort())); await page.goto(server.url); await boot(page); await page.waitForTimeout(300);
    const png = await page.evaluate(() => window.__jdm.fn.drawIcon(512, 'full'));
    const s = png ? await tool.page.evaluate(lookIn, png) : null, d = png ? await tool.page.evaluate(diffIn, [png, want.full]) : { mean: 0 };
    const skin = s && s.hand[0] > 225 && s.hand[1] > 210 && s.hand[0] - s.hand[2] > 25;  // 메모지에 올린 손의 색
    check('인형 그림을 읽지 못하면 그려 둔 기본 인형으로 그린다(메모지에 올린 손이 보인다)', !!s && s.clear === 0 && s.mid >= .9 && skin && d.mean > SAME_ART, JSON.stringify({ look: s, diff: d.mean }));
    if (png) fs.writeFileSync(path.join(OUT, 'drawn-fallback.png'), Buffer.from(png.split(',')[1], 'base64'));
    await ctx.close();
  }

  /* ── 6. 받아 두는 아이콘의 크기 ── */
  const saved = [...read('sw.js').toString('utf8').matchAll(/'\.\/(icons\/[^']+)'/g)].map((m) => m[1]);
  const bytes = saved.map((f) => [f, fs.existsSync(path.join(ROOT, f)) ? fs.statSync(path.join(ROOT, f)).size : -1]), total = bytes.reduce((a, [, n]) => a + Math.max(0, n), 0);
  check('sw.js가 받아 두는 아이콘이 있는 파일이고 가볍다', saved.length >= 3 && bytes.every(([, n]) => n > 0 && n <= MAX_EACH) && total <= MAX_SAVED, `모두 ${Math.round(total / 1024)}KB: ` + bytes.map(([f, n]) => `${path.basename(f)} ${Math.round(n / 1024)}KB`).join(', '));

  await tool.ctx.close(); await browser.close(); await server.close();
  console.log(problems.length ? `\n어긋난 항목 ${problems.length}개\n- ` + problems.join('\n- ') : '\n모두 통과');
  console.log('찍은 화면: ' + OUT);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
