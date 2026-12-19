// Drives the real app in Chromium at phone size. Run: sh food/tests/run.sh
// Needs the playwright-core npm package and a Chromium (CHROMIUM_PATH).
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const assert = require('assert'), path = require('path'), fs = require('fs'), http = require('http');
const root = path.join(__dirname, '..'), shots = process.env.SHOTS;
const { loadBackend } = require('../../fake-google');          /* the real Code.gs of the receipts app, on fake Google services */
const SHEET_URL = 'https://script.google.com/macros/s/TESTDEPLOY/exec';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.gz': 'application/gzip' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
(async () => {
  await new Promise(ok => server.listen(0, ok));
  const url = 'http://localhost:' + server.address().port + '/';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, acceptDownloads: true });
  /* Chrome on Android reads barcodes on the phone (BarcodeDetector); desktop Chromium has no reader, so the test plays it. */
  await ctx.addInitScript(() => { window.BarcodeDetector = class { static async getSupportedFormats() { return ['ean_13', 'upc_a']; }
    async detect() { return window.__barcode ? [{ rawValue: window.__barcode }] : []; } }; });
  let gemini = null;                                                 /* fake Gemini answer, set by the Gemini label test */
  const backend = loadBackend({ props: {}, fetch: (u, p) => gemini ? gemini(u, p) : { code: 500, body: '{"error":{"message":"no fake fetch"}}' } }); backend.gs.setup();
  const book = backend.books[backend.props.SHEET_ID], tab = n => (book.getSheetByName(n) ? book.getSheetByName(n).records() : []);
  let sheetUp = true;
  await ctx.route(SHEET_URL, async route => {
    if (!sheetUp) return route.abort();
    assert.strictEqual(route.request().headers()['content-type'], 'text/plain;charset=utf-8');      // must stay a CORS-simple request
    const out = backend.gs.doPost({ postData: { contents: route.request().postData() } });
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: out.text });
  });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/Estimating resolution|Detected \d+ diacritics/.test(m.text())) errors.push(m.text()); });   // the reader's own chatter is not an error
  const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png'), fullPage: false }); };
  const ok = async sel => { await page.click(sel || '#ok'); await page.waitForSelector('#sheetbg.on', { state: 'detached' }); };
  let n = 0; const step = async (name, fn) => { await fn(); n++; console.log('  ok ' + name); };
  await page.goto(url); await page.waitForSelector('#prev');

  await step('typed entry: 130 g banana', async () => {
    await page.click('#fab'); await page.fill('#q', '130 g banana');
    await page.click('#results li >> nth=0');
    assert.strictEqual(await page.inputValue('#amt'), '130');
    assert.match(await page.textContent('#preview'), /116/);
    await shot('2-amount'); await ok();
    assert.match(await page.textContent('#main'), /Banana, raw/); assert.match(await page.textContent('.big'), /116/);
  });
  await step('counted entry: 2 eggs uses a per-egg measure, not 2 g and not 100', async () => {
    await page.click('#fab'); await page.fill('#q', '2 eggs'); await page.click('#results li >> nth=0');
    assert.strictEqual(await page.inputValue('#amt'), '2');
    assert.match(await page.textContent('#unit option:checked'), /egg/);
    await ok(); assert.match(await page.textContent('#main'), /2 x 1 large egg/);
  });
  await step('label photo is read on the device and saved as a food', async () => {
    await page.click('#fab'); await page.click('#hand');
    await page.setInputFiles('#file', path.join(__dirname, 'label-sample.jpg'));
    await page.waitForFunction(() => /Read \d+ of|No numbers|stopped/.test(document.querySelector('#ocr').textContent), null, { timeout: 120000 });
    console.log('     ' + await page.textContent('#ocr'));
    const got = {}; for (const k of ['kcal', 'fat', 'satfat', 'carbs', 'sugars', 'protein', 'sodium', 'calcium']) got[k] = await page.inputValue('#v_' + k);
    console.log('     ' + JSON.stringify(got) + ' serving ' + await page.inputValue('#serv'));
    assert.strictEqual(got.kcal, '130'); assert.strictEqual(got.protein, '17'); assert.strictEqual(await page.inputValue('#serv'), '175');
    assert.match(await page.textContent('#bypill'), /Source: phone reader \(offline\)/);
    assert.strictEqual(await page.textContent('#src_kcal'), 'read by the phone reader');
    await page.fill('#v_iron', '0.5'); assert.strictEqual(await page.textContent('#src_iron'), 'typed by you');
    await page.fill('#fname', 'Greek yogurt test'); await shot('3-label'); await page.click('#fsave');
    await page.waitForSelector('#amt'); assert.strictEqual(await page.inputValue('#amt'), '1');     // one serving by default
    const saved = await page.evaluate(() => S.foods.find(f => f.name === 'Greek yogurt test').read);
    assert.strictEqual(saved.by, 'phone'); assert.strictEqual(saved.src.kcal, 'phone'); assert.strictEqual(saved.src.iron, 'typed');
    await page.click('[data-frac="0.5"]'); assert.strictEqual(await page.inputValue('#amt'), '0.5'); assert.match(await page.textContent('#preview'), /\b65\b/);
    await page.selectOption('#unit', '-1'); assert.strictEqual(await page.inputValue('#amt'), '87.5');    // switching to grams keeps what was eaten
    assert.match(await page.textContent('#amtLabel'), /How much \(g\)/);
    await page.fill('#amt', '200'); await page.selectOption('#unit', '0'); assert.strictEqual(await page.inputValue('#amt'), '1.14');
    await page.fill('#amt', '1'); await shot('3b-quick');
    await ok(); assert.match(await page.textContent('#main'), /Greek yogurt test/);
    assert.match(await page.textContent('#main'), /come from a package label/);
  });
  await step('same name again updates the food instead of duplicating it', async () => {
    await page.click('nav [data-view=foods]'); await page.click('[data-tab=foods]'); await page.click('#hand');
    await page.fill('#fname', 'greek yogurt TEST'); await page.fill('#serv', '100'); await page.fill('#v_kcal', '60'); await page.click('#fsave'); await page.waitForSelector('#over.on', { state: 'detached' });
    assert.match(await page.textContent('.seg'), /Packaged \(1\)/);
  });
  await step('recipe: ingredients by weight, cooked weight, portion', async () => {
    await page.click('[data-tab=recipes]'); await page.click('#newRecipe'); await page.fill('#rname', 'Test mercimek');
    for (const q of ['1300 g ground beef', '2000 g lentils']) { await page.click('#addIng'); await page.fill('#q', q); await page.click('#results li >> nth=0'); await page.waitForSelector('#rname'); }
    assert.strictEqual(await page.inputValue('[data-amt="0"]'), '1300');
    await page.fill('#batch', '3617'); await page.fill('#portion', '390');
    assert.match(await page.textContent('#overBody'), /9\.27 portions/);
    await shot('4-recipe'); await page.click('#rsave'); await page.waitForSelector('#over.on', { state: 'detached' });
    assert.match(await page.textContent('#main'), /Test mercimek/);
    await page.click('nav [data-view=today]'); await page.click('#fab'); await page.fill('#q', 'mercimek'); await page.click('#results li >> nth=0');
    assert.strictEqual(await page.inputValue('#amt'), '1'); assert.match(await page.textContent('#unit option:checked'), /1 portion/);
    await ok(); assert.match(await page.textContent('#main'), /1 x 1 portion \(390 g\)/);
  });
  await step('recent list adds again in one tap; entries can be edited and deleted', async () => {
    await page.click('#fab'); await page.click('[data-again] >> nth=0'); await page.waitForSelector('#over.on', { state: 'detached' });
    assert.strictEqual(await page.locator('[data-entry]').count(), 5);
    await page.click('[data-entry] >> nth=0'); await page.fill('#amt', '200'); await ok();
    await page.click('[data-entry] >> nth=4'); await ok('#del');
    assert.strictEqual(await page.locator('[data-entry]').count(), 4); await shot('1-today');
    await page.evaluate(() => window.scrollTo(0, 900)); await shot('5-nutrients'); await page.evaluate(() => window.scrollTo(0, 0));
  });
  await step('a link opens the food form already filled, and a recipe link the recipe screen', async () => {
    const block = 'Name: Croissant test\nPer 1 croissant (175 g)\nCalories 760\nFat 49 g\nCarbohydrate 68 g\nProtein 17 g\nSodium 310 mg';
    await page.goto(url + '#food=' + encodeURIComponent(block)); await page.waitForSelector('#fname');
    assert.strictEqual(await page.inputValue('#fname'), 'Croissant test'); assert.strictEqual(await page.inputValue('#serv'), '175');
    assert.strictEqual(await page.inputValue('#v_kcal'), '760'); assert.strictEqual(await page.inputValue('#slabel'), '1 croissant');
    assert.ok(!page.url().includes('#'));
    await page.fill('#ptext', 'Calories 500').catch(() => {}); await page.click('#fsave'); await page.waitForSelector('#over.on', { state: 'detached' });
    assert.match(await page.textContent('#main'), /Croissant test/);
    const rec = '{"name":"Linked recipe","batch_g":1000,"portion_g":250,"items":[{"code":125,"g":500},{"name":"croissant test","g":350}]}';
    await page.goto(url + '#recipe=' + encodeURIComponent(rec)); await page.waitForSelector('#rname');
    assert.strictEqual(await page.inputValue('#rname'), 'Linked recipe'); assert.strictEqual(await page.inputValue('[data-amt="1"]'), '350');
    await page.click('#back'); await page.click('nav [data-view=today]');
  });
  await step('favourites and the list of own recipes and foods: found without remembering a name', async () => {
    await page.click('#fab'); await page.click('[data-addtab=mine]');
    const mine = (await page.textContent('#results .card')).toLowerCase();
    for (const name of ['test mercimek', 'greek yogurt test', 'croissant test']) assert.ok(mine.includes(name), name + ' missing from Mine');
    assert.match(await page.textContent('[data-addtab=fav]'), /\(0\)/);
    await page.click('#results li:has-text("Test mercimek") [data-star]');
    await page.waitForFunction(() => /\(1\)/.test(document.querySelector('[data-addtab=fav]').textContent));
    await page.click('#back'); await page.click('#fab');                      // favourites now open first
    assert.match(await page.textContent('#results .card'), /Test mercimek.*1 x 1 portion \(390 g\)/);
    const before = await page.locator('[data-entry]').count();
    await page.click('#results [data-again] >> nth=0'); await page.waitForSelector('#over.on', { state: 'detached' });
    assert.strictEqual(await page.locator('[data-entry]').count(), before + 1);
    await page.click('[data-entry] >> nth=0'); assert.ok(await page.locator('#favBtn').count() === 1);
    await page.click('#sheetbg', { position: { x: 5, y: 5 } }); await page.waitForSelector('#sheetbg.on', { state: 'detached' });
    await page.click('[data-entry]:has-text("Test mercimek") >> nth=0'); await ok('#del');
  });
  await step('whole package: one tap logs the package, not the label serving', async () => {
    await page.click('nav [data-view=foods]'); await page.click('[data-tab=foods]'); await page.click('[data-food]:has-text("Croissant test")');
    await page.fill('#fpack', '525'); await page.click('#fsave'); await page.waitForSelector('#over.on', { state: 'detached' });
    await page.click('nav [data-view=today]'); const before = await page.locator('[data-entry]').count();
    await page.click('#fab'); await page.fill('#q', 'croissant test'); await page.click('#results li >> nth=0');
    await page.click('#chips button:has-text("Whole package")'); assert.match(await page.textContent('#preview'), /2280/);
    await ok(); assert.match(await page.textContent('#main'), /1 x whole package \(525 g\)/);
    await page.click('[data-entry]:has-text("whole package")'); assert.match(await page.textContent('#unit option:checked'), /whole package/); await ok('#del');
    assert.strictEqual(await page.locator('[data-entry]').count(), before);
  });
  let backup;
  await step('spreadsheet and backup files download; data survives a reload', async () => {
    await page.click('nav [data-view=more]'); await shot('6-more');
    let [d] = await Promise.all([page.waitForEvent('download'), page.click('#xlsx')]);
    const x = await d.path(); assert.ok(fs.statSync(x).size > 3000); if (process.env.KEEP) fs.copyFileSync(x, path.join(process.env.KEEP, 'export.xlsx'));
    [d] = await Promise.all([page.waitForEvent('download'), page.click('#backup')]); backup = path.join(require('os').tmpdir(), 'foodlog-backup-test.json'); await d.saveAs(backup);
    await page.reload(); await page.waitForSelector('#prev'); assert.strictEqual(await page.locator('[data-entry]').count(), 4);
  });
  await step('a backup restores everything into an empty app', async () => {
    await page.evaluate(() => new Promise(ok => { indexedDB.databases().then(async () => { const r = indexedDB.open('foodlog'); r.onsuccess = () => { const tx = r.result.transaction(['foods', 'recipes', 'log', 'kv'], 'readwrite'); for (const s of ['foods', 'recipes', 'log', 'kv']) tx.objectStore(s).clear(); tx.oncomplete = ok; }; }); }));
    await page.reload(); await page.waitForSelector('#prev'); assert.strictEqual(await page.locator('[data-entry]').count(), 0);
    await page.click('nav [data-view=more]'); await page.setInputFiles('#rfile', backup); await page.waitForFunction(() => /4 entries/.test(document.querySelector('#main').textContent));
    await page.setInputFiles('#rfile', path.join(__dirname, 'app.test.js')); await page.waitForFunction(() => /Not restored/.test(document.querySelector('#toast').textContent));
    await page.click('nav [data-view=today]'); assert.strictEqual(await page.locator('[data-entry]').count(), 4);
  });
  await step('kitchen measures: 2 tbsp of oil is weighed through its density, 2 slices picks the slice', async () => {
    await page.click('#fab'); await page.fill('#q', '2 tbsp olive oil'); await page.click('#results li:has-text("olive")');
    assert.strictEqual(await page.inputValue('#amt'), '27.4'); assert.match(await page.textContent('#conv'), /30 ml is about 27.4 g/);
    await shot('7-tbsp'); await page.click('#sheetbg', { position: { x: 5, y: 5 } });
    await page.fill('#q', '2 slices white bread'); await page.click('#results li >> nth=0');
    assert.strictEqual(await page.inputValue('#amt'), '2'); assert.match(await page.textContent('#unit option:checked'), /1 slice/);
    await page.click('#sheetbg', { position: { x: 5, y: 5 } }); await page.click('#back');
  });
  await step('copy a day to today, and log one past entry again today', async () => {
    const today = await page.locator('[data-entry]').count();
    await page.click('#prev'); assert.strictEqual(await page.locator('#copyDay').count(), 0);
    await page.click('#fab'); await page.fill('#q', '2 eggs'); await page.click('#results li >> nth=0'); await ok();
    assert.match(await page.textContent('h1'), /Yesterday/);
    await page.click('#fab'); await page.fill('#q', '130 g banana'); await page.click('#results li >> nth=0'); await ok();
    assert.match(await page.textContent('#copyDay'), /Copy this day to today.*2 items/); await shot('8-copy');
    await page.click('#copyDay'); await page.waitForFunction(() => document.querySelector('h1').textContent === 'Today');
    assert.strictEqual(await page.locator('[data-entry]').count(), today + 2);
    await page.click('#prev'); await page.click('[data-entry]:has-text("Egg")'); await ok('#again');
    assert.match(await page.textContent('h1'), /Today/); assert.strictEqual(await page.locator('[data-entry]').count(), today + 3);
    assert.match(await page.textContent('.card'), /7-day average: <?b?>?\d+|7-day average: \d+/);
    /* An empty today offers the last day that has entries. */
    await page.evaluate(() => { S.today = F.addDays(S.today, 1); S.date = S.today; render(); });
    assert.match(await page.textContent('#copyDay'), /Copy .*items/);
    await page.evaluate(() => { S.today = F.addDays(S.today, -1); S.date = S.today; render(); });
  });
  await step('an app left open overnight moves to the new day by itself', async () => {
    await page.evaluate(() => { S.today = F.addDays(S.today, -1); S.date = S.today; render(); });
    assert.strictEqual(await page.textContent('h1'), 'Yesterday');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    assert.strictEqual(await page.textContent('h1'), 'Today');
  });
  await step('barcode: an unknown one opens a new food with it, a known one goes straight to the amount', async () => {
    await page.evaluate(() => { window.__barcode = '0060383035527'; });
    await page.click('#fab'); await page.setInputFiles('#bfile', path.join(__dirname, 'label-sample.jpg'));
    await page.waitForSelector('#fcode'); assert.strictEqual(await page.inputValue('#fcode'), '60383035527');
    await page.fill('#fname', 'Barcode test'); await page.fill('#serv', '100'); await page.fill('#v_kcal', '200'); await page.fill('#v_protein', '10');
    await shot('9-barcode-form'); await page.click('#fsave'); await page.waitForSelector('#amt'); await ok();
    await page.evaluate(() => { window.__barcode = '060383035527'; });                    // same product, printed as 12 digits
    await page.click('#fab'); await page.setInputFiles('#bfile', path.join(__dirname, 'label-sample.jpg'));
    await page.waitForSelector('#amt'); assert.match(await page.textContent('#sheet h1'), /Barcode test/);
    await page.click('#sheetbg', { position: { x: 5, y: 5 } });
    await page.fill('#q', '60383035527'); assert.match(await page.textContent('#results'), /Barcode test/);      // typing the digits finds it too
    await page.click('#back');
    await page.evaluate(() => { window.__barcode = ''; });
    await page.click('#fab'); await page.setInputFiles('#bfile', path.join(__dirname, 'label-sample.jpg'));
    await page.waitForFunction(() => /No barcode found/.test(document.querySelector('#toast').textContent)); await page.click('#back');
  });
  await step('editing a diary line keeps the values it was logged with, even after the food changed', async () => {
    await page.click('nav [data-view=foods]'); await page.click('[data-tab=foods]'); await page.click('[data-food]:has-text("Barcode test")');
    await page.fill('#v_kcal', '400'); await page.click('#fsave'); await page.waitForSelector('#over.on', { state: 'detached' });
    assert.match(await page.textContent('[data-tab=foods]'), /Packaged \(3\)/);             // same barcode and name: updated, not duplicated
    await page.click('nav [data-view=today]'); await page.click('[data-entry]:has-text("Barcode test")');
    await page.fill('#amt', '2'); assert.match(await page.textContent('#preview'), /^\s*400/);
    await page.click('#sheetbg', { position: { x: 5, y: 5 } });
  });
  await step('restoring an old backup never erases newer entries', async () => {
    const before = await page.locator('[data-entry]').count();
    await page.click('nav [data-view=more]'); await page.setInputFiles('#rfile', backup);
    await page.waitForFunction(() => /Restored\. 0 entries added/.test(document.querySelector('#toast').textContent));
    await page.click('nav [data-view=today]'); assert.strictEqual(await page.locator('[data-entry]').count(), before);
    await shot('1b-today');
  });
  await step('changing calories moves fat and carbs with it', async () => {
    await page.click('nav [data-view=more]');
    assert.strictEqual(await page.inputValue('[data-target=carbs]'), '223');
    await page.fill('[data-target=kcal]', '2300'); await page.press('[data-target=kcal]', 'Tab');
    await page.waitForFunction(() => document.querySelector('[data-target=carbs]').value === '273');
    assert.strictEqual(await page.inputValue('[data-target=fat]'), '81');
    await page.fill('[data-target=fat]', '75'); await page.press('[data-target=fat]', 'Tab');
    await page.waitForFunction(() => document.querySelector('[data-target=carbs]').value === '286');
    await page.fill('[data-target=kcal]', '2000'); await page.press('[data-target=kcal]', 'Tab');
    await page.waitForFunction(() => document.querySelector('[data-target=fat]').value === '65');
    await shot('5-targets');
    await page.click('nav [data-view=today]'); assert.match(await page.textContent('#main'), /\/ 2000 kcal/);
  });
  await step('sheet: connects with the receipts app link and sends the diary, recipes and foods', async () => {
    const entries = await page.evaluate(() => S.log.length), recipes = await page.evaluate(() => S.recipes.length);
    await page.click('nav [data-view=more]');
    const link = 'https://armanaksoy.github.io/kitchen-app/#c=' + Buffer.from(JSON.stringify({ u: SHEET_URL, t: backend.props.TOKEN, s: 1 })).toString('base64url');
    await page.fill('#connText', link); await page.click('#connGo');
    await page.waitForSelector('#syncGo'); await page.evaluate(() => syncing);
    await page.waitForFunction(() => !syncing && S.kv.syncInfo);
    assert.strictEqual(tab('Food diary').length, entries); assert.strictEqual(tab('Food recipes').length, recipes);
    assert.ok(tab('Food packaged').length >= 1);
    assert.strictEqual(typeof tab('Food diary')[0].date, 'string');                     // dates stay text in the sheet
    await shot('6-sheet');
  });
  await step('sheet: inbox rows become foods, recipes and diary lines; a bad row is put back with an error', async () => {
    const before = await page.evaluate(() => S.log.length);
    backend.call({ token: backend.props.TOKEN, action: 'append', tab: 'Food inbox', rows: [
      { id: 'c1', kind: 'log', data: '400 g Sheet chili', date: '2026-11-29', time: '19:30' },
      { id: 'c2', kind: 'recipe', data: JSON.stringify({ name: 'Sheet chili', batch_g: 4000, portion_g: 400, items: [{ code: 2683, g: 1000 }, { name: 'banana', g: 500 }] }) },
      { id: 'c3', kind: 'food', data: 'Name: Croissant sheet\nPer 1 croissant (80 g)\nCalories 340\nFat 19 g\nCarbohydrate 37 g\nProtein 6 g\nSodium 310 mg' },
      { id: 'c4', kind: 'log', data: '1 Croissant sheet' },
      { id: 'c5', kind: 'log', data: '100 g zzqqxx nothing' }] });
    await page.evaluate(() => syncNow(true));
    assert.strictEqual(await page.evaluate(() => S.log.length), before + 2);
    const chili = await page.evaluate(() => S.log.find(e => e.name === 'Sheet chili'));
    assert.strictEqual(chili.date, '2026-11-29'); assert.strictEqual(chili.time, '19:30'); assert.strictEqual(chili.amount, 400);
    const croissant = await page.evaluate(() => S.log.find(e => e.name === 'Croissant sheet'));
    assert.strictEqual(croissant.amount, 80); assert.strictEqual(Math.round(croissant.nut.kcal), 340);           // "1" = one serving, never 1 g
    const inbox = tab('Food inbox');
    assert.strictEqual(inbox.length, 1); assert.strictEqual(inbox[0].id, 'c5'); assert.match(inbox[0].error, /no food matches/);
    assert.ok(tab('Food diary').some(r => r.food === 'Sheet chili' && r.date === '2026-11-29'));                 // and it is copied back to the diary tab
    assert.ok(tab('Food recipes').some(r => r.name === 'Sheet chili' && r.portions === 10));
    await page.evaluate(() => syncNow(false));
    assert.strictEqual(await page.evaluate(() => S.log.length), before + 2);                                     // taken in once, never twice
    await page.click('nav [data-view=more]'); assert.match(await page.textContent('#syncLine'), /1 inbox row could not be used/);
  });
  await step('sheet: edits and deletions on the phone reach the sheet; a delete row in the inbox works too', async () => {
    const id = await page.evaluate(() => S.log.find(e => e.name === 'Croissant sheet').id);
    await page.click('nav [data-view=today]'); await page.evaluate(() => { S.date = '2026-11-29'; render(); });
    await page.click('[data-entry]:has-text("Sheet chili")'); await page.click('#del'); await page.waitForSelector('#sheetbg.on', { state: 'detached' });
    await page.evaluate(() => syncNow(false));
    assert.ok(!tab('Food diary').some(r => r.food === 'Sheet chili'));
    backend.call({ token: backend.props.TOKEN, action: 'append', tab: 'Food inbox', rows: [{ id: 'c6', kind: 'delete', data: id }] });
    await page.evaluate(() => syncNow(false));
    assert.ok(!(await page.evaluate(i => S.log.some(e => e.id === i), id))); assert.ok(!tab('Food diary').some(r => r.id === id));
    await page.evaluate(() => { S.date = S.today; render(); });
  });
  await step('sheet: rows added, edited or deleted in the Food diary tab change the phone; the sheet wins', async () => {
    const token = backend.props.TOKEN, diary = () => book.getSheetByName('Food diary');
    const setCell = (id, col, v) => { const sh = diary(), hd = sh.cells[0], r = sh.cells.findIndex((row, i) => i > 0 && String(row[hd.indexOf('id')]) === id); assert.ok(r > 0); sh.cells[r][hd.indexOf(col)] = v; };
    const get = id => page.evaluate(i => S.log.find(e => e.id === i), id), rows = id => tab('Food diary').filter(r => r.id === id);
    const before = await page.evaluate(() => S.log.length);
    backend.call({ token, action: 'append', tab: 'Food diary', rows: [
      { id: 'claude-1', date: '2026-12-01', time: '12:30', food: 'banana', amount: 130, unit: 'g' },
      { id: 'claude-2', date: '2026-12-01', food: '2 eggs' },
      { id: 'claude-3', date: '2026-12-01', food: 'zzqqxx nothing', amount: 100, unit: 'g' },
      { food: 'a row with no id', amount: 10 }] });
    await page.evaluate(() => syncNow(true));
    assert.strictEqual(await page.evaluate(() => S.log.length), before + 2);
    const banana = await get('claude-1');
    assert.strictEqual(banana.date, '2026-12-01'); assert.strictEqual(banana.time, '12:30'); assert.strictEqual(banana.amount, 130); assert.ok(banana.nut.kcal > 100 && banana.nut.kcal < 130);
    assert.ok((await get('claude-2')).amount > 60);                                                              // "2 eggs" is two eggs, not 2 g
    assert.strictEqual(rows('claude-1').length, 1); assert.ok(rows('claude-1')[0].kcal_kcal > 100);               // the row is rewritten once, values filled in
    assert.match(rows('claude-3')[0].error, /no food matches/);
    await page.click('nav [data-view=more]'); assert.match(await page.textContent('#syncLine'), /2 Food diary rows could not be used/);
    // edited on both sides: the sheet wins
    await page.evaluate(async () => { const o = S.log.find(x => x.id === 'claude-1'), e = Object.assign({}, o, { amount: 150, qty: 150, nut: F.scale(o.nut, 150 / o.amount * 100) }); await dbWrite([['log', 'put', e]], true); S.log = S.log.filter(x => x.id !== e.id).concat([e]); });
    setCell('claude-1', 'amount', 200); setCell('claude-1', 'time', '08:15');
    backend.call({ token, action: 'remove', tab: 'Food diary', column: 'id', value: 'claude-2' });               // deleted in the sheet
    setCell('claude-3', 'food', 'apple'); setCell('claude-3', 'error', '');                                     // fixed, error cleared
    await page.evaluate(() => syncNow(false));
    const b2 = await get('claude-1');
    assert.strictEqual(b2.amount, 200); assert.strictEqual(b2.time, '08:15'); assert.ok(Math.abs(b2.nut.kcal - banana.nut.kcal * 200 / 130) < 0.01);
    assert.strictEqual(rows('claude-1').length, 1); assert.strictEqual(rows('claude-1')[0].amount, 200);
    assert.strictEqual(await get('claude-2'), undefined);
    assert.ok((await get('claude-3')).nut.kcal > 0); assert.strictEqual(rows('claude-3')[0].error, '');
    // a change made only on the phone is not undone by the sheet
    await page.evaluate(async () => { const e = Object.assign({}, S.log.find(x => x.id === 'claude-3'), { time: '21:00' }); await dbWrite([['log', 'put', e]], true); S.log = S.log.filter(x => x.id !== e.id).concat([e]); });
    await page.evaluate(() => syncNow(false));
    assert.strictEqual((await get('claude-3')).time, '21:00'); assert.strictEqual(rows('claude-3')[0].time, '21:00');
    // an inbox delete row works with an id the sheet gave
    backend.call({ token, action: 'append', tab: 'Food inbox', rows: [{ id: 'c7', kind: 'delete', data: 'claude-3' }] });
    await page.evaluate(() => syncNow(false));
    assert.strictEqual(await get('claude-3'), undefined); assert.strictEqual(rows('claude-3').length, 0);
    backend.call({ token, action: 'remove', tab: 'Food diary', column: 'food', value: 'a row with no id' });
    await page.click('nav [data-view=today]'); await page.evaluate(() => { S.date = '2026-12-01'; render(); }); await shot('7-from-sheet');
    await page.evaluate(() => { S.date = S.today; render(); });
  });
  await step('sheet connected: a label photo is read by Gemini first, matched to a known food, the rest estimated', async () => {
    let sent = null;
    backend.props.GEMINI_API_KEY = 'test-key';
    gemini = (u, p) => { sent = JSON.parse(p.payload); return { code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify({
      name: 'Yogourt grec', barcode: '', serving: 175, unit: 'g', serving_label: '3/4 cup', package: 650,
      printed: { kcal: 130, protein: 17, carbs: 9 }, match: 'greek yogurt TEST', estimated: { iron: 0.1, kcal: 999 } }) }] } }] } }; };
    await page.click('nav [data-view=foods]'); await page.click('[data-tab=foods]'); await page.click('#hand');
    await page.setInputFiles('#file', path.join(__dirname, 'label-sample.jpg'));
    await page.waitForFunction(() => /Gemini (read|found|could)/.test(document.querySelector('#ocr').textContent));
    assert.ok(sent.contents[0].parts[0].inline_data.data.length > 1000);                       // the photo went, in colour JPEG
    assert.match(sent.contents[0].parts[1].text, /"greek yogurt TEST"/);                         // with his own food names
    assert.strictEqual(sent.generationConfig.responseMimeType, 'application/json');
    assert.match(sent.contents[0].parts[1].text, /MATCH/);
    assert.strictEqual(await page.inputValue('#v_kcal'), '130'); assert.strictEqual(await page.inputValue('#v_iron'), '0.1');
    assert.ok(await page.$eval('#box_iron', e => e.classList.contains('flag'))); assert.ok(!await page.$eval('#box_kcal', e => e.classList.contains('flag')));
    assert.strictEqual(await page.inputValue('#fname'), 'greek yogurt TEST');
    assert.match(await page.textContent('#ocr'), /read 3 values[\s\S]*estimated/);
    assert.match(await page.textContent('#bypill'), /Source: Gemini \(gemini-flash-latest\)/);
    assert.strictEqual(await page.textContent('#src_kcal'), 'read from the label by Gemini');
    assert.strictEqual(await page.textContent('#src_iron'), 'estimated by Gemini');
    await shot('7-gemini');
    // Gemini failing falls back to the reader on the phone, with the reason shown
    gemini = () => ({ code: 400, body: { error: { message: 'API key not valid' } } });
    await page.setInputFiles('#file', path.join(__dirname, 'label-sample.jpg'));
    await page.waitForFunction(() => /Read \d+ of|No numbers|stopped/.test(document.querySelector('#ocr').textContent), null, { timeout: 120000 });
    assert.match(await page.textContent('#ocr'), /Gemini could not read it \(Gemini API error 400: API key not valid\)/);
    assert.strictEqual(await page.inputValue('#v_kcal'), '130');
    assert.match(await page.textContent('#bypill'), /phone reader/); assert.strictEqual(await page.textContent('#src_kcal'), 'read by the phone reader');
    // a Gemini read is saved with its sources, shown in the list and on reopening, and sent to the sheet
    gemini = () => ({ code: 200, body: { candidates: [{ content: { parts: [{ text: JSON.stringify({ name: 'Gemini bar', serving: 40, unit: 'g',
      printed: { kcal: 190, protein: 10 }, match: null, estimated: { fibre: 3 } }) }] } }] } });
    await page.setInputFiles('#file', path.join(__dirname, 'label-sample.jpg'));
    await page.waitForFunction(() => /Gemini (read|found|could)/.test(document.querySelector('#ocr').textContent));
    await page.fill('#fname', 'Gemini bar'); await page.click('#fsave'); await page.waitForSelector('#over.on', { state: 'detached' });
    const bar = await page.evaluate(() => S.foods.find(f => f.name === 'Gemini bar').read);
    assert.strictEqual(bar.by, 'gemini'); assert.strictEqual(bar.src.fibre, 'estimate'); assert.strictEqual(bar.src.kcal, 'photo');
    assert.match(await page.textContent('#main'), /Gemini bar[\s\S]*Gemini, some estimated/);
    await page.click('[data-food] >> text=Gemini bar'); assert.match(await page.textContent('#bypill'), /Source: Gemini/);
    assert.strictEqual(await page.textContent('#src_fibre'), 'estimated by Gemini'); await page.click('#back');
    await page.evaluate(() => syncNow(false));
    const row = tab('Food packaged').find(r => r.name === 'Gemini bar');
    assert.match(row.read_by, /^gemini/); assert.strictEqual(row.estimated, 'fibre');
    gemini = null; delete backend.props.GEMINI_API_KEY;
  });
  await step('sheet: offline is not an error the user has to handle; the token never goes into a backup file', async () => {
    sheetUp = false; await page.click('nav [data-view=more]');
    await page.evaluate(() => syncNow(false)); await page.click('nav [data-view=more]');
    assert.match(await page.textContent('#syncLine'), /Stopped/);
    sheetUp = true; errors.splice(0, errors.length, ...errors.filter(e => !/ERR_FAILED/.test(e)));        // the browser logs the refused request itself
    await page.evaluate(() => syncNow(false)); await page.click('nav [data-view=more]');
    assert.doesNotMatch(await page.textContent('#syncLine'), /Stopped/);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#backup')]);
    const file = path.join(require('os').tmpdir(), 'foodlog-backup-sync.json'); await d.saveAs(file);
    const text = fs.readFileSync(file, 'utf8'); assert.ok(!text.includes(backend.props.TOKEN)); assert.ok(!/"conn"/.test(text));
  });
  assert.deepStrictEqual(errors, []);
  console.log(n + ' app tests passed'); await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
