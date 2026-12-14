// 메모 여러 장 점검(크롬 엔진). 2026-12-14에 메모지 탭을 '목록 → 쓰기'로 바꾼 것을 본다.
//   예전 판의 메모 한 장으로 열면 그 메모가 첫 장으로 그대로 보이는지. 목록(첫 줄 제목, 둘째 줄 미리 보기, 고친 날, 최근 것이 위)과 메모 수.
//   새 메모를 만들면 커서가 있는 빈 장이 열리고, 적은 것은 새 키(jdm:memos:v1:)에 저장되며 첫 장(jdm:data:v1:의 memo)은 그대로인지.
//   아무것도 적지 않은 새 장은 목록으로 돌아갈 때 조용히 지워지는지. 지우기와 되돌리기(첫 장은 비우기). 비운 첫 장은 다른 장이 있으면 목록에서 빠지는지.
//   다시 열면 마지막에 보던 화면과 장으로 여는지. 장 수 제한. 예전 판의 창이 첫 장만 다시 저장해도 다른 장이 남는지. 창 둘 사이에서 합쳐지는지.
//   백업 파일에 들어가고 불러오면 합쳐지는지. FEATURES.memos를 끄면 첫 장 하나만 보이는지.
//   계정 저장(Claude 아티팩트판): 장마다 'm_장 id' 문서로 보내고, 다른 기기의 장을 받고, 지운 표시를 받으면 지우는지(계정 저장소는 흉내 낸다).
//   AXE를 주면 메모지 탭의 접근성도 본다.
//
// 쓰는 법: node tests/memos-chrome.cjs [결과 폴더]
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { serve } = require('./serve.cjs');

const OUT = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'jdm-memos'));
fs.mkdirSync(OUT, { recursive: true });
const DATA = 'jdm:data:v1:local', MEMOS = 'jdm:memos:v1:local';

const problems = [];
const check = (name, ok, detail = '') => { if (!ok) problems.push(name + ' ' + detail); console.log(`${ok ? '통과' : '어긋남'}  ${name}${detail ? '  ' + detail : ''}`); };
const boot = async (page) => { await page.waitForFunction(() => !document.getElementById('desk').hasAttribute('data-boot')); await page.waitForTimeout(250); };
const view = (page) => page.evaluate(() => ({
  list: !document.getElementById('memo-list-view').hidden, note: !document.getElementById('memo-note-view').hidden,
  cards: [...document.querySelectorAll('#memo-list .memo-card')].map((b) => [b.querySelector('.memo-card-title').textContent, (b.querySelector('.memo-card-preview') || {}).textContent || '', b.querySelector('.memo-card-when').textContent]),
  count: document.getElementById('memo-count').textContent, value: document.getElementById('memo-text').value, focus: document.activeElement.id,
  id: window.__jdm.prefs.memoId, mode: window.__jdm.prefs.memoView,
}));
const toast = (page) => page.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? document.getElementById('toast-text').textContent : ''; });
const typeMemo = async (page, text) => { await page.click('#memo-text'); await page.keyboard.press('Control+A'); await page.keyboard.type(text); await page.waitForTimeout(350); };

