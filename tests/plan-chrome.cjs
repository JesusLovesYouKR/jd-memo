// 할 일 분류와 매일 할 일 점검(크롬 엔진). 2026-12-14에 더한 두 기능을 본다.
//   분류: 분류가 없을 때는 아무것도 보이지 않는지. 분류 장에서 만들고(같은 이름은 받지 않음) 이름과 색을 고치고 지우고 되돌리는지.
//         칩 줄이 생기고, 할 일을 고칠 때 분류를 고르면 동그라미가 분류 색을 띠는지(고치는 칸에서 커서가 빠지지 않는지).
//         칩으로 거르면 그 분류만 보이고 진행 표시와 입력 칸의 안내가 따라가며, 그때 적은 것은 그 분류로 들어가는지.
//         지운 분류의 할 일은 색만 빠지고 할 일은 그대로인지. 설정 창의 '분류별로 묶기'와 접기, 다시 열어도 남는지. 지난 할 일 알림의 색.
//   매일 할 일: 처음 열면 '묵상'이 진하게 예로 보이고 '넣기' 한 번에 오늘 목록 맨 위에 ↻와 함께 들어가는지.
//         고른 요일에만 들어가는지, 같은 날 다시 열어도 하나뿐인지, 그날 지운 것은 다시 들어가지 않는지.
//         켜 둔 채 자정이 지나면 새 날에 들어가는지, 지난 날의 매일 할 일은 지난 할 일 알림에 나오지 않는지.
//         고치면 오늘 것이 따라 고쳐지는지(마친 것은 두는지), 지우고 되돌리기, 분류를 고른 매일 할 일.
//   저장: 분류와 매일 할 일은 할 일과 다른 키에 저장되는지. 예전 판의 창이 분류(g)를 빼고 다시 저장해도 분류가 남는지.
//         창 둘 사이에서 합쳐지는지. 같은 매일 할 일이 두 번 들어가도 하나로 합쳐지고 마친 것이 이기는지.
//         백업 파일에 들어가는지, 예전 백업(판 2)도 불러지는지, 예전 판의 저장 내용으로 열어도 깨지지 않는지.
//   넘칠 때: 카테고리가 많아 도구 줄이 넘치면 화살표, 휠, 마우스로 끌기로 옆으로 밀리는지. 고칠 때와 매일 할 일 장의 칩은 다음 줄로 내리는지.
//   계정 저장(Claude 아티팩트판): 'plan' 문서로 보내고, 다른 기기의 것을 받아 합치는지(계정 저장소는 흉내 낸다).
//   AXE를 주면 두 장의 접근성도 본다. 장 화면은 결과 폴더에 찍어 둔다.
//
// 쓰는 법: node tests/plan-chrome.cjs [결과 폴더]
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { serve } = require('./serve.cjs');

const OUT = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'jdm-plan'));
fs.mkdirSync(OUT, { recursive: true });
const DATA = 'jdm:data:v1:local', PLAN = 'jdm:plan:v1:local', UI = 'jdm:ui:v1';
const DAY_CHECK = 20000;  // js/config.js의 TIMING.dayCheck

