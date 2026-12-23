// 새 판 받기 점검. 예전 커밋을 쓰던 브라우저가 지금 폴더의 새 판으로 올라오는지, 적어 둔 내용이 남는지 본다.
// sw.js나 저장되는 데이터의 모양을 바꿨을 때 돌린다.
//
// 쓰는 법: node tests/upgrade-chrome.cjs [예전 커밋, 기본 origin/main]
//   예전 커밋을 임시 폴더에 풀어 같은 주소로 내어 주고, 할 일과 메모를 적은 뒤, 주소의 내용을 지금 폴더로 바꾸고 다시 연다.
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { serve } = require('./serve.cjs');

const ROOT = path.resolve(__dirname, '..');
const OLD = process.argv[2] || 'origin/main';

(async () => {
  const oldDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jdm-old-'));
  execSync(`git -C "${ROOT}" archive ${OLD} | tar -x -C "${oldDir}"`);
  const server = await serve(8126, oldDir);
  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'jdm-up-')), {
    executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, viewport: { width: 440, height: 752 },
  });
  const problems = [];
  const page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', (e) => problems.push('스크립트 오류: ' + e.message));
  const boot = () => page.waitForFunction(() => !document.getElementById('desk').hasAttribute('data-boot'), null, { timeout: 15000 });
  const state = () => page.evaluate(async () => ({
    rows: [...document.querySelectorAll('#todo-list .row')].map((li) => li.textContent.trim().replace(/\s+/g, ' ').slice(0, 20)),
    memo: document.getElementById('memo-text').value,
    swScript: navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL.split('/').pop(),
    caches: await caches.keys(),
    html: (await (await caches.open('jdm-v3')).match('./index.html').then((r) => r && r.text()) || '').length,
  }));

  // 1. 예전 판을 연다. 서비스 워커가 맡을 때까지 기다린 뒤 할 일과 메모를 적는다
  await page.goto(server.url); await boot();
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  await page.reload(); await boot();
  await page.fill('#todo-input', '예전 판에서 적은 할 일'); await page.press('#todo-input', 'Enter');
  await page.click('#tab-memo'); await page.fill('#memo-text', '예전 판에서 적은 메모'); await page.waitForTimeout(700);
  const before = await state();

  // 2. 주소의 내용을 지금 폴더로 바꾼다. 다시 열면 받아 둔 예전 판으로 먼저 열리고, 뒤에서 새 파일을 받는다
  server.setRoot(ROOT);
  await page.reload(); await boot();
  await page.waitForTimeout(3000);  // 새 서비스 워커 설치와 파일 견주기
  // 3. 한 번 더 열면 새 판이어야 한다(그 사이 스스로 새로 고쳐졌을 수도 있다)
  await page.reload(); await boot(); await page.waitForTimeout(800);
  const after = await state();
  const newIndex = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const served = await page.evaluate(() => document.documentElement.outerHTML.length);

  const check = (name, ok, detail) => { if (!ok) problems.push(`${name}: ${detail}`); console.log(`${ok ? '통과' : '어긋남'}  ${name}${detail ? '  ' + detail : ''}`); };
  check('할 일이 남음', after.rows.some((t) => t.includes('예전 판에서 적은')), JSON.stringify(after.rows));
  after.memo || await page.click('#tab-memo');
  check('메모가 남음', (await page.inputValue('#memo-text')) === '예전 판에서 적은 메모', '');
  check('받아 둔 index.html이 새 판', after.html === Buffer.byteLength(newIndex, 'utf8') || after.html === newIndex.length, `받아 둔 길이 ${after.html}, 새 파일 길이 ${newIndex.length}`);
  check('받아 둔 상자', JSON.stringify(after.caches) === JSON.stringify(['jdm-v3']), JSON.stringify(after.caches));
  check('서비스 워커', after.swScript === 'sw.js', String(after.swScript));
  // 새 sw.js의 APP_FILES가 모두 받아 둔 상자에 있는지(새로 더한 파일도 인터넷 없이 열려야 한다)
  const listed = [...fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/APP_FILES = \[([\s\S]*?)\]/)[1].matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
  // 새로 더한 파일은 예전 서비스 워커의 '견주어 바꾸기'에 들어 있지 않다. 새로 고친 화면이 처음 부를 때와 새 sw.js가 설치될 때 받아 둔다.
  // 그래서 화면이 바뀐 직후에는 아직 없을 수 있다. 몇 초 안에 채워지는지 본다
  let missing = listed;
  for (let i = 0; i < 20 && missing.length; i++) {
    missing = await page.evaluate(async (files) => {
      const c = await caches.open('jdm-v3'), have = new Set((await c.keys()).map((r) => new URL(r.url).pathname.replace(/^\/jesus-doll-memo\//, '')));
      return files.filter((f) => !have.has(f));
    }, listed);
    if (missing.length) await page.waitForTimeout(500);
  }
  check('APP_FILES를 모두 받아 둠', missing.length === 0, missing.length ? '없음: ' + missing.join(', ') : `${listed.length}개`);
  console.log(`예전 판(${OLD})에서 상자 ${JSON.stringify(before.caches)}, 할 일 ${before.rows.length}개 → 새 판 화면 길이 ${served}`);
  await ctx.close(); await server.close();

  // 4. 이어서 나온 새 판. 파일을 받은 지 10분이 안 됐을 때 또 새 판이 나와도, 다시 열면 새 코드로 돌아야 한다(2026-12-23.1).
  //    점검용 서버도 GitHub Pages처럼 max-age=600을 적어 보내므로, 서비스 워커가 no-cache로 바꿔 주지 않으면 크롬이 메모리에 쥔 예전 코드를 쓴다
  const newer = fs.mkdtempSync(path.join(os.tmpdir(), 'jdm-newer-'));
  for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'manifest.mac.webmanifest', 'css', 'js', 'icons', 'images']) fs.cpSync(path.join(ROOT, f), path.join(newer, f), { recursive: true });
  const conf = path.join(newer, 'js', 'config.js'); fs.writeFileSync(conf, fs.readFileSync(conf, 'utf8').replace(/version: '[^']+'/, "version: 'next'"));
  const server2 = await serve(8127, ROOT);
  const ctx2 = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'jdm-up2-')), { executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, viewport: { width: 440, height: 752 } });
  const page2 = ctx2.pages()[0] || await ctx2.newPage();
  const boot2 = () => page2.waitForFunction(() => !document.getElementById('desk').hasAttribute('data-boot'), null, { timeout: 15000 });
  const running = () => page2.evaluate(async () => (await import('./js/config.js')).APP.version).catch(() => '');
  await page2.goto(server2.url); await boot2(); await page2.waitForTimeout(1500); await page2.reload(); await boot2();
  const first = await running();
  server2.setRoot(newer);
  let last = '';
  for (let i = 0; i < 3 && last !== 'next'; i++) { await page2.reload(); await boot2(); await page2.waitForTimeout(2500); await boot2(); last = await running(); }
  check('이어서 나온 새 판: 파일을 받은 지 10분이 안 됐어도 다시 열면 새 코드로 돈다', first !== 'next' && last === 'next', `${first} → ${last}`);
  await ctx2.close(); await server2.close();
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
