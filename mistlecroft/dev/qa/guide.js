/* node dev/qa/guide.js [--dist dir] [--only layout|flows] [--vp 360x640,375x812,915x412,1280x800] [--calm (reduced motion, layout part)]
   The "Learn the mini-games" guide (src/46_guide.js) in a real browser, local mode only: nothing here touches the network.
   layout: every page and every step of every example at each size. Fails on sideways scrolling, on anything wider than its box,
           on a button of the example outside the screen, and if Watch does not stop at the last step or when the guide closes.
   flows:  opened and closed from the first screen, the lobby, the How to play sheet, practice mode (title → This evening → Mini-games) and the middle of an evening
           with three bots playing on (with a refresh while it is open): the game underneath must go on and be right afterwards.
   Pictures go to $MC_SCRATCH/guide (default: the temp folder). */
const { S, sleep, serve, launch, table, info, DRIVER } = require('../challenges/lib.js'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; }, only = opt('only', '');
const out = path.join(S, 'guide'), fails = [], t0 = Date.now(), log = (...a) => console.log('[' + ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's]', ...a);
const ok = (c, m, x) => { log(c ? 'PASS' : 'FAIL', m, x == null || x === '' ? '' : '(' + x + ')'); if (!c) fails.push(m); };
/* measured inside the page: what sticks out sideways, and whether the example's buttons are on screen */
const MEASURE = () => {
  const g = document.querySelector('.gd'), b = g.querySelector('.gd-body'), W = innerWidth, H = innerHeight, bad = [];
  if (document.documentElement.scrollWidth > W + 1) bad.push('the page scrolls sideways');
  for (const sc of [b, ...g.querySelectorAll('.gd-rules,.gd-stage')]) if (sc.scrollWidth > sc.clientWidth + 1) bad.push((sc.className || 'box') + ' scrolls sideways by ' + (sc.scrollWidth - sc.clientWidth));
  for (const e of g.querySelectorAll('.gd-bar *, .gd-turn *, .gd-page *')) { if (e.offsetParent === null) continue; const r = e.getBoundingClientRect(); if (!r.width) continue; if (r.right > W + 1 || r.left < -1) bad.push((e.className && e.className.baseVal != null ? 'svg' : e.className || e.tagName) + ' leaves the screen sideways'); }
  for (const e of g.querySelectorAll('.gd-pl')) { const r = e.getBoundingClientRect(); for (const c of e.querySelectorAll('.gd-do > *, strong, .gd-who')) { const q = c.getBoundingClientRect(); if (q.width && (q.right > r.right + 1 || q.left < r.left - 1)) bad.push('a row item sticks out of its row: ' + (c.textContent || c.className).slice(0, 30)); } }
  const ctl = g.querySelector('.gd-ctl'); let btn = null;
  if (ctl && ctl.offsetParent !== null) { btn = [...ctl.querySelectorAll('button')].map(x => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= H + 1 && r.left >= 0 && r.right <= W + 1; }); if (btn.includes(false)) bad.push('a button of the example is off the screen'); }
  const st = g.querySelector('.gd-stage'), fr = g.querySelector('.gd-fr');
  return { bad: [...new Set(bad)].slice(0, 6), scrollY: b.scrollHeight - b.clientHeight, stageScroll: st && st.offsetParent !== null ? st.scrollHeight - st.clientHeight : 0, frameH: fr ? Math.round(fr.getBoundingClientRect().height) : 0, ctl: !!btn };
};
(async () => {
  let dist = opt('dist'); const root = path.join(__dirname, '..', '..');
  if (!dist) { dist = path.join(S, 'qa', 'dist'); execFileSync(process.execPath, [path.join(root, 'tools', 'build.js'), '--out', dist, '--art', path.join(root, 'art')]); }
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const srv = await serve(dist), base = 'http://127.0.0.1:' + srv.address().port + '/', errors = [], requests = [];
  const hook = p => { p.on('pageerror', e => errors.push('pageerror ' + (e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console ' + m.text().slice(0, 400)); }); p.on('request', r => { if (p.__watch) requests.push(r.url()); }); };
  const boot = async (ctx, q) => { const p = await ctx.newPage(); hook(p); await p.goto(base + (q || '?local=1')); await p.waitForFunction(() => window.MC_READY); await p.evaluate(() => { try { Audio.set({ mute: true }); } catch (e) {} }); return p; };

  /* ------------------------------------------------------------ layout */
  if (only !== 'flows') for (const vp of opt('vp', '360x640,375x812,915x412,1280x800').split(',')) {
    const { b, ctx } = await launch({ vp, dsf: vp === '1280x800' ? 1 : 2, calm: A.includes('--calm') }), p = await boot(ctx), dir = path.join(out, vp); fs.mkdirSync(dir);
    const ids = await p.evaluate(() => UI.GuideData.games.map(g => [g.id, g.f.length])); let n = 0, worst = 0; const bad = [];
    /* the game's own fonts first: a browser fetches each weight of a font the first time any screen shows it, so they are loaded before counting */
    await p.evaluate(async () => { await Promise.all([...document.fonts].map(f => f.load().catch(() => {}))); await document.fonts.ready; });
    p.__watch = true; const r0 = requests.length;
    for (const id of [null, 'basics']) { await p.evaluate(i => UI.guide.open(i), id); await sleep(350); const m = await p.evaluate(MEASURE); n++; if (m.bad.length) bad.push((id || 'list') + ': ' + m.bad.join('; ')); await p.screenshot({ path: path.join(dir, (id || 'list') + '.png') }); if (m.scrollY > 0) { await p.evaluate(() => { const b = document.querySelector('.gd-body'); b.scrollTop = b.scrollHeight; }); await sleep(120); await p.screenshot({ path: path.join(dir, (id || 'list') + '_end.png') }); } }
    for (const [id, N] of ids) {
      await p.evaluate(i => UI.guide.open(i), id); await sleep(300); let m = await p.evaluate(MEASURE); n++; if (m.bad.length) bad.push(id + ' rules: ' + m.bad.join('; ')); await p.screenshot({ path: path.join(dir, id + '_rules.png') });
      for (let k = 0; k < N; k++) {
        await p.evaluate(([i, k]) => UI.guide.open(i, { tab: 'example', at: k }), [id, k]); await sleep(260); m = await p.evaluate(MEASURE); n++; worst = Math.max(worst, m.frameH);
        if (m.bad.length) bad.push(id + ' step ' + (k + 1) + ': ' + m.bad.join('; ')); if (!m.ctl) bad.push(id + ' step ' + (k + 1) + ': no buttons');
        await p.screenshot({ path: path.join(dir, id + '_' + (k + 1) + '.png') });
      }
    }
    ok(!bad.length, vp + ': ' + n + ' pages and steps, nothing scrolls sideways, nothing sticks out, the buttons are on screen', bad.slice(0, 8).join(' | ')); log('  tallest step ' + worst + ' px at ' + vp);
    ok(requests.length === r0, vp + ': opening every page made no network request', requests.slice(r0, r0 + 3).join(' ')); p.__watch = false;
    /* buttons, keys, swipe, Watch */
    await p.evaluate(() => UI.guide.open('spire', { tab: 'example', at: 0 })); await sleep(200);
    const step = () => p.evaluate(() => document.querySelector('.gd-out').textContent), btn = t => p.locator('.gd-ctl button', { hasText: t });
    await btn('Next').click(); await sleep(120); const a1 = await step(); await btn('Back').click(); await sleep(120); const a2 = await step();
    ok(a1 === 'Step 2 of 4' && a2 === 'Step 1 of 4' && await btn('Back').isDisabled(), vp + ': Next and Back step through, Back is off at the first step', a1 + ' / ' + a2);
    await p.keyboard.press('ArrowRight'); await sleep(120); const a3 = await step(); await p.keyboard.press('ArrowLeft'); await sleep(120);
    ok(a3 === 'Step 2 of 4' && await step() === 'Step 1 of 4', vp + ': the arrow keys step too');
    const box = await p.locator('.gd-stage').boundingBox(), cdp = await ctx.newCDPSession(p), sw = async (x1, x2) => { const y = box.y + Math.min(box.height, 300) / 2; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: (x1 + x2) / 2, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {}); await p.evaluate(([x, y]) => { const s = document.querySelector('.gd-stage'), t = new Touch({ identifier: 1, target: s, clientX: x, clientY: y }); s.dispatchEvent(new TouchEvent('touchend', { changedTouches: [t], bubbles: true })); }, [x2, y]); await sleep(150); };
    await p.evaluate(([x, y]) => { const s = document.querySelector('.gd-stage'), t = new Touch({ identifier: 1, target: s, clientX: x, clientY: y }); s.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], bubbles: true })); }, [box.x + box.width * .8, box.y + 80]);
    await p.evaluate(([x, y]) => { const s = document.querySelector('.gd-stage'), t = new Touch({ identifier: 1, target: s, clientX: x, clientY: y }); s.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true })); }, [box.x + box.width * .2, box.y + 84]); await sleep(150);
    ok(await step() === 'Step 2 of 4', vp + ': a swipe to the left goes to the next step', await step());
    /* Watch: the page's long waits are shortened 40 times for this check only */
    await p.evaluate(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms >= 6000 ? ms / 20 : ms, ...a); UI.guide.open('spire', { tab: 'example', at: 0 }); }); await sleep(150);
    await btn('Watch').click(); const w1 = await p.evaluate(() => document.querySelector('.gd-w').textContent); await sleep(3200);
    const w2 = await p.evaluate(() => [document.querySelector('.gd-out').textContent, document.querySelector('.gd-w').textContent]); await sleep(700); const w3 = await step();
    ok(w1 === 'Pause' && w2[0] === 'Step 4 of 4' && w2[1] === 'Watch again' && w3 === 'Step 4 of 4', vp + ': Watch plays to the last step and stops there', w1 + ' → ' + w2.join(', '));
    await btn('Watch again').click(); const w4 = await step(); await btn('Pause').click(); const w5 = await step(); await sleep(1200);
    ok(w4 === 'Step 1 of 4' && await step() === w5 && await p.evaluate(() => document.querySelector('.gd-w').textContent === 'Watch'), vp + ': Watch again starts from the first step, Pause holds it', w4 + ' / ' + w5);
    await btn('Watch').click(); const w6 = await step(); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await sleep(500);
    const timers = await p.evaluate(() => ({ open: UI.guide.isOpen, left: !!document.querySelector('.gd:not(.out)'), inert: document.getElementById('app').inert }));
    ok(!timers.open && !timers.left && !timers.inert, vp + ': Escape goes back to the list and then closes; the screen underneath answers again');
    await sleep(1500); await p.evaluate(() => UI.guide.open('spire', { tab: 'example' })); await sleep(200); ok(await step() === w6, vp + ': closing during Watch stopped it (the step did not move on behind the closed guide)', w6 + ' / ' + await step()); await p.evaluate(() => UI.guide.close());
    await b.close();
  }

  /* ------------------------------------------------------------ flows */
  if (only !== 'layout') {
    const dir = path.join(out, 'flows'); fs.mkdirSync(dir); let k = 0; const shot = (p, nm) => p.screenshot({ path: path.join(dir, String(++k).padStart(2, '0') + '_' + nm + '.png') }).catch(() => {});
    const gone = p => p.evaluate(() => !UI.guide.isOpen && !document.getElementById('app').inert), openNow = p => p.evaluate(() => UI.guide.isOpen && !!document.querySelector('.gd .gd-page'));
    /* first screen, How to play, lobby */
    { const { b, ctx } = await launch({ vp: '360x640', dsf: 2 }), p = await boot(ctx);
      await p.evaluate(() => { UI.go('gatehouse'); }); await sleep(900); await shot(p, 'gatehouse');
      await p.locator('.learn-row button', { hasText: 'Learn the mini-games' }).click(); await sleep(500); ok(await openNow(p), 'first screen: the link opens the guide'); await shot(p, 'gatehouse_guide');
      await p.locator('.gd-it', { hasText: 'Pantry Raid' }).click(); await sleep(400); await p.locator('.gd-seg button', { hasText: 'An example' }).click(); await sleep(300); await shot(p, 'gatehouse_pantry');
      await p.locator('.gd-bar .icon-btn').first().click(); await sleep(300); ok(await p.evaluate(() => !!document.querySelector('.gd-list')), 'the back arrow returns from a mini-game to the list');
      await p.locator('.gd-bar .icon-btn').last().click(); await sleep(500); ok(await gone(p) && await p.evaluate(() => UI.current === 'gatehouse'), 'closing lands on the first screen again');
      await p.locator('.learn-row button', { hasText: 'How to play' }).click(); await sleep(500); await shot(p, 'howto_sheet'); await p.locator('.sheet button', { hasText: 'Learn the mini-games' }).click(); await sleep(600);
      ok(await openNow(p) && await p.evaluate(() => !document.querySelector('.sheet:not(.out)')), 'How to play: its link opens the guide and the sheet closes'); ok(await p.evaluate(() => !!document.querySelector('.gd-list')), 'it shows the list, because the list was the last page open'); await p.keyboard.press('Escape'); await sleep(400);
      await p.evaluate(() => Net.createRoom('Ava', { avatar: 'fox' })); await sleep(700); await p.evaluate(() => UI.go('lobby')); await sleep(900); await p.evaluate(() => document.querySelector('.learn-row').scrollIntoView()); await sleep(200); await shot(p, 'lobby');
      await p.locator('.learn-row button', { hasText: 'Learn the mini-games' }).click(); await sleep(500); ok(await openNow(p), 'lobby: the link opens the guide'); await shot(p, 'lobby_guide'); await p.locator('.gd-bar .icon-btn').last().click(); await sleep(500); ok(await gone(p) && await p.evaluate(() => UI.current === 'lobby'), 'closing lands in the lobby again');
      await b.close(); }
    /* practice mode: no timers, the bots wait */
    { const { b, ctx } = await launch({ vp: '375x812', dsf: 2 }), p = await boot(ctx, '?practice=1'); await sleep(1500);
      if (!await p.locator('[data-act=begin]').count()) { const t = async sel => { const l = p.locator(sel).first(); if (await l.count()) { await sleep(700); await l.tap().catch(() => {}); await sleep(500); } }; await t('.screen'); if (await p.locator('.input').count()) { await p.locator('.input').first().tap().catch(() => {}); await p.fill('.input', 'Sam'); } await t('text=Continue'); await t('text=Enter the Academy'); await sleep(800); if (!await p.locator('[data-act=begin]').count()) { await p.goto(base + '?practice=1'); await p.waitForFunction(() => window.MC_READY); } }
      await p.locator('[data-act=begin]').waitFor({ timeout: 15000 }); await sleep(900); await p.locator('[data-act=begin]').tap(); await p.waitForFunction(() => Net.state && Net.state.g, null, { timeout: 15000 });
      await p.evaluate(() => { window.__hold = true; }); await p.evaluate(DRIVER, { mode: 'ui', delay: [200, 500], lag: 1300 }); let seen = false;
      for (let i = 0; i < 900 && !seen; i++) { await sleep(200); if (await p.locator('.pr-tip').count()) { await p.evaluate(() => { __D.on = false; }); await sleep(500); await p.locator('[data-act=tip]').tap().catch(() => {}); await sleep(400); await p.evaluate(() => { __D.on = true; }); continue; } seen = await p.evaluate(() => Net.state.phase === 'challenge' && Net.state.step.type === 'brief' && !!document.querySelector('.brief')); }
      await p.evaluate(() => { __D.on = false; }); await sleep(1800); for (let i = 0; i < 4 && await p.locator('.pr-tip').count(); i++) { await p.locator('[data-act=tip]').tap().catch(() => {}); await sleep(900); }
      ok(seen, 'practice: the title card of the first mini-game is reached'); await shot(p, 'practice_titlecard');
      if (seen) { const st = await p.evaluate(() => Net.state.step.id), cur = await p.evaluate(() => Net.state.g.ch.id); await p.locator('.hm').tap(); await sleep(600); await shot(p, 'practice_sheet'); await p.locator('.sheet button', { hasText: 'Mini-games' }).tap(); await sleep(700); await shot(p, 'practice_guide');
        ok(await p.evaluate(c => UI.guide.isOpen && UI.GuideData.games.find(g => g.id === c).n === document.querySelector('.gd-h').textContent, cur), 'practice: title → This evening → Mini-games opens the mini-game about to be played (' + cur + ')'); const turn = await p.evaluate(() => (document.querySelector('.gd-turn') || {}).textContent); ok(/starts when everyone is ready/.test(turn) && !/s left/.test(turn), 'practice: the bar says the game waits, without a countdown', turn);
        await sleep(8000); ok(await p.evaluate(s => Net.state.step.id === s && Net.state.step.type === 'brief', st), 'practice: the game stayed on the title card for 8 s while the guide was open');
        await p.locator('.gd-turn button').tap(); await sleep(500); ok(await gone(p) && await p.evaluate(() => !!document.querySelector('.brief')), 'the bar\'s button closes the guide on the title card'); }
      await b.close(); }
    /* the middle of an evening: three bots keep playing */
    { const G = await table({ srv, n: 4, ui: [], vp: '360x640', dsf: 2, delay: [900, 2200], start: { length: 'short', pace: 'normal', k: { T_RITE: 4000, T_DRAFT: 5000, T_TERM: 3000 } } }), p = G.pages[0]; G.pages.forEach(hook); G.errors.length = 0;
      await p.evaluate(() => { __D.on = false; });                                   // seat 0 is ours: no driver
      const act = () => p.evaluate(() => { const a = Engine.bot(Net.state, Net.me, 'default'); return a ? Net.send(a.kind, a.payload).then(() => true, () => false) : false; });
      const wait = async (f, ms, arg) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(f, arg).catch(() => false)) return true; await sleep(250); } return false; };
      const myTurn = () => { const v = Engine.view(Net.state, Net.me), c = v.choices; return !!c && !c.done && Net.now() >= c.opensAt && !UI.Table.playing && c.type !== 'brief' && c.type !== 'term'; };
      for (let i = 0; i < 60; i++) { if (await p.evaluate(() => Net.state.phase === 'challenge' && Net.state.step.type !== 'brief')) break; await act(); await sleep(700); }
      ok(await wait(myTurn, 40000), 'evening: our seat reaches a choice in the first mini-game'); await sleep(400);
      /* open by the route a player has: the title in the top bar → This evening → Mini-games */
      await p.locator('.hm').click({ timeout: 3000 }).catch(() => {}); await sleep(600); const via = await p.locator('.sheet button', { hasText: 'Mini-games' }).count();
      ok(via > 0, 'evening: "This evening" has a Mini-games button'); await shot(p, 'evening_sheet'); if (via) await p.locator('.sheet button', { hasText: 'Mini-games' }).click(); else await p.evaluate(() => UI.guide.open()); await sleep(600);
      const cur = await p.evaluate(() => Net.state.g.ch.id); ok(await p.evaluate(() => !!document.querySelector('.gd-game')) && await p.evaluate(c => UI.GuideData.games.find(g => g.id === c).n === document.querySelector('.gd-h').textContent, cur), 'it opens on the mini-game being played (' + cur + ')'); await shot(p, 'evening_turn');
      const bar = await p.evaluate(() => { const e = document.querySelector('.gd-turn'); return [e.className, e.textContent]; }); ok(/turn/.test(bar[0]) && /your turn/.test(bar[1]) && /\d+ s left/.test(bar[1]), 'evening: the bar says it is our turn, with the seconds left', bar[1]);
      const seq0 = await p.evaluate(() => { window.__sent = 0; const o = Net.send; Net.send = function () { window.__sent++; return o.apply(this, arguments); }; return Net.state.seq; }); await p.locator('.gd-seg button', { hasText: 'An example' }).click(); await sleep(300); await p.locator('.gd-ctl button', { hasText: 'Next' }).click(); await sleep(1500);
      ok(await p.evaluate(() => window.__sent === 0), 'evening: reading and stepping through the example sent nothing from this phone');
      await p.locator('.gd-turn button').click(); await sleep(500); ok(await gone(p) && await p.evaluate(() => !!document.querySelector('.tb .btn.go')), 'evening: Go closes the guide on our choice, the button is there'); await shot(p, 'evening_back');
      await act(); await sleep(300);
      /* stay in the guide while the game moves on to other steps and to the next phase */
      await p.evaluate(() => UI.guide.open()); await sleep(400); ok(await p.evaluate(() => !!document.querySelector('.gd-game[data-tab=example]')) && await p.evaluate(() => document.querySelector('.gd-out').textContent === 'Step 2 of ' + UI.GuideData.games.find(g => g.id === Net.state.g.ch.id).f.length), 'evening: reopening returns to the same step of the same example');
      /* a reader who does nothing: the step's own timer runs out and the game goes on without them */
      if (await wait(myTurn, 30000)) { const st0 = await p.evaluate(() => Net.state.step.id), hot = await wait(() => /hot/.test(document.querySelector('.gd-turn').className), 60000); if (hot) await shot(p, 'evening_last_seconds'); const moved = await wait(s => Net.state.step.id !== s, 30000, st0);
        ok(hot && moved && await p.evaluate(() => UI.guide.isOpen), 'evening: left alone, the bar turns red for the last 10 s, the step ends by its own timer and the game goes on; the guide stays open'); } else ok(false, 'evening: a second turn came while reading');
      const ph0 = await p.evaluate(() => Net.state.phase + '/' + Net.state.step.id); let chimes = 0, turns = 0, last = '';
      for (let i = 0; i < 160; i++) { await sleep(500); const s = await p.evaluate(() => ({ ph: Net.state.phase, cls: document.querySelector('.gd-turn').className, open: UI.guide.isOpen })); if (!s.open) break; if (/ turn/.test(s.cls) && !/ turn/.test(last)) turns++; last = s.cls; if (s.ph !== 'challenge') break; if (/ turn/.test(s.cls)) { await sleep(1200); await act(); } }
      const ph1 = await p.evaluate(() => Net.state.phase + '/' + Net.state.step.id); ok(ph1 !== ph0 && turns >= 1, 'evening: with the guide open the game went from ' + ph0 + ' to ' + ph1 + ', and the bar announced our turn ' + turns + ' time(s)'); await shot(p, 'evening_later');
      /* refresh with the guide open */
      await p.reload(); await p.waitForFunction(() => window.MC_READY); await p.evaluate(() => { try { Audio.set({ mute: true }); } catch (e) {} }); await sleep(2500);
      ok(await p.evaluate(() => !UI.guide.isOpen && UI.current === 'game' && !!UI.Table.el && !document.getElementById('app').inert), 'evening: after a refresh the guide is closed and the game shows its current screen'); await shot(p, 'evening_refreshed');
      await p.evaluate(DRIVER, { mode: 'bot', delay: [300, 900] }); let done = false; for (let i = 0, was = ''; i < 120 && !done; i++) { await sleep(5000); const q = await p.evaluate(() => Net.state.phase + '/' + (Net.state.step || {}).id + ' seq ' + Net.state.seq); if (q !== was && i % 6 === 0) log('  ' + q); was = q; done = /^over/.test(q); } await sleep(4000);
      const ends = await Promise.all(G.pages.map(q => q.evaluate(() => [Net.state.phase, Net.state.seq, Net.state.winner, Net.state.g.order.map(x => Net.state.g.P[x].glow).join(',')].join('|'))));
      ok(done && new Set(ends).size === 1, 'evening: the game then ran to its end and all four phones agree', ends[0]); await shot(p, 'evening_over');
      await p.evaluate(() => UI.guide.open()); await sleep(500); const ov = await p.evaluate(() => document.querySelector('.gd-turn').textContent); ok(/evening is over/.test(ov), 'after the end the bar says the evening is over', ov); await p.keyboard.press('Escape'); await sleep(200); await p.keyboard.press('Escape'); await sleep(300);
      errors.push(...G.errors); await G.b.close(); }
  }
  ok(!errors.length, 'no errors on any page', [...new Set(errors)].slice(0, 4).join(' | '));
  console.log(fails.length ? 'FAILED: ' + fails.join(' | ') : 'PASSED  pictures in ' + out); srv.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