(async () => {
  const server = await serve(8162);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true });

  /* ── 1. 목록과 쓰기 ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('스크립트 오류: ' + e.message));
    await page.clock.install({ time: new Date('2026-12-14T09:00:00+09:00') });
    // 예전 판이 남긴 메모 한 장(어제 쓴 것)
    await page.addInitScript((key) => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify({ days: {}, memo: { text: '장보기\n우유, 계란, 사과\n세제', u: new Date('2026-12-13T20:00:00+09:00').getTime() } }));
    }, DATA);
    await page.goto(server.url); await boot(page);
    await page.click('#tab-memo'); await page.waitForTimeout(100);
    let s;
    let v = await view(page);
    check('예전 판의 메모는 첫 장으로 그대로 열린다(쓰는 화면, 위에 메모 목록 버튼)', v.note && !v.list && v.value === '장보기\n우유, 계란, 사과\n세제' && v.id === 'main' && await page.evaluate(() => !document.getElementById('memo-head').hidden), JSON.stringify(v));
    await page.click('[data-act="memo-list"]'); await page.waitForTimeout(100);
    v = await view(page);
    check('메모 목록: 첫 줄이 제목, 둘째 줄이 미리 보기, 고친 날', v.list && v.count === '메모 1장' && JSON.stringify(v.cards) === JSON.stringify([['장보기', '우유, 계란, 사과', '어제']]), JSON.stringify(v));

    // 새 메모
    await page.click('[data-act="memo-new"]'); await page.waitForTimeout(100);
    v = await view(page);
    check('새 메모를 누르면 커서가 있는 빈 장이 열린다', v.note && v.value === '' && v.focus === 'memo-text' && v.id !== 'main', JSON.stringify(v));
    await page.keyboard.type('설교 메모\n두려워하지 말라\n적용: 한 사람에게 연락하기'); await page.waitForTimeout(400);
    const stored = await page.evaluate(([d, m]) => ({ data: JSON.parse(localStorage.getItem(d)), memos: JSON.parse(localStorage.getItem(m) || 'null') }), [DATA, MEMOS]);
    check('새 장은 새 키에 저장되고 첫 장(예전 키의 memo)은 그대로다', stored.memos && stored.memos.items.length === 1 && stored.memos.items[0].text.startsWith('설교 메모') && stored.data.memo.text.startsWith('장보기') && !stored.data.notes, JSON.stringify({ memos: stored.memos && stored.memos.items.length, main: stored.data.memo.text.slice(0, 3) }));
    await page.click('[data-act="memo-list"]'); await page.waitForTimeout(100);
    v = await view(page);
    check('최근에 고친 장이 위에 오고, 목록으로 돌아오면 그 장에 포커스가 있다', v.count === '메모 2장' && v.cards.map((c) => c[0]).join() === '설교 메모,장보기' && v.cards[0][2] === '오늘' && /memo-card/.test(await page.evaluate(() => document.activeElement.className)), JSON.stringify(v));
    await page.screenshot({ path: `${OUT}/memo-list.png` });
    if (process.env.AXE) {
      await page.addScriptTag({ path: process.env.AXE });
      const a = await page.evaluate(async () => (await window.axe.run(document.getElementById('panel-memo'), { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id));
      check('메모 목록: 접근성 위반 없음', a.length === 0, a.join(', '));
    }
    // 빈 새 장은 조용히 사라진다
    await page.click('[data-act="memo-new"]'); await page.waitForTimeout(100);
    await page.click('[data-act="memo-list"]'); await page.waitForTimeout(100);
    v = await view(page);
    check('아무것도 적지 않은 새 장은 목록으로 돌아갈 때 조용히 지워진다', v.count === '메모 2장' && (await toast(page)) === '' && (await page.evaluate(() => window.__jdm.store.notes.items.length)) === 1, JSON.stringify(v));

    // 열고 다시 열기
    await page.click('.memo-card >> nth=1'); await page.waitForTimeout(100);
    v = await view(page);
    check('목록에서 누른 장이 열린다(위에서부터)', v.note && v.value.startsWith('장보기') && v.id === 'main' && v.focus === 'memo-text', JSON.stringify(v));
    await page.click('[data-act="memo-list"]'); await page.click('.memo-card >> nth=0'); await page.waitForTimeout(100);
    const sermon = (await view(page)).id;
    await page.reload(); await boot(page);
    v = await view(page);
    check('다시 열면 메모지 탭의 마지막 장이 그대로 열린다', v.note && v.id === sermon && v.value.startsWith('설교 메모') && (await page.evaluate(() => window.__jdm.ui.tab)) === 'memo', JSON.stringify(v));
    await page.screenshot({ path: `${OUT}/memo-note.png` });

    // 지우기와 되돌리기
    await page.click('[data-act="memo-del"]'); await page.waitForTimeout(150);
    v = await view(page);
    check('×로 그 장을 지우면 목록으로 가고 되돌리기가 뜬다', v.list && v.count === '메모 1장' && (await toast(page)) === '메모를 지웠어요', JSON.stringify(v));
    await page.click('#toast-act'); await page.waitForTimeout(150);
    v = await view(page);
    check('되돌리면 그 장이 돌아온다', v.count === '메모 2장' && v.cards.some((c) => c[0] === '설교 메모'), JSON.stringify(v));
    await page.click('.memo-card:has-text("장보기")'); await page.waitForTimeout(100);
    await page.click('[data-act="memo-del"]'); await page.waitForTimeout(150);
    v = await view(page);
    const main = await page.evaluate(() => window.__jdm.store.memo.text);
    check('첫 장은 지우지 않고 비우며, 비운 첫 장은 다른 장이 있으면 목록에서 빠진다', main === '' && v.count === '메모 1장' && (await toast(page)) === '첫 메모를 비웠어요', JSON.stringify({ main, v }));
    await page.click('#toast-act'); await page.waitForTimeout(150);
    check('비운 첫 장도 되돌릴 수 있다', (await page.evaluate(() => window.__jdm.store.memo.text)).startsWith('장보기'));

    // 장 수 제한
    s = await page.evaluate(async () => { const S = await import('./js/store.js'), { LIMITS } = await import('./js/config.js'); while (window.__jdm.store.notes.items.length < LIMITS.memos) { const n = S.addNote(); S.setNote(n.id, '채움 ' + n.id); } return LIMITS.memos; });
    await page.evaluate(() => window.__jdm.fn.render());
    await page.click('[data-act="memo-new"]'); await page.waitForTimeout(150);
    check(`메모는 첫 장과 ${s}장까지 만들고, 더 만들면 알린다`, (await toast(page)) === `메모는 ${s + 1}장까지 쓸 수 있어요` && (await page.evaluate(() => window.__jdm.store.notes.items.length)) === s, await toast(page));
    await page.evaluate(async () => { const S = await import('./js/store.js'); for (const n of [...window.__jdm.store.notes.items]) if (n.text.startsWith('채움')) S.removeNote(n.id); window.__jdm.fn.render(); });

    // 예전 판의 창이 첫 장만 다시 저장했을 때
    await page.evaluate((key) => {
      const raw = JSON.parse(localStorage.getItem(key)); raw.memo = { text: '예전 창에서 고친 첫 장', u: Date.now() + 5 };
      localStorage.setItem(key, JSON.stringify({ days: raw.days, memo: raw.memo }));
      window.dispatchEvent(new StorageEvent('storage', { key }));
    }, DATA);
    await page.waitForTimeout(200);
    s = await page.evaluate(() => ({ main: window.__jdm.store.memo.text, notes: window.__jdm.store.notes.items.map((n) => n.text.split('\n')[0]) }));
    check('예전 판의 창이 첫 장을 고쳐 저장해도 받아들이고, 다른 장은 그대로다', s.main === '예전 창에서 고친 첫 장' && s.notes.join() === '설교 메모', JSON.stringify(s));

    // 창 둘
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => problems.push('스크립트 오류(둘째 창): ' + e.message));
    await page2.clock.install({ time: new Date('2026-12-14T10:00:00+09:00') });
    await page2.goto(server.url); await boot(page2);
    await page2.click('#tab-memo'); await page2.waitForTimeout(100);
    if (await page2.evaluate(() => document.getElementById('memo-list-view').hidden)) await page2.click('[data-act="memo-list"]');  // 마지막에 보던 화면(이 브라우저에 기억된 것)으로 열린다
    await page2.click('[data-act="memo-new"]'); await page2.waitForTimeout(100);
    await page2.keyboard.type('둘째 창의 메모'); await page2.waitForTimeout(500);
    await page.waitForTimeout(300);
    s = await page.evaluate(() => { window.__jdm.fn.render(); return [...document.querySelectorAll('.memo-card-title')].map((x) => x.textContent); });
    check('다른 창에서 만든 장이 이 창의 목록에도 합쳐진다', s.includes('둘째 창의 메모') && s.includes('설교 메모'), JSON.stringify(s));
    await page2.close();

    // 백업
    const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('#set-btn'); await page.click('#pop [data-act="backup-save"]'); })()]);
    const backup = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    check('백업 파일에 둘째 장부터의 메모(notes)가 들어간다', backup.notes && backup.notes.items.length === 2 && backup.memo.text === '예전 창에서 고친 첫 장', JSON.stringify(backup.notes && backup.notes.items.map((n) => n.text)));
    const file = path.join(OUT, 'backup-notes.json');
    fs.writeFileSync(file, JSON.stringify({ app: 'jesus-doll-memo', v: 3, days: {}, memo: { text: '', u: 0 }, notes: { items: [{ id: 'fromfile', text: '백업에서 온 메모', c: 1, t: 2 }], del: {}, u: 2 } }));
    await page.click('#set-btn'); await page.waitForTimeout(100);
    await page.setInputFiles('#backup-file', file); await page.waitForTimeout(300);
    s = await page.evaluate(() => window.__jdm.store.notes.items.map((n) => n.text));
    check('백업을 불러오면 그 안의 메모 장이 합쳐진다', s.includes('백업에서 온 메모') && s.length === 3, JSON.stringify(s));
    await ctx.close();
  }

  /* ── 2. FEATURES.memos를 끄면 ── */
  {
    const off = await serve(8163, path.resolve(__dirname, '..'), { 'js/config.js': (t) => t.replace(/memos: true,/, 'memos: false,') });
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('스크립트 오류(끔): ' + e.message));
    await page.goto(off.url); await boot(page);
    await page.click('#tab-memo'); await page.waitForTimeout(100);
    const s = await page.evaluate(() => ({ head: !document.getElementById('memo-head').hidden, list: !document.getElementById('memo-list-view').hidden, note: !document.getElementById('memo-note-view').hidden }));
    check('FEATURES.memos를 끄면 메모 한 장만 보이고 목록으로 가는 버튼이 없다', !s.head && !s.list && s.note, JSON.stringify(s));
    await ctx.close(); await off.close();
  }

  /* ── 3. 계정 저장(Claude 아티팩트판) ── */
  {
    const { makeSingle } = await import(pathToFileURL(path.join(__dirname, '..', 'tools/make-single.mjs')).href);
    const file = path.join(OUT, 'single.html'); fs.writeFileSync(file, makeSingle('artifact'));
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('스크립트 오류(계정 저장): ' + e.message));
    await page.addInitScript(() => {
      const db = window.__db = { sets: [], listener: null };
      const col = { doc: (id) => ({ set: async (body) => { db.sets.push([id, JSON.parse(JSON.stringify(body))]); } }), onSnapshot: (cb) => { db.listener = cb; setTimeout(() => cb({ docs: [], metadata: { fromCache: false } }), 50); } };
      window.claude = { use: async (name) => (name === 'db' ? { collection: () => col } : name === 'user' ? { id: async () => 'u1' } : null) };
    });
    await page.goto(pathToFileURL(file).href); await boot(page);
    await page.waitForFunction(() => window.__jdm.sync.mode === 'synced', null, { timeout: 5000 }).catch(() => {});
    await page.click('#tab-memo'); await typeMemo(page, '첫 장');  // 첫 장이 비어 있으면 '새 메모'는 첫 장을 연다
    await page.click('[data-act="memo-list"]'); await page.click('[data-act="memo-new"]'); await page.waitForTimeout(100);
    await page.keyboard.type('계정에 가는 메모'); await page.waitForTimeout(2500);
    let s = await page.evaluate(() => { const id = window.__jdm.prefs.memoId, last = [...window.__db.sets].reverse().find((x) => x[0] === 'm_' + id); return { id, body: last && last[1] }; });
    check("새 장은 'm_장 id' 문서로 보낸다", s.body && s.body.text === '계정에 가는 메모' && Number.isFinite(s.body.t), JSON.stringify(s));
    const mine = s.id;
    await page.click('[data-act="memo-list"]'); await page.waitForTimeout(100);  // 쓰던 장에서 나온다(쓰는 중이면 손을 멈출 때까지 받기를 미룬다)
    await page.evaluate((id) => {
      window.__db.sets.length = 0;
      window.__db.listener({ docs: [
        { id: 'm_remote1', exists: true, data: () => ({ v: 1, text: '다른 기기의 메모', c: 1, t: Date.now() }) },
        { id: 'm_' + id, exists: true, data: () => ({ v: 1, del: Date.now() + 1000 }) },
      ], metadata: { fromCache: false } });
    }, mine);
    await page.waitForTimeout(300);
    s = await page.evaluate(() => { window.__jdm.fn.render(); return { notes: window.__jdm.store.notes.items.map((n) => n.text), view: window.__jdm.prefs.memoView, cards: [...document.querySelectorAll('.memo-card-title')].map((x) => x.textContent) }; });
    check('다른 기기의 장을 받아 목록에 넣고, 지운 표시를 받으면 그 장을 지운다', s.notes.join() === '다른 기기의 메모' && s.cards.includes('다른 기기의 메모') && !s.cards.includes('계정에 가는 메모'), JSON.stringify(s));
    await ctx.close();
  }

  await browser.close(); await server.close();
  console.log(problems.length ? `\n어긋난 항목 ${problems.length}개\n- ` + problems.join('\n- ') : '\n모두 통과');
  console.log('찍은 화면: ' + OUT);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