const problems = [];
const check = (name, ok, detail = '') => { if (!ok) problems.push(name + ' ' + detail); console.log(`${ok ? '통과' : '어긋남'}  ${name}${detail ? '  ' + detail : ''}`); };
const boot = async (page) => { await page.waitForFunction(() => !document.getElementById('desk').hasAttribute('data-boot')); await page.waitForTimeout(250); };
const ls = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), k);
const today = (page) => page.evaluate(() => { const j = window.__jdm; return (j.store.days[j.ui.today] || { items: [] }).items.map((i) => ({ ...i })); });
const rows = (page) => page.evaluate(() => [...document.querySelectorAll('#todo-list .row')].map((r) => ({ id: r.dataset.id, text: r.querySelector('.txt') ? r.querySelector('.txt').firstChild.textContent : '', color: r.dataset.color || '', mark: !!r.querySelector('.rt-mark') })));
const toast = (page) => page.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? document.getElementById('toast-text').textContent : ''; });
const typeIn = async (page, sel, text) => { await page.fill(sel, text); await page.press(sel, 'Enter'); await page.waitForTimeout(120); };
async function axe(page, sel, name) {
  if (!process.env.AXE) return;
  await page.addScriptTag({ path: process.env.AXE });
  const v = await page.evaluate(async (s) => (await window.axe.run(document.querySelector(s), { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id), sel);
  check(`${name}: 접근성 위반 없음`, v.length === 0, v.join(', '));
}

(async () => {
  const server = await serve(8160);
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true });
  const T = async (page) => page.evaluate(async () => { const { TEXT } = await import('./js/text.js'); return JSON.parse(JSON.stringify(TEXT, (k, v) => (typeof v === 'function' ? String(v) : v))); });

  /* ── 1. 분류 ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('스크립트 오류(분류): ' + e.message));
    await page.clock.install({ time: new Date('2026-12-14T09:00:00+09:00') });  // 월요일
    await page.goto(server.url); await boot(page);
    const text = await T(page);

    // 분류가 없을 때
    for (const t of ['주간 보고서 정리', '상세페이지 시안 수정', '장보기']) await typeIn(page, '#todo-input', t);
    let s = await page.evaluate(() => ({ tools: [...document.querySelectorAll('#todo-tools > :not([hidden]), #cat-row > *')].map((b) => b.textContent.trim() || b.className), colors: [...document.querySelectorAll('#todo-list .row[data-color]')].length, prog: [...document.getElementById('todo-prog').children].length }));
    check("분류가 없으면 도구 줄에 '매일 할 일 | ＋ 분류 만들기'만 있고 분류 색은 없다(진행 줄에는 글과 막대만)", s.tools.join() === '매일 할 일,tools-sep,카테고리 만들기,카테고리 만들기' && s.colors === 0 && s.prog === 2, JSON.stringify(s));
    // 고칠 때 '＋ 새 분류'로 그 자리에서 만들기(분류가 없을 때)
    {
      const id = await page.locator('#todo-list .row', { hasText: '장보기' }).getAttribute('data-id');
      const row = page.locator(`#todo-list .row[data-id="${id}"]`);
      await row.locator('.edit').click(); await page.waitForTimeout(100);
      const chips = await row.locator('.edit-cats .cat').allTextContents();
      await row.locator('[data-act="item-cat-new"]').click(); await page.waitForTimeout(100);
      const mid = await page.evaluate(() => ({ focus: document.activeElement.className, editing: !!window.__jdm.ui.editing }));
      await page.keyboard.type('임시'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
      const after = await page.evaluate((i) => { const j = window.__jdm, it = j.store.days[j.ui.today].items.find((x) => x.id === i); return { focus: document.activeElement.className, editing: j.ui.editing === i, cats: j.store.plan.cats.map((c) => c.name), g: !!it.g, color: document.querySelector(`[data-id="${i}"]`).dataset.color || '', pressed: [...document.querySelectorAll(`[data-id="${i}"] [data-act="item-cat"][aria-pressed="true"]`)].map((b) => b.textContent) }; }, id);
      check("분류가 없어도 고칠 때 '＋ 새 분류'가 있고, 누르면 이름 칸이 열린 채 고치기가 이어진다", chips.join() === '새 카테고리' && mid.focus === 'cat-new-input' && mid.editing, JSON.stringify({ chips, mid }));
      check('이름을 적고 Enter면 분류가 생기고 그 할 일에 붙으며, 고치는 칸으로 돌아온다', after.focus === 'txt-edit' && after.editing && after.cats.join() === '임시' && after.g && after.color === 'blue' && after.pressed.join() === '임시', JSON.stringify(after));
      await row.locator('[data-act="item-cat-new"]').click(); await page.waitForTimeout(100);
      await page.keyboard.type('잠깐'); await page.click('#todo-title'); await page.waitForTimeout(200);
      const out = await page.evaluate((i) => { const j = window.__jdm, it = j.store.days[j.ui.today].items.find((x) => x.id === i); return { editing: j.ui.editing, cats: j.store.plan.cats.map((c) => c.name), g: j.store.plan.cats.find((c) => c.id === it.g).name }; }, id);
      check('이름을 적은 채 줄 밖을 누르면 그 분류를 만들어 붙이고 고치기를 마친다', out.editing === null && out.cats.join() === '임시,잠깐' && out.g === '잠깐', JSON.stringify(out));
      // 시험으로 만든 두 분류를 지우고, 할 일의 분류도 뗀다
      await page.evaluate(async (i) => { const S = await import('./js/store.js'), j = window.__jdm; for (const c of [...j.store.plan.cats]) S.removeCat(c.id); S.setItemCat(j.ui.today, i, ''); j.fn.render(); }, id);
      await page.waitForTimeout(100);
    }
    await page.click('#cat-row .new'); await page.waitForTimeout(150);
    check("'＋ 분류 만들기'를 누르면 분류 장이 열린다", await page.evaluate(() => !document.getElementById('cat-sheet').hidden));
    await page.click('[data-act="cat-close"]'); await page.waitForTimeout(150);
    await page.click('#set-btn'); await page.waitForTimeout(100);
    s = await page.evaluate(() => [...document.querySelectorAll('#pop h3')].map((x) => x.textContent));
    check("설정 창에 '할 일 카테고리'가 있다", s.includes('할 일 카테고리'), s.join(', '));
    s = await page.evaluate(() => [document.querySelector('#pop [data-act="cat-open"]'), ...document.querySelectorAll('#cat-row .more')].filter(Boolean).map((b) => b.textContent.trim() || b.getAttribute('aria-label')));
    check("카테고리 장을 여는 버튼은 '카테고리 수정'이라고 쓴다(2026-12-15 의견)", s.length >= 1 && s.every((x) => x === '카테고리 수정'), JSON.stringify(s));

    // 분류 장에서 만들기
    await page.click('#pop [data-act="cat-open"]'); await page.waitForTimeout(150);
    s = await page.evaluate(() => ({ open: !document.getElementById('cat-sheet').hidden, pop: !document.getElementById('pop').hidden, focus: document.activeElement.id, inert: document.getElementById('panel-todo').inert }));
    check('설정 창의 버튼으로 분류 장이 열리고 설정 창은 닫힌다', s.open && !s.pop && s.focus === 'cat-sheet' && s.inert, JSON.stringify(s));
    await page.screenshot({ path: `${OUT}/cats-empty.png` });
    for (const n of ['업무', '팔로우온', '개인']) await typeIn(page, '#cat-input', n);
    await typeIn(page, '#cat-input', '업무');
    s = await page.evaluate(() => ({ n: window.__jdm.store.plan.cats.length, names: window.__jdm.store.plan.cats.map((c) => c.name + ':' + c.color), items: document.querySelectorAll('#cat-list .cat-item').length }));
    check('Enter로 분류를 만들고, 새 분류는 아직 안 쓴 색을 받는다', s.n === 3 && s.items === 3 && s.names.join() === '업무:blue,팔로우온:orange,개인:green', JSON.stringify(s));  // 앞에서 만들고 지운 둘과 겹치지 않게 색은 빈 것부터
    check('같은 이름의 분류는 만들지 않는다', (await toast(page)) === text.cats.same, await toast(page));
    await page.screenshot({ path: `${OUT}/cats-sheet.png` });
    await axe(page, '#cat-sheet', '분류 장');
    // Esc는 위에서부터 하나씩 닫는다: 알림 띠 → 쓰던 칸에서 나오기 → 장
    for (let i = 0; i < 4 && await page.evaluate(() => !document.getElementById('cat-sheet').hidden); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120); }
    s = await page.evaluate(() => ({ open: !document.getElementById('cat-sheet').hidden, focus: document.activeElement.className, chips: [...document.querySelectorAll('#cat-row .cat')].map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')) }));
    check('Esc로 닫으면 칩 줄이 생기고 ＋ 칩으로 돌아온다(전체가 눌린 채)', !s.open && /more/.test(s.focus) && s.chips.join() === '전체*,,업무,팔로우온,개인,', JSON.stringify(s));
    const stored = await page.evaluate(([d, p]) => ({ data: localStorage.getItem(d), plan: JSON.parse(localStorage.getItem(p) || 'null') }), [DATA, PLAN]);
    check('분류는 할 일과 다른 키(jdm:plan:v1:)에 저장된다', stored.plan && stored.plan.cats.length === 3 && !/"plan"|"cats"/.test(stored.data), stored.data.slice(0, 80));

    // 할 일을 고칠 때 분류 고르기
    const pick = async (txt, cat) => {
      const id = await page.locator('#todo-list .row', { hasText: txt }).getAttribute('data-id');
      const row = page.locator(`#todo-list .row[data-id="${id}"]`);
      await row.locator('.edit').click(); await page.waitForTimeout(100);
      await row.locator('[data-act="item-cat"]', { hasText: cat }).click(); await page.waitForTimeout(100);
      const mid = await page.evaluate((i) => { const r = document.querySelector(`[data-id="${i}"]`); return { color: r.dataset.color || '', editing: document.activeElement.classList.contains('txt-edit'), pressed: [...r.querySelectorAll('[data-act="item-cat"]')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent) }; }, id);
      await page.keyboard.press('Enter'); await page.waitForTimeout(150);
      return { id, ...mid };
    };
    const w = await pick('주간 보고서 정리', '업무');
    check('고치는 동안 분류 칩을 누르면 그 자리에서 색이 들고, 고치는 칸에서 커서가 빠지지 않는다', w.color === 'blue' && w.editing && w.pressed.join() === '업무', JSON.stringify(w));
    await pick('상세페이지 시안 수정', '팔로우온');
    let items = await today(page), cats = (await page.evaluate(() => window.__jdm.store.plan.cats.map((c) => c.id)));
    check('고른 분류가 할 일에 저장된다(g)', items.find((i) => i.text === '주간 보고서 정리').g === cats[0] && items.find((i) => i.text === '상세페이지 시안 수정').g === cats[1] && !('g' in items.find((i) => i.text === '장보기')), JSON.stringify(items.map((i) => [i.text, i.g || ''])));
    let r = await rows(page);
    check('분류가 있는 할 일만 동그라미가 분류 색이다', r.map((x) => x.color).join() === 'blue,orange,', JSON.stringify(r));
    s = await page.evaluate(() => [...document.querySelectorAll('#todo-list .row')].map((r) => { const t = r.querySelector('.cat-tag'); return t ? t.textContent : ''; }));
    check("전체를 볼 때 분류가 있는 할 일 글 끝에 분류 이름표가 붙는다(화면 읽기에는 '카테고리 업무')", s.join() === ', 카테고리 업무,, 카테고리 팔로우온,', JSON.stringify(s));
    s = await page.evaluate(() => { const t = document.querySelector('#todo-list .cat-tag'), c = getComputedStyle(t); return { bg: c.backgroundColor, color: c.color, ring: getComputedStyle(t.closest('.row').querySelector('.chk'), '::before').borderTopColor }; });
    check('이름표는 동그라미와 같은 분류 색 계열이다(옅은 바탕, 진한 글자)', s.bg !== s.color && /rgb/.test(s.bg), JSON.stringify(s));

    // 칩으로 거르기
    await page.click('#cat-row [data-g="' + cats[0] + '"]'); await page.waitForTimeout(150);
    s = await page.evaluate(() => ({ rows: [...document.querySelectorAll('#todo-list .row')].length, count: document.getElementById('todo-count').textContent, ph: document.getElementById('todo-input').placeholder, cat: window.__jdm.ui.cat }));
    check('업무 칩을 누르면 업무만 보이고 진행 표시와 안내가 따라간다', s.rows === 1 && s.count === '업무 완료 0 / 1' && s.ph === '업무 할 일을 적어 보세요', JSON.stringify(s));
    check('칩으로 거르는 동안에는 이름표를 붙이지 않는다', (await page.evaluate(() => document.querySelectorAll('#todo-list .cat-tag').length)) === 0);
    await typeIn(page, '#todo-input', '사업계획서 초안');
    items = await today(page);
    check('거르는 동안 적은 할 일은 그 분류로 들어간다', items.find((i) => i.text === '사업계획서 초안').g === cats[0] && (await rows(page)).length === 2);
    await page.locator('#todo-list .row').first().locator('.chk').focus();
    await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(150);
    r = await rows(page);
    check('거르는 동안 Alt+↓로 보이는 것끼리 순서를 바꾼다', r.map((x) => x.text).join() === '사업계획서 초안,주간 보고서 정리', JSON.stringify(r.map((x) => x.text)));
    await page.click('#cat-row [data-g="' + cats[0] + '"]'); await page.waitForTimeout(150);
    s = await page.evaluate(() => ({ cat: window.__jdm.ui.cat, rows: document.querySelectorAll('#todo-list .row').length }));
    check('같은 칩을 다시 누르면 전체로 돌아간다', s.cat === '' && s.rows === 4, JSON.stringify(s));
    await page.screenshot({ path: `${OUT}/cats-list.png` });

    // 분류 장에서 이름, 색, 지우기
    await page.click('#cat-row .more'); await page.waitForTimeout(150);
    await page.fill('#cat-list .cat-item:nth-child(1) .cat-name', '회사'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    // 컬러차트(2026-12-18.3): 색 동그라미를 누르면 그 줄 아래에 차트가 열린다
    await page.click('#cat-list .cat-item:nth-child(1) .cat-swatch'); await page.waitForTimeout(120);
    const chartState = () => page.evaluate(() => { const li = document.querySelector('#cat-list .cat-item:nth-child(1)'), ch = li.querySelector('.cat-chart'), sw = ch ? [...ch.querySelectorAll('.cat-chart-sw')] : [];
      const on = sw.find((b) => b.getAttribute('aria-checked') === 'true');
      return { n: sw.length, blocked: sw.filter((b) => b.disabled).length, also: sw.filter((b) => /\(/.test(b.title)).map((b) => b.title).sort().join(), cur: on ? on.dataset.color : '', exp: li.querySelector('.cat-swatch').getAttribute('aria-expanded'),
        focus: document.activeElement.className, name: window.__jdm.store.plan.cats[0].name, color: window.__jdm.store.plan.cats[0].color, sheet: !document.getElementById('cat-sheet').hidden }; });
    s = await chartState();
    check('이름을 그 자리에서 고치고, 색 동그라미를 누르면 그 줄 아래에 스물네 색의 컬러차트가 열린다(지금 색에 표시, 커서도 차트로)', s.n === 24 && s.cur === 'blue' && s.exp === 'true' && s.focus === 'cat-chart-sw' && s.name === '회사', JSON.stringify(s));
    check('막힌 색이 없고, 다른 카테고리도 쓰는 색은 칸 이름에 그 카테고리를 함께 알린다', s.blocked === 0 && s.also === '연두(개인),주황(팔로우온)', JSON.stringify(s));
    await page.click('#cat-list .cat-chart-sw[data-color="orange"]'); await page.waitForTimeout(120);
    s = await chartState();
    check('다른 카테고리가 쓰는 색도 고를 수 있다(2026-12-23 의견)', s.color === 'orange' && s.n === 0, JSON.stringify(s));
    await page.click('#cat-list .cat-item:nth-child(1) .cat-swatch'); await page.waitForTimeout(120);
    await page.click('#cat-list .cat-chart-sw[data-color="violet"]'); await page.waitForTimeout(150);
    s = await chartState();
    check('차트에서 색을 누르면 바로 그 색이 되고 차트는 닫히며 커서는 색 동그라미로 돌아간다', s.color === 'violet' && s.n === 0 && s.exp === 'false' && s.focus === 'cat-swatch', JSON.stringify(s));
    s = await page.evaluate((g) => [...document.querySelectorAll('#todo-list .row')].filter((r) => r.dataset.color).map((r) => r.dataset.color).join(), cats[0]);
    check('고른 색이 할 일 줄에도 바로 든다', s.includes('violet'), s);
    await page.click('#cat-list .cat-item:nth-child(1) .cat-swatch'); await page.waitForTimeout(100);
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    s = await chartState();
    check('Esc를 누르면 차트만 닫히고 카테고리 장은 남는다', s.n === 0 && s.sheet && s.focus === 'cat-swatch', JSON.stringify(s));
    // 순서 바꾸기(2026-12-18.5): 카테고리 장에서만. 손잡이에서 ↑↓, 손잡이를 끌기
    const order = () => page.evaluate(() => ({ store: window.__jdm.store.plan.cats.map((c) => c.name).join(), sheet: [...document.querySelectorAll('#cat-list .cat-item .cat-name')].map((i) => i.value).join(),
      chips: [...document.querySelectorAll('#cat-row .cat[data-g]')].filter((b) => b.dataset.g).map((b) => b.textContent).join(), focus: document.activeElement.className + ':' + (document.activeElement.closest('.cat-item') || {}).dataset?.id }));
    s = await page.evaluate(() => [...document.querySelectorAll('#cat-list .cat-item')].map((li) => li.firstElementChild.className + '|' + li.firstElementChild.getAttribute('aria-label')).join());
    check('카테고리 장의 줄마다 맨 앞에 순서 손잡이가 있다', s === 'cat-grip|회사 순서 옮기기,cat-grip|팔로우온 순서 옮기기,cat-grip|개인 순서 옮기기', s);
    const id2 = await page.evaluate(() => window.__jdm.store.plan.cats[1].id);
    await page.focus('#cat-list .cat-item:nth-child(2) .cat-grip'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150);
    s = await order();
    check('손잡이에서 ↑를 누르면 한 칸 올라가고, 칩 줄 차례도 따라가며 커서는 그 손잡이에 남는다', s.store === '팔로우온,회사,개인' && s.sheet === s.store && s.chips === s.store && s.focus === 'cat-grip:' + id2, JSON.stringify(s));
    await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
    s = await order();
    check('↓를 누르면 다시 내려간다', s.store === '회사,팔로우온,개인' && s.sheet === s.store, JSON.stringify(s));
    const dragGrip = async (from, toY) => { const b = await page.locator(`#cat-list .cat-item:nth-child(${from}) .cat-grip`).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, toY, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(200); };
    let last = await page.locator('#cat-list .cat-item:nth-child(3)').boundingBox();
    await dragGrip(1, last.y + last.height - 2);
    s = await order();
    check('손잡이를 끌어 맨 아래로 옮기면 그 차례가 된다', s.store === '팔로우온,개인,회사' && s.sheet === s.store && s.chips === s.store, JSON.stringify(s));
    let first = await page.locator('#cat-list .cat-item:nth-child(1)').boundingBox();
    await dragGrip(3, first.y + 2);
    s = await order();
    check('다시 맨 위로 끌어 올리면 처음 차례로 돌아온다', s.store === '회사,팔로우온,개인' && s.sheet === s.store, JSON.stringify(s));
    await page.fill('#cat-list .cat-item:nth-child(2) .cat-name', '회사'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    check('다른 분류와 같은 이름으로는 바꾸지 않는다', (await page.evaluate(() => window.__jdm.store.plan.cats[1].name)) === '팔로우온');
    await page.click('#cat-list .cat-item:nth-child(3) [data-act="cat-del"]'); await page.waitForTimeout(150);
    s = await page.evaluate(() => ({ n: window.__jdm.store.plan.cats.length, toast: document.getElementById('toast-text').textContent }));
    check('지우면 알림 띠에 되돌리기가 뜬다', s.n === 2 && /지웠어요/.test(s.toast), JSON.stringify(s));
    await page.click('#toast-act'); await page.waitForTimeout(150);
    check('되돌리면 분류가 돌아온다', (await page.evaluate(() => window.__jdm.store.plan.cats.map((c) => c.name).join())) === '회사,팔로우온,개인');
    await page.click('#cat-list .cat-item:nth-child(2) [data-act="cat-del"]'); await page.waitForTimeout(150);
    await page.click('[data-act="cat-close"]'); await page.waitForTimeout(150);
    items = await today(page); r = await rows(page);
    const pr = items.find((i) => i.text === '상세페이지 시안 수정');
    check('지운 분류의 할 일은 색만 빠지고 할 일과 적어 둔 분류 id는 그대로다', pr && pr.g === cats[1] && r.find((x) => x.text === '상세페이지 시안 수정').color === '' && r.find((x) => x.text === '주간 보고서 정리').color === 'violet', JSON.stringify(r));

    // 분류별로 묶기
    await page.click('#set-btn'); await page.click('#pop [data-act="group-view"][data-on="1"]'); await page.click('#set-btn'); await page.waitForTimeout(150);
    s = await page.evaluate(() => [...document.querySelectorAll('#todo-list > li')].map((li) => (li.classList.contains('grp') ? '#' + li.querySelector('.grp-btn span:not(.cat-dot):not(.grp-n)').textContent : li.querySelector('.txt').firstChild.textContent)));
    check('묶어 볼 때는 이름표를 붙이지 않는다(제목에 이름이 있다)', (await page.evaluate(() => document.querySelectorAll('#todo-list .cat-tag').length)) === 0);
    check('분류별로 묶으면 분류 장의 차례대로 제목이 붙고 분류 없음은 끝에 온다', s.join() === '#회사,사업계획서 초안,주간 보고서 정리,#카테고리 없음,상세페이지 시안 수정,장보기', s.join());
    await page.click(`.grp-btn[data-g="${cats[0]}"]`); await page.waitForTimeout(150);
    s = await page.evaluate(() => ({ rows: document.querySelectorAll('#todo-list .row').length, exp: document.querySelector('.grp-btn').getAttribute('aria-expanded'), focus: document.activeElement.className }));
    check('제목을 누르면 접히고 제목에 포커스가 남는다', s.rows === 2 && s.exp === 'false' && s.focus === 'grp-btn', JSON.stringify(s));
    await page.screenshot({ path: `${OUT}/cats-group.png` });
    await page.reload(); await boot(page);
    s = await page.evaluate(() => ({ grp: document.querySelectorAll('#todo-list .grp').length, rows: document.querySelectorAll('#todo-list .row').length, cat: window.__jdm.ui.cat }));
    check('다시 열어도 묶어 보기와 접은 것이 남고, 칩은 전체로 돌아온다', s.grp === 2 && s.rows === 2 && s.cat === '', JSON.stringify(s));
    await page.click(`.grp-btn[data-g="${cats[0]}"]`); await page.waitForTimeout(100);
    // 묶음 제목의 ＋로 그 자리에서 더하기(2026-12-18.1)
    s = await page.evaluate(() => [...document.querySelectorAll('#todo-list .grp')].map((g) => [...g.children].map((c) => c.className).join('|')));
    check('묶음 제목마다 이름 바로 뒤에 ＋가 있다', s.length === 2 && s.every((x) => x === 'grp-btn|grp-add|grp-rest'), JSON.stringify(s));
    await page.click(`.grp-btn[data-g="${cats[0]}"]`); await page.waitForTimeout(100);  // 접어 둔 묶음에서도 열리는지 본다
    await page.click(`.grp-add[data-g="${cats[0]}"]`); await page.waitForTimeout(200);
    const adderState = () => page.evaluate(() => { const a = document.activeElement, li = document.querySelector('.grp-adder'), prev = li && li.previousElementSibling, next = li && li.nextElementSibling;
      return { focus: a.classList.contains('grp-input'), ph: a.placeholder || '', val: a.value, open: !!li, g: li ? li.dataset.g : null, prev: prev ? (prev.querySelector('.txt') || prev).textContent.trim().split(',')[0] : '', next: next ? next.className : '', exp: document.querySelector('.grp-btn').getAttribute('aria-expanded') }; });
    s = await adderState();
    check('＋를 누르면 접힌 묶음도 펴지고, 그 묶음 끝에 적는 칸이 열려 커서가 간다', s.focus && s.open && s.g === cats[0] && s.exp === 'true' && s.ph === '회사 할 일을 적어 보세요' && s.next === 'grp', JSON.stringify(s));
    await page.keyboard.type('회의록 정리'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    items = await today(page); s = await adderState();
    check('Enter를 누르면 그 카테고리의 할 일이 되어 칸 바로 위에 들어가고, 칸은 비운 채 열려 있다', items.some((i) => i.text === '회의록 정리' && i.g === cats[0]) && s.focus && s.val === '' && /회의록 정리/.test(s.prev), JSON.stringify({ s, items: items.map((i) => [i.text, i.g || '']) }));
    await page.keyboard.type('다시 그려도'); await page.evaluate(() => window.__jdm.fn.render()); await page.waitForTimeout(100);
    s = await adderState();
    check('적는 중에 목록을 다시 그려도 칸과 적던 글과 커서가 남는다', s.focus && s.val === '다시 그려도', JSON.stringify(s));
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    items = await today(page);
    s = await page.evaluate(() => ({ open: !!document.querySelector('.grp-adder'), focus: document.activeElement.className, g: document.activeElement.dataset.g }));
    check('Esc를 누르면 적던 글을 버리고 닫히며 커서는 그 ＋로 돌아간다', !s.open && s.focus === 'grp-add' && s.g === cats[0] && !items.some((i) => i.text === '다시 그려도'), JSON.stringify(s));
    await page.click('.grp-add[data-g=""]'); await page.waitForTimeout(200);
    s = await adderState();
    check("'카테고리 없음' 묶음의 ＋는 카테고리 없이 더하는 칸을 연다", s.focus && s.g === '' && s.ph === '할 일을 적어 보세요', JSON.stringify(s));
    await page.keyboard.type('우유 사기');
    await page.click('#todo-prog'); await page.waitForTimeout(250);
    items = await today(page);
    s = await page.evaluate(() => !!document.querySelector('.grp-adder'));
    check('칸 밖을 누르면 적어 둔 글을 더하고 닫힌다', !s && items.some((i) => i.text === '우유 사기' && !i.g), JSON.stringify(items.map((i) => [i.text, i.g || ''])));
    await page.click(`.grp-add[data-g="${cats[0]}"]`); await page.waitForTimeout(200);
    await page.keyboard.type('이어서 쓰던 글');
    await page.click('.grp-add[data-g=""]'); await page.waitForTimeout(250);
    items = await today(page); s = await adderState();
    check('적던 중에 다른 묶음의 ＋를 누르면, 적던 글은 원래 카테고리로 들어가고 새 칸이 열린다', items.some((i) => i.text === '이어서 쓰던 글' && i.g === cats[0]) && s.focus && s.g === '', JSON.stringify({ s, items: items.map((i) => [i.text, i.g || '']) }));
    await page.screenshot({ path: `${OUT}/cats-group-add.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    await page.evaluate(async () => { const S = await import('./js/store.js'), j = window.__jdm, k = j.ui.today;
      for (const it of [...j.store.days[k].items]) if (['회의록 정리', '우유 사기', '이어서 쓰던 글'].includes(it.text)) S.removeItem(k, it.id);
      j.fn.render(); });

    // 지난 할 일 알림의 색
    await page.evaluate((g) => { const j = window.__jdm, f = j.fn, k = f.addDays(j.ui.today, -1); f.addItem(k, '어제 못 한 회사 일', null, g); j.prefs.remindedOn = ''; j.ui.remindChecked = ''; f.maybeRemind(); }, cats[0]);
    await page.waitForTimeout(200);
    s = await page.evaluate(() => [...document.querySelectorAll('#remind-list .remind-row')].map((r) => r.dataset.color || ''));
    check('지난 할 일 알림의 줄도 분류 색과 이름표를 띤다', s.join() === 'violet' && (await page.evaluate(() => (document.querySelector('#remind-list .cat-tag') || {}).textContent)) === ', 카테고리 회사', JSON.stringify(s));
    await page.click('#remind [data-act="remind-today"]'); await page.waitForTimeout(200);
    items = await today(page);
    check("'오늘로' 옮겨도 분류가 따라간다", items.some((i) => i.text === '어제 못 한 회사 일' && i.g === cats[0]), JSON.stringify(items.map((i) => [i.text, i.g || ''])));
    // '모두 오늘로'(2026-12-15.1에 고친 오류: 여기서는 분류가 빠졌다). 지금 남아 있는 분류 둘로 본다
    const live = await page.evaluate(() => window.__jdm.store.plan.cats.map((c) => c.id));
    await page.evaluate((cs) => { const j = window.__jdm, f = j.fn, k = f.addDays(j.ui.today, -1), k2 = f.addDays(j.ui.today, -2);
      f.addItem(k, '어제 못 한 일 가', null, cs[0]); f.addItem(k2, '그제 못 한 일 나', null, cs[1]); f.addItem(k, '어제 못 한 일 다'); f.render(); }, live);
    await page.waitForTimeout(700);  // 앞의 알림 장이 닫히기를 기다린다
    await page.click('#carry-btn'); await page.waitForTimeout(300);  // 할 일 탭의 '지난 할 일' 버튼으로 연다
    await page.click('#remind [data-act="remind-all"]'); await page.waitForTimeout(250);
    items = await today(page);
    const gOf = (t) => (items.find((i) => i.text === t) || {}).g || '';
    check("'모두 오늘로' 옮겨도 할 일마다 분류가 따라간다(분류 없는 것은 없는 채로)", live.length >= 2 && gOf('어제 못 한 일 가') === live[0] && gOf('그제 못 한 일 나') === live[1] && items.some((i) => i.text === '어제 못 한 일 다' && !i.g), JSON.stringify(items.map((i) => [i.text, i.g || ''])));
    s = await page.evaluate(() => [...document.querySelectorAll('#todo-list .row')].filter((r) => /못 한 일 [가나]/.test(r.textContent)).map((r) => r.dataset.color || ''));
    check("'모두 오늘로' 옮긴 줄이 분류 색을 띤다", s.length === 2 && s.every(Boolean), JSON.stringify(s));
    await page.click('#toast-act'); await page.waitForTimeout(200);
    s = await page.evaluate((cs) => { const j = window.__jdm, f = j.fn, y = (j.store.days[f.addDays(j.ui.today, -1)] || { items: [] }).items, y2 = (j.store.days[f.addDays(j.ui.today, -2)] || { items: [] }).items;
      return { a: (y.find((i) => i.text === '어제 못 한 일 가') || {}).g, b: (y2.find((i) => i.text === '그제 못 한 일 나') || {}).g, left: (j.store.days[j.ui.today].items).filter((i) => /못 한 일 [가나다]/.test(i.text)).length }; }, live);
    check("'모두 오늘로'를 되돌리면 제 날로 분류째 돌아간다", s.a === live[0] && s.b === live[1] && s.left === 0, JSON.stringify(s));

    // 백업 파일
    const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('#set-btn'); await page.click('#pop [data-act="backup-save"]'); })()]);
    const backup = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    check('백업 파일(판 3)에 분류와 할 일의 분류가 들어간다', backup.v === 3 && backup.plan && backup.plan.cats.length === 2 && Object.values(backup.days).some((d) => d.items.some((i) => i.g === cats[0])), JSON.stringify({ v: backup.v, cats: backup.plan && backup.plan.cats.length }));
    const old = { app: 'jesus-doll-memo', v: 2, days: { '2026-12-01': { items: [{ id: 'old1', text: '예전 백업의 할 일', state: 'done', c: 1, t: 1 }], del: {}, u: 1 } }, memo: { text: '', u: 0 } };
    const oldFile = path.join(OUT, 'old-backup.json'); fs.writeFileSync(oldFile, JSON.stringify(old));
    await page.click('#set-btn'); await page.waitForTimeout(100);
    await page.setInputFiles('#backup-file', oldFile); await page.waitForTimeout(300);
    s = await page.evaluate(() => ({ old: !!window.__jdm.store.days['2026-12-01'], cats: window.__jdm.store.plan.cats.length }));
    check('예전 백업(판 2, 분류 없음)도 불러지고 분류는 그대로다', s.old && s.cats === 2, JSON.stringify(s));

    // 예전 판의 창이 분류를 빼고 다시 저장했을 때(고친 시각은 그대로)
    await page.evaluate((key) => {
      const raw = JSON.parse(localStorage.getItem(key));
      for (const d of Object.values(raw.days)) d.items = d.items.map(({ id, text, state, c, t }) => ({ id, text, state, c, t }));
      localStorage.setItem(key, JSON.stringify(raw));
      window.dispatchEvent(new StorageEvent('storage', { key }));
    }, DATA);
    await page.waitForTimeout(200);
    items = await today(page);
    check('예전 판이 분류(g)를 빼고 저장해도 이 창의 분류가 남는다(고친 시각이 같으면 분류가 적힌 쪽)', items.find((i) => i.text === '주간 보고서 정리').g === cats[0], JSON.stringify(items.map((i) => [i.text, i.g || ''])));
    s = await page.evaluate(() => {
      const f = window.__jdm.fn, a = { items: [{ id: 'x', text: 't', state: 'todo', c: 1, t: 5, g: 'G' }], del: {}, u: 1 }, b = { items: [{ id: 'x', text: 't', state: 'todo', c: 1, t: 5 }], del: {}, u: 1 };
      return [f.mergeDay(a, b).items[0].g, f.mergeDay(b, a).items[0].g];
    });
    check('합칠 때 고친 시각이 같으면 어느 차례로 합쳐도 분류가 적힌 쪽이 남는다', s.join() === 'G,G', JSON.stringify(s));
    await ctx.close();
  }

  /* ── 2. 매일 할 일 ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('스크립트 오류(매일 할 일): ' + e.message));
    await page.clock.install({ time: new Date('2026-12-14T09:00:00+09:00') });  // 월요일
    await page.goto(server.url); await boot(page);
    const text = await T(page);
    await typeIn(page, '#todo-input', '장보기');

    let s = await page.evaluate(() => { const b = document.getElementById('rt-btn'); return { shown: !b.hidden, label: b.textContent.trim() }; });
    check("할 일 탭에 '매일 할 일' 버튼이 있다", s.shown && s.label === '매일 할 일', JSON.stringify(s));
    await page.click('#rt-btn'); await page.waitForTimeout(150);
    s = await page.evaluate(() => { const t = document.querySelector('#rt-body .rt-ex .rt-text'); return { open: !document.getElementById('rt-sheet').hidden, focus: document.activeElement.id, ex: t && t.textContent, weight: t && Number(getComputedStyle(t).fontWeight), when: document.querySelector('#rt-body .rt-when').textContent, days: [...document.querySelectorAll('#rt-days .rt-day')].map((b) => b.getAttribute('aria-pressed')).join(), cats: !document.getElementById('rt-cats').hidden }; });
    check("처음 열면 '묵상'을 진하게 예로 보인다(매일)", s.open && s.focus === 'rt-sheet' && s.ex === '묵상' && s.weight >= 700 && s.when === '매일', JSON.stringify(s));
    const hint = await page.evaluate(() => document.querySelector('#rt-sheet .remind-hint').innerText.split('\n'));
    check("안내는 세 줄: '자동으로' 들어가고, 처음 열 때 들어가며, 요일을 지정할 수 있다", hint.length === 3 && hint[0].includes('자동으로') && hint[2] === '요일을 지정할 수 있어요(매일, 월, 목 등).', JSON.stringify(hint));
    check('요일은 처음에 모두 골라져 있고, 분류가 없으면 분류 칩은 없다', s.days === 'true,true,true,true,true,true,true' && !s.cats, JSON.stringify(s));
    await page.screenshot({ path: `${OUT}/routine-empty.png` });
    await axe(page, '#rt-sheet', '매일 할 일 장(처음)');
    await page.click('[data-act="rt-example"]'); await page.waitForTimeout(150);
    let items = await page.evaluate(() => { const j = window.__jdm; return j.store.days[j.ui.today].items.map((i) => ({ ...i })); });
    s = { routines: await page.evaluate(() => window.__jdm.store.plan.routines.map((r) => r.text)), toast: await toast(page) };
    check("'넣기'를 누르면 매일 할 일이 되고 오늘에도 바로 들어간다", s.routines.join() === '묵상' && items.some((i) => i.text === '묵상' && i.id.startsWith('r:')) && s.toast === text.routine.added, JSON.stringify(s));

    // 수요일에만 들어가는 것
    for (const d of ['일', '월', '화', '목', '금', '토']) await page.click(`#rt-days [aria-label="${d}요일"]`);
    await page.click('#rt-days [aria-label="수요일"]');  // 하나만 남은 것은 끌 수 없다
    s = await page.evaluate(() => [...document.querySelectorAll('#rt-days .rt-day')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent).join());
    check('요일을 고를 수 있고, 마지막 하나는 끌 수 없다', s === '수', s);
    await typeIn(page, '#rt-input', '주간 회의 준비');
    s = { toast: await toast(page), list: await page.evaluate(() => [...document.querySelectorAll('#rt-body .rt-row')].map((r) => r.querySelector('.rt-text').textContent + ':' + r.querySelector('.rt-when').textContent)) };
    check('오늘이 아닌 요일만 고르면 적어 두기만 하고 알린다', s.toast === text.routine.addedLater && s.list.join() === '묵상:매일,주간 회의 준비:수', JSON.stringify(s));
    await page.screenshot({ path: `${OUT}/routine-list.png` });
    await axe(page, '#rt-sheet', '매일 할 일 장');
    for (let i = 0; i < 4 && await page.evaluate(() => !document.getElementById('rt-sheet').hidden); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120); }
    s = await page.evaluate(() => ({ open: !document.getElementById('rt-sheet').hidden, focus: document.activeElement.id }));
    check('Esc로 닫으면 매일 할 일 버튼으로 돌아온다', !s.open && s.focus === 'rt-btn', JSON.stringify(s));
    let r = await rows(page);
    check('오늘 목록 맨 위에 ↻와 함께 들어 있다', r[0].text === '묵상' && r[0].mark && !r[1].mark, JSON.stringify(r));
    await page.screenshot({ path: `${OUT}/routine-today.png` });

    // 다시 열어도 하나, 지운 것은 돌아오지 않는다
    await page.reload(); await boot(page);
    items = await today(page);
    check('같은 날 다시 열어도 하나뿐이다', items.filter((i) => i.text === '묵상').length === 1, JSON.stringify(items.map((i) => i.text)));
    await page.locator('#todo-list .row', { hasText: '묵상' }).locator('.del').click(); await page.waitForTimeout(150);
    await page.reload(); await boot(page);
    items = await today(page);
    check('그날 지운 것은 다시 들어가지 않는다', !items.some((i) => i.text === '묵상'), JSON.stringify(items.map((i) => i.text)));

    // 켜 둔 채 자정이 지나면
    await page.clock.fastForward(15 * 3600 * 1000 + DAY_CHECK + 1000); await page.waitForTimeout(300);  // 화요일
    s = await page.evaluate(() => ({ today: window.__jdm.ui.today, day: window.__jdm.ui.day }));
    items = await today(page);
    check('자정이 지나면 새 날(화)에 매일 할 일이 들어가고, 수요일 것은 들어가지 않는다', s.today === '2026-12-15' && items.map((i) => i.text).join() === '묵상', JSON.stringify([s, items.map((i) => i.text)]));
    await page.clock.fastForward(24 * 3600 * 1000 + DAY_CHECK); await page.waitForTimeout(300);  // 수요일
    items = await today(page);
    s = await page.evaluate(() => ({ overdue: window.__jdm.fn.pastUndone().map(([, i]) => i.text), reminder: window.__jdm.ui.reminder }));
    check('수요일에는 둘 다 들어간다', items.map((i) => i.text).join() === '묵상,주간 회의 준비', JSON.stringify(items.map((i) => i.text)));
    check('어제 하지 못한 매일 할 일은 지난 할 일 알림에 나오지 않는다', !s.overdue.includes('묵상') && s.overdue.join() === '장보기', JSON.stringify(s));
    if (s.reminder) { await page.click('#remind [data-act="remind-close"]'); await page.waitForTimeout(150); }

    // 고치기: 오늘 것이 따라간다. 마친 것은 두고 본다
    await page.locator('#todo-list .row', { hasText: '주간 회의 준비' }).locator('.chk').click(); await page.waitForTimeout(600);
    await page.click('#rt-btn'); await page.waitForTimeout(150);
    await page.click('#rt-body .rt-row:nth-child(1) .rt-text'); await page.waitForTimeout(100);
    s = await page.evaluate(() => ({ v: document.getElementById('rt-input').value, btn: document.getElementById('rt-save').textContent, note: document.getElementById('rt-editing').textContent, editing: !!document.querySelector('#rt-body .rt-row.editing') }));
    check("매일 할 일을 누르면 적는 칸으로 불러와 '고치기'가 된다", s.v === '묵상' && s.btn === '고치기' && /고치는 중/.test(s.note) && s.editing, JSON.stringify(s));
    await typeIn(page, '#rt-input', '말씀 묵상');
    await page.click('#rt-body .rt-row:nth-child(2) .rt-text'); await page.waitForTimeout(100);
    await typeIn(page, '#rt-input', '주간 회의 자료');
    items = await today(page);
    check('고치면 오늘 들어간 것도 따라 고쳐지고, 이미 마친 것은 두고 본다', items.some((i) => i.text === '말씀 묵상') && items.some((i) => i.text === '주간 회의 준비' && i.state === 'done'), JSON.stringify(items.map((i) => [i.text, i.state])));
    await page.click('#rt-body .rt-row:nth-child(1) [data-act="rt-del"]'); await page.waitForTimeout(150);
    s = { n: await page.evaluate(() => window.__jdm.store.plan.routines.length), toast: await toast(page) };
    check('매일 할 일을 지우면 되돌리기가 뜨고, 오늘 것은 남는다', s.n === 1 && s.toast === text.routine.deleted && (await today(page)).some((i) => i.text === '말씀 묵상'), JSON.stringify(s));
    await page.click('#toast-act'); await page.waitForTimeout(150);
    check('되돌리면 다시 돌아온다', (await page.evaluate(() => window.__jdm.store.plan.routines.map((x) => x.text).join())) === '말씀 묵상,주간 회의 자료');
    await page.click('[data-act="rt-close"]'); await page.waitForTimeout(150);

    // 분류를 고른 매일 할 일
    await page.click('#set-btn'); await page.click('#pop [data-act="cat-open"]'); await page.waitForTimeout(100);
    await typeIn(page, '#cat-input', '교회'); await page.click('[data-act="cat-close"]'); await page.waitForTimeout(150);
    await page.click('#rt-btn'); await page.waitForTimeout(150);
    s = await page.evaluate(() => [...document.querySelectorAll('#rt-cats .cat')].map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join());
    check('분류가 있으면 적는 칸 아래에 분류 칩이 나온다(분류 없음이 골라진 채)', s === '카테고리 없음*,교회', s);
    await page.click('#rt-cats .cat:nth-child(2)'); await typeIn(page, '#rt-input', '기도');
    await page.click('[data-act="rt-close"]'); await page.waitForTimeout(150);
    items = await today(page); r = await rows(page);
    const church = await page.evaluate(() => window.__jdm.store.plan.cats[0].id);
    check('분류를 고른 매일 할 일은 그 분류로 들어간다', items.some((i) => i.text === '기도' && i.g === church) && r.find((x) => x.text === '기도').color === 'blue', JSON.stringify(r));

    // 저장 키와 창 둘
    const stored = await page.evaluate(([d, p]) => ({ data: localStorage.getItem(d), plan: JSON.parse(localStorage.getItem(p)) }), [DATA, PLAN]);
    check('매일 할 일은 할 일과 다른 키에 저장된다', stored.plan.routines.length === 3 && !/"routines"/.test(stored.data));
    const page2 = await ctx.newPage();
    page2.on('pageerror', (e) => problems.push('스크립트 오류(둘째 창): ' + e.message));
    await page2.clock.install({ time: new Date('2026-12-16T10:00:00+09:00') });
    await page2.goto(server.url); await boot(page2);
    await page2.click('#rt-btn'); await page2.waitForTimeout(100);
    await typeIn(page2, '#rt-input', '물 한 잔'); await page2.waitForTimeout(400);
    await page.waitForTimeout(400);
    s = await page.evaluate(() => { const j = window.__jdm; j.fn.applyRoutines(); return { routines: j.store.plan.routines.map((x) => x.text), n: j.store.days[j.ui.today].items.filter((i) => i.text === '물 한 잔').length }; });
    check('다른 창에서 적은 매일 할 일이 이 창에도 합쳐지고, 오늘 것은 하나뿐이다', s.routines.includes('물 한 잔') && s.n === 1, JSON.stringify(s));
    await page2.close();
    s = await page.evaluate(() => {
      const f = window.__jdm.fn, fresh = { id: 'r:a:2026-12-16', text: 'x', state: 'todo', c: -100000, t: 1 }, done = { ...fresh, state: 'done', t: 1797000000000 };
      const day = (it) => ({ items: [it], del: {}, u: 1 });
      return { same: f.mergeDay(day(fresh), day({ ...fresh })).items.length, done1: f.mergeDay(day(fresh), day(done)).items[0].state, done2: f.mergeDay(day(done), day(fresh)).items[0].state };
    });
    check('두 기기가 같은 날 같은 매일 할 일을 넣어도 하나로 합쳐지고, 마친 것이 이긴다', s.same === 1 && s.done1 === 'done' && s.done2 === 'done', JSON.stringify(s));
    await ctx.close();
  }

  /* ── 2-1. 2026-12-14.1~.2에서 만든 분류 ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('스크립트 오류(예전 색): ' + e.message));
    await page.addInitScript((key) => {
      if (localStorage.getItem(key)) return;
      const cats = ['blue', 'violet', 'rose', 'green', 'orange', 'brown'].map((color, i) => ({ id: 'c' + i, name: '분류' + i, color, c: i, t: 1 }));
      localStorage.setItem(key, JSON.stringify({ cats, routines: [], del: {}, u: 1 }));
    }, PLAN);
    await page.goto(server.url); await boot(page);
    let s = await page.evaluate(() => window.__jdm.store.plan.cats.map((c) => c.color).join());
    check('예전 판(2026-12-14.1~.2)에서 만든 분류는 색 이름이 그대로다', s === 'blue,violet,rose,green,orange,brown', s);
    s = await page.evaluate(() => [...document.querySelectorAll('#cat-row .cat-dot')].map((d) => getComputedStyle(d).backgroundColor).join(' '));
    check('같은 이름에 새 색이 칠해진다(blue는 하늘색 #1E94CC, rose는 분홍 #D9488C)', s.startsWith('rgb(30, 148, 204) rgb(138, 92, 214) rgb(217, 72, 140)'), s);
    await ctx.close();
  }

  /* ── 2-2. 카테고리가 넘칠 때(2026-12-14.4) ── */
  for (const [w, hgt, label] of [[390, 844, '휴대폰 폭'], [1280, 800, '컴퓨터']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, locale: 'ko-KR' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`스크립트 오류(넘칠 때, ${label}): ` + e.message));
    await page.addInitScript((key) => {
      if (localStorage.getItem(key)) return;
      const names = ['한국어', '지역특화', '센터', '팔로우온', '교회', '개인', '공부', '가족'];
      const colors = ['blue', 'orange', 'green', 'violet', 'rose', 'teal', 'brown', 'olive'];
      localStorage.setItem(key, JSON.stringify({ cats: names.map((name, i) => ({ id: 'c' + i, name, color: colors[i], c: i, t: 1 })), routines: [], del: {}, u: 1 }));
    }, PLAN);
    await page.goto(server.url); await boot(page);
    await typeIn(page, '#todo-input', '단톡 생성 및 공지');
    const st = () => page.evaluate(() => { const t = document.getElementById('todo-tools'); return { left: Math.round(t.scrollLeft), max: t.scrollWidth - t.clientWidth, prev: !document.getElementById('tools-prev').hidden, next: !document.getElementById('tools-next').hidden, cat: window.__jdm.ui.cat }; });
    let s = await st();
    check(`${label}: 도구 줄이 넘치면 뒤쪽 끝에만 화살표가 뜬다`, s.max > 40 && !s.prev && s.next, JSON.stringify(s));
    const box = await page.locator('#todo-tools').boundingBox();
    const midY = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, midY);
    await page.mouse.wheel(0, 200); await page.waitForTimeout(150);
    const a = await st();
    const deskTop = await page.evaluate(() => [document.scrollingElement.scrollTop, document.getElementById('todo-list').scrollTop].join());
    check(`${label}: 도구 줄 위에서 휠을 굴리면 옆으로 밀리고 앞쪽 화살표도 뜬다(목록은 그대로)`, a.left > 0 && a.prev && a.next && deskTop === '0,0', JSON.stringify({ a, deskTop }));
    await page.click('#tools-next'); await page.waitForTimeout(600);
    const b = await st();
    check(`${label}: 뒤쪽 화살표를 누르면 더 밀린다`, b.left > a.left, JSON.stringify(b));
    // 칩 위에서 눌러 끌면 밀리기만 하고 칩은 눌리지 않는다
    const chip = await page.locator('#cat-row .cat[data-g="c4"]').boundingBox();
    const before = (await st()).left;
    await page.mouse.move(chip.x + chip.width / 2, midY); await page.mouse.down();
    await page.mouse.move(chip.x + chip.width / 2 + 60, midY, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(150);
    s = await st();
    check(`${label}: 마우스로 칩을 잡고 끌면 줄이 밀리고 그 칩은 눌리지 않는다`, s.left < before && s.cat === '', JSON.stringify({ before, s }));
    await page.evaluate(() => { document.getElementById('todo-tools').scrollLeft = 99999; }); await page.waitForTimeout(100);
    const end = await st();
    await page.mouse.move(box.x + box.width / 2, midY); await page.mouse.wheel(0, 200); await page.waitForTimeout(150);
    s = await st();
    check(`${label}: 끝까지 밀면 뒤쪽 화살표가 사라지고, 휠은 더 밀지 않는다`, !end.next && end.prev && s.left === end.left, JSON.stringify({ end, s }));
    // 칩을 누르면 거르고, 그 칩이 화살표에 가리지 않게 보인다
    await page.evaluate(() => { document.getElementById('todo-tools').scrollLeft = 0; }); await page.waitForTimeout(100);
    await page.locator('#cat-row .cat[data-g="c3"]').click(); await page.waitForTimeout(250);
    s = await page.evaluate(() => { const t = document.getElementById('todo-tools').getBoundingClientRect(), c = document.querySelector('#cat-row .cat[data-g="c3"]').getBoundingClientRect(); return { cat: window.__jdm.ui.cat, l: Math.round(c.left - t.left), r: Math.round(t.right - c.right) }; });
    check(`${label}: 칩을 누르면 거르고 그 칩이 화살표 자리 밖에 온다`, s.cat === 'c3' && s.l >= 30 && s.r >= 30, JSON.stringify(s));
    await page.locator('#cat-row .cat[data-g="c3"]').click(); await page.waitForTimeout(150);
    // 고칠 때의 칩은 다음 줄로 내려 모두 보인다
    await page.locator('#todo-list .row', { hasText: '단톡' }).locator('[data-act="edit"]').click(); await page.waitForTimeout(200);
    s = await page.evaluate(() => { const e = document.querySelector('#todo-list .edit-cats'), cs = [...e.querySelectorAll('.cat')], r = e.getBoundingClientRect(); return { n: cs.length, over: e.scrollWidth - e.clientWidth, out: cs.filter((c) => { const b = c.getBoundingClientRect(); return b.right > r.right + 0.5 || b.left < r.left - 0.5; }).length, lines: new Set(cs.map((c) => Math.round(c.getBoundingClientRect().top))).size }; });
    check(`${label}: 할 일을 고칠 때 카테고리 칩 ${9}개가 넘치지 않고 모두 보인다`, s.n === 9 && s.over <= 0 && s.out === 0 && (w > 500 || s.lines > 1), JSON.stringify(s));
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    // 매일 할 일 장의 칩도 넘치지 않는다
    await page.click('#rt-btn'); await page.waitForTimeout(200);
    s = await page.evaluate(() => { const e = document.getElementById('rt-cats'); return { shown: !e.hidden, over: e.scrollWidth - e.clientWidth }; });
    check(`${label}: 매일 할 일 장의 카테고리 칩도 넘치지 않는다`, s.shown && s.over <= 0, JSON.stringify(s));
    await page.screenshot({ path: `${OUT}/overflow-${w}.png` });
    await ctx.close();
  }
  {
    // 넘치지 않으면 화살표가 없다
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'ko-KR' });
    const page = await ctx.newPage();
    await page.addInitScript((key) => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ cats: [{ id: 'a', name: '업무', color: 'blue', c: 0, t: 1 }], routines: [], del: {}, u: 1 })); }, PLAN);
    await page.goto(server.url); await boot(page);
    const s = await page.evaluate(() => [document.getElementById('tools-prev').hidden, document.getElementById('tools-next').hidden].join());
    check('도구 줄이 넘치지 않으면 화살표가 없다', s === 'true,true', s);
    // 새 카테고리를 만들기 전에 색 고르기(2026-12-18.3)
    await page.click('#cat-row .more'); await page.waitForTimeout(150);
    let n = await page.evaluate(() => ({ col: document.getElementById('cat-new-color').dataset.color, shown: !document.getElementById('cat-new-color').hidden }));
    await page.click('#cat-new-color'); await page.waitForTimeout(120);
    let c = await page.evaluate(() => { const sw = [...document.querySelectorAll('#cat-new-chart .cat-chart-sw')]; return { n: sw.length, blocked: sw.filter((b) => b.disabled).length, open: !document.getElementById('cat-new-chart').hidden }; });
    check('새 카테고리 칸 앞의 색 동그라미는 받을 색(아직 안 쓴 첫 색)을 보여 주고, 누르면 컬러차트가 열린다', n.shown && n.col === 'orange' && c.open && c.n === 24 && c.blocked === 0, JSON.stringify({ n, c }));
    await page.click('#cat-new-chart .cat-chart-sw[data-color="cobalt"]'); await page.waitForTimeout(100);
    await page.fill('#cat-input', '공부'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    c = await page.evaluate(() => ({ cats: window.__jdm.store.plan.cats.map((x) => x.name + ':' + x.color).join(), next: document.getElementById('cat-new-color').dataset.color, open: !document.getElementById('cat-new-chart').hidden }));
    check('고른 색으로 새 카테고리가 생기고, 다음 칸은 다시 아직 안 쓴 첫 색으로 돌아온다', c.cats === '업무:blue,공부:cobalt' && c.next === 'orange' && !c.open, JSON.stringify(c));
    // 칩 줄의 묶어 보기 버튼(2026-12-18.4)
    for (let i = 0; i < 4 && await page.evaluate(() => !document.getElementById('cat-sheet').hidden); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120); }
    await page.evaluate(() => { const j = window.__jdm, f = j.fn, k = j.ui.today, cs = j.store.plan.cats; f.addItem(k, '보고서', null, cs[0].id); f.addItem(k, '단어 외우기', null, cs[1].id); f.render(); });
    await page.waitForTimeout(150);
    const tg = () => page.evaluate(() => { const b = document.querySelector('#cat-row .grp-toggle'), more = document.querySelector('#cat-row .cat.more'), r = b.getBoundingClientRect(), m = more.getBoundingClientRect();
      return { prev: b.previousElementSibling.textContent, pressed: b.getAttribute('aria-pressed'), label: b.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), mw: Math.round(m.width), mh: Math.round(m.height),
        grp: document.querySelectorAll('#todo-list .grp').length, pref: window.__jdm.prefs.groupView, focus: document.activeElement.classList.contains('grp-toggle') }; });
    let t = await tg();
    check("칩 줄의 '전체' 바로 옆에 묶어 보기 버튼이 있고, ＋ 버튼과 같은 크기다", t.prev === '전체' && t.label === '카테고리별로 묶어 보기' && t.w === t.mw && t.h === t.mh && t.pressed === 'false' && t.grp === 0, JSON.stringify(t));
    await page.click('#cat-row [data-g="' + (await page.evaluate(() => window.__jdm.store.plan.cats[1].id)) + '"]'); await page.waitForTimeout(100);  // 칩으로 거르는 중에 켠다
    await page.click('#cat-row .grp-toggle'); await page.waitForTimeout(150);
    t = await tg();
    check('누르면 카테고리별로 묶이고(거르던 칩은 풀린다) 버튼이 눌린 채가 되며 커서가 남는다', t.pressed === 'true' && t.pref === true && t.grp >= 2 && t.focus && (await page.evaluate(() => window.__jdm.ui.cat)) === '', JSON.stringify(t));
    await page.click('#set-btn'); await page.waitForTimeout(200);
    const radio = await page.evaluate(() => { const b = document.querySelector('#pop [data-act="group-view"][aria-checked="true"]'); return b ? b.dataset.on : null; });
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    check("설정 창의 '카테고리별로 묶기'도 같이 켜져 있다", radio === '1', String(radio));
    await page.click('#cat-row .grp-toggle'); await page.waitForTimeout(150);
    t = await tg();
    check('다시 누르면 한 목록으로 돌아간다', t.pressed === 'false' && t.pref === false && t.grp === 0, JSON.stringify(t));
    // 예전 판 창이 같이 열려 있을 때(2026-12-18.5): 그 창은 새 색(cobalt)을 모르므로 첫 색(blue)으로 바꿔 같은 시각으로 저장한다
    const other = await ctx.newPage();
    await other.goto(server.url + 'manifest.webmanifest');
    await other.evaluate((key) => { const p = JSON.parse(localStorage.getItem(key)); const c = p.cats.find((x) => x.color === 'cobalt'); c.color = 'blue'; localStorage.setItem(key, JSON.stringify(p)); }, PLAN);
    await page.waitForTimeout(900);
    let o = await page.evaluate((key) => ({ mine: window.__jdm.store.plan.cats.map((c) => c.color).join(), stored: JSON.parse(localStorage.getItem(key)).cats.map((c) => c.color).join(), toast: document.getElementById('toast').textContent }), PLAN);
    check('예전 판 창이 새 색을 첫 색으로 바꿔 저장해도, 이 창의 색이 남고 저장된 것도 다시 고른 색이 된다', o.mine === 'blue,cobalt' && o.stored === 'blue,cobalt', JSON.stringify(o));
    check('예전 판 창이 열려 있다고 한 번 알린다', /예전 판이 열린 다른 창/.test(o.toast), o.toast);
    // 다음 판에서 더할 색(이 판이 모르는 이름)도 바꾸지 않고 둔다
    await other.evaluate((key) => { const p = JSON.parse(localStorage.getItem(key)); const c = p.cats[0]; c.color = 'neon'; c.t += 1000; localStorage.setItem(key, JSON.stringify(p)); }, PLAN);
    await page.waitForTimeout(900);
    o = await page.evaluate((key) => ({ mine: window.__jdm.store.plan.cats[0].color, stored: JSON.parse(localStorage.getItem(key)).cats[0].color, chip: document.querySelector('#cat-row .cat[data-g]:not([data-g=""])').dataset.color }), PLAN);
    check('이 판이 모르는 색 이름은 그대로 두고, 화면에는 첫 색으로 칠한다', o.mine === 'neon' && o.stored === 'neon' && o.chip === 'blue', JSON.stringify(o));
    await other.close();
    await ctx.close();
  }

  /* ── 2-3. 컬러차트의 24색을 모두 고를 수 있는지(2026-12-23.1). 카테고리가 가득(8개)일 때 마우스와 손가락으로 하나씩 눌러 본다 ── */
  for (const [label, opt] of [['컴퓨터', { viewport: { width: 1280, height: 800 } }], ['작은 창', { viewport: { width: 384, height: 540 } }], ['휴대폰 손가락', { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }]]) {
    const ctx = await browser.newContext({ ...opt, locale: 'ko-KR' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`스크립트 오류(24색, ${label}): ` + e.message));
    await page.goto(server.url); await boot(page);
    const chart = await page.evaluate(async () => { const S = await import('./js/store.js'), C = await import('./js/cats.js'); ['가', '나', '다', '라', '마', '바', '사', '아'].forEach((n) => S.addCat(n)); window.__jdm.fn.render(); C.openCats(); return [...(await import('./js/config.js')).CAT_CHART]; });
    await page.waitForTimeout(150);
    const bad = [];
    const id = await page.evaluate(() => window.__jdm.store.plan.cats[7].id), item = page.locator(`#cat-list .cat-item[data-id="${id}"]`);
    const press = async (loc) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; if (opt.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); await page.waitForTimeout(30); };
    for (const col of chart) {
      await press(item.locator('.cat-swatch'));
      await press(item.locator(`.cat-chart-sw[data-color="${col}"]`));
      const got = await page.evaluate(({ id, col }) => { const i = document.createElement('i'); i.style.background = `var(--cat-${col})`; document.body.append(i); const want = getComputedStyle(i).backgroundColor; i.remove();
        return { color: window.__jdm.store.plan.cats.find((c) => c.id === id).color, paint: getComputedStyle(document.querySelector(`#cat-list .cat-item[data-id="${id}"] .cat-swatch`), '::before').backgroundColor === want && !/, 0\)$/.test(want) }; }, { id, col });
      if (got.color !== col || !got.paint) bad.push(`${col}:${got.color}:${got.paint}`);
    }
    check(`${label}: 카테고리가 8개여도 24색을 모두 고를 수 있고 고른 색이 칠해진다`, chart.length === 24 && !bad.length, bad.join(' ') || '24색');
    if (!opt.hasTouch) {
      // 마우스를 누르고 떼는 사이에 다른 곳의 소식으로 화면을 다시 그려도 누르기가 사라지지 않는다
      await press(item.locator('.cat-swatch'));
      const sw = item.locator('.cat-chart-sw[data-color="sage"]'); await sw.scrollIntoViewIfNeeded(); const b = await sw.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
      await page.evaluate(() => window.__jdm.fn.render()); await page.mouse.up(); await page.waitForTimeout(80);
      const got = await page.evaluate((id) => window.__jdm.store.plan.cats.find((c) => c.id === id).color, id);
      check(`${label}: 색을 누르는 도중에 화면이 다시 그려져도 그 색이 골라진다`, got === 'sage', got);
    }
    await ctx.close();
  }

  /* ── 3. 예전 판의 저장 내용으로 열기 ── */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.clock.install({ time: new Date('2026-12-14T09:00:00+09:00') });
    await page.addInitScript((key) => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify({ days: { '2026-12-14': { items: [{ id: 'a1', text: '예전 할 일', state: 'todo', c: 1, t: 1 }, { id: 'a2', text: '아주 예전 할 일', done: true, c: 2, t: 2 }], del: {}, u: 2 } }, memo: { text: '메모', u: 1 } }));
    }, DATA);
    await page.goto(server.url); await boot(page);
    const s = await page.evaluate(() => ({ rows: [...document.querySelectorAll('#todo-list .row .txt')].map((t) => t.textContent), chips: [...document.querySelectorAll('#cat-row .cat')].map((b) => b.textContent), rt: !document.getElementById('rt-btn').hidden, plan: window.__jdm.store.plan }));
    check('예전 판의 저장 내용(분류와 매일 할 일 없음)으로 열어도 그대로 보인다', errs.length === 0 && s.rows.join() === '예전 할 일,아주 예전 할 일' && s.chips.join() === '카테고리 만들기' && s.rt && s.plan.cats.length === 0 && s.plan.routines.length === 0, JSON.stringify({ errs, s }));
    await ctx.close();
  }

  /* ── 4. 계정 저장(Claude 아티팩트판): 'plan' 문서 ──
     한 파일로 묶은 판을 열고, Claude 런타임의 계정 저장소를 흉내 낸다. 보낸 문서는 window.__db.sets에 쌓이고,
     window.__db.listener로 다른 기기에서 온 것처럼 문서를 넣는다 */
  {
    const { makeSingle } = await import(require('url').pathToFileURL(path.join(__dirname, '..', 'tools/make-single.mjs')).href);
    const file = path.join(OUT, 'single.html'); fs.writeFileSync(file, makeSingle('artifact'));
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('스크립트 오류(계정 저장): ' + e.message));
    await page.addInitScript(() => {
      const db = window.__db = { sets: [], listener: null };
      const col = {
        doc: (id) => ({ set: async (body) => { db.sets.push([id, JSON.parse(JSON.stringify(body))]); } }),
        onSnapshot: (cb) => { db.listener = cb; setTimeout(() => cb({ docs: [], metadata: { fromCache: false } }), 50); },
      };
      window.claude = { use: async (name) => (name === 'db' ? { collection: () => col } : name === 'user' ? { id: async () => 'u1' } : null) };
    });
    await page.goto(require('url').pathToFileURL(file).href); await boot(page);
    await page.waitForFunction(() => window.__jdm.sync.mode === 'synced', null, { timeout: 5000 }).catch(() => {});
    await page.click('#rt-btn'); await page.waitForTimeout(100);
    await page.click('[data-act="rt-example"]'); await page.click('[data-act="rt-close"]'); await page.waitForTimeout(1500);
    const key = await page.evaluate(() => window.__jdm.ui.today);
    let s = await page.evaluate((k) => { const sets = window.__db.sets, last = (id) => [...sets].reverse().find((x) => x[0] === id); const p = last('plan'), d = last('d_' + k); return { mode: window.__jdm.sync.mode, plan: p && p[1].routines.map((r) => r.text), day: d && d[1].items.filter((i) => i.id.startsWith('r:')).map((i) => [i.text, i.t]) }; }, key);
    check("계정 저장소에 'plan' 문서로 매일 할 일을 보내고, 오늘 들어간 것도 그날 문서로 보낸다", s.mode === 'synced' && s.plan && s.plan.join() === '묵상' && s.day && s.day.join() === '묵상,1', JSON.stringify(s));
    // 다른 기기에서 매일 할 일을 하나 더 적고, 오늘의 묵상을 마쳤다
    await page.evaluate((k) => {
      const j = window.__jdm, plan = JSON.parse(JSON.stringify(j.store.plan)), day = JSON.parse(JSON.stringify(j.store.days[k]));
      plan.routines.push({ id: 'remote1', text: '다른 기기의 매일 할 일', days: [0, 1, 2, 3, 4, 5, 6], g: '', c: 5, t: Date.now() });
      for (const it of day.items) if (it.text === '묵상') { it.state = 'done'; it.t = Date.now(); }
      window.__db.sets.length = 0;
      window.__db.listener({ docs: [{ id: 'plan', exists: true, data: () => plan }, { id: 'd_' + k, exists: true, data: () => day }], metadata: { fromCache: false } });
    }, key);
    await page.waitForTimeout(1500);
    s = await page.evaluate((k) => { const j = window.__jdm; return { routines: j.store.plan.routines.map((r) => r.text), items: j.store.days[k].items.map((i) => [i.text, i.state]), sent: window.__db.sets.map((x) => x[0]) }; }, key);
    check('다른 기기의 매일 할 일을 받아 합치고 오늘에도 넣으며, 그 기기에서 마친 것은 마친 채로 남는다', s.routines.join() === '묵상,다른 기기의 매일 할 일' && s.items.some((i) => i[0] === '묵상' && i[1] === 'done') && s.items.some((i) => i[0] === '다른 기기의 매일 할 일' && i[1] === 'todo'), JSON.stringify(s));
    check('받은 것과 같은 매일 할 일 목록은 되돌려 보내지 않는다', !s.sent.includes('plan'), JSON.stringify(s.sent));
    await ctx.close();
  }

  await browser.close(); await server.close();
  console.log(problems.length ? `\n어긋난 항목 ${problems.length}개\n- ` + problems.join('\n- ') : '\n모두 통과');
  console.log('찍은 화면: ' + OUT);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
