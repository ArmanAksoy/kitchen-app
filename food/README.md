# Food log

A phone app that records what Arman eats, with calories, macros, vitamins and minerals. Once published it lives at:

    https://armanaksoy.github.io/kitchen-app/food/

There is no account. The food database, the label reader and all the data sit on the phone. Since 1.6.0, when the Google Sheet is connected and the phone is online, a label photo is read by Google's Gemini through the same Apps Script web app (see below); otherwise the reader on the phone does it, as before. Once the app has been opened one time with a connection, it works offline.

Optional since 1.4.0: the app keeps a copy in his Google Sheet ("Kitchen app") and takes in what is added to its Food inbox tab, so Claude can add foods, recipes and meals there directly. Since 1.5.0 the Food diary tab syncs both ways: what is added, changed or deleted there comes back to the phone. It goes through the Apps Script web app already set up for the receipts app at the root of the repo; that is the only thing the two apps share. Without a connection, nothing leaves the phone.

## For Arman

### First time
1. On the phone, open the address above in Chrome.
2. Chrome menu (three dots) > **Add to Home screen** > **Install**. Always open the app from that icon. An installed app is what makes Chrome keep the data.
3. The first label scan downloads the reader (about 8 MB, once). Do it on Wi-Fi.

### Three ways to log
- **Type it**: tap **Add food** and type `130 g banana`, `2 eggs`, `poutine`. Pick the line, check the amount, **Add**. English and French both work. Kitchen measures work too (since 1.3.0): `2 tbsp peanut butter`, `½ cup rice`, `1/2 avocado`, `2 slices bread`, `3 small eggs`. A spoon or a cup is turned into grams with that food's own weight per ml (2 tbsp of oil is 27.4 g, not 30); the screen says so, and says when a food has no volume measure.
- **Barcode** (since 1.3.0): **Add food > Scan barcode**, photograph the barcode. The first time, the app opens a new packaged food with the barcode filled in: photograph its Nutrition Facts table and Save. After that, the barcode goes straight to the amount screen. Typing the digits in the search box finds it too. The barcode is read on the phone and only matched against your own foods.
- **Packaged food**: **Add food > Scan a label**, photograph the Nutrition Facts table flat and without glare, type the product name, **Save**. Boxes outlined in yellow were not read or look wrong: compare those with the package. This is done once per product.
  - Since 1.6.0, with the Google Sheet connected and internet on, the photo goes to Gemini instead. It (1) reads what is printed, (2) recognises a product you already have (same barcode, or same product, brand and flavour) and fills what the photo did not show from it, and (3) estimates only what is still missing. Estimated boxes are outlined in yellow. The line above the form says how many values came from each. If Gemini fails, the reader on the phone takes over by itself and says why. The photo is not kept.
  - You always see where the numbers came from. A tag above the form says **Source: Gemini** or **Source: phone reader (offline)**, and under each box a line says *read from the label by Gemini*, *from your saved food*, *estimated by Gemini*, *read by the phone reader* or *typed by you* (a box you change becomes *typed by you*). This is saved with the food: it shows again when you open it, the My foods list says "Gemini, some estimated" when that applies, and the Food packaged tab of the sheet has `read_by`, `estimated` and `from_saved_food` columns.
- **Batch cooking**: **My foods > New recipe**. Add each ingredient with its raw weight, then the cooked weight of the whole batch and the weight of one portion. After that, logging a portion is one tap.

When nothing is typed, the Add screen shows three lists (since 1.1.0):
- **Favourites**: whatever you starred. Tap the star on any line, or on the amount screen.
- **Mine**: every recipe and packaged food you created, by name, so you never have to remember what it was called.
- **Recent**: the last things you logged.

On every line, **+** adds it straight away with the amount you used last time (or one portion), and tapping the name lets you change the amount first.

### Same food as yesterday (since 1.3.0)
- When today is empty, the Today screen offers **Copy yesterday** (or the last day you logged, up to two weeks back) in one tap.
- On a past day, **Copy this day to today** copies everything with the same amounts and times.
- Tap a single line on a past day > **Log this again today**.
- The calorie card shows your **7-day average** (calories and protein, days with nothing logged left out).

### When you ate more or less than the label's serving (since 1.2.0)
The amount screen asks **How many** and shows quick buttons: **½, 1, 1½, 2** servings, and **Whole package** when the package size is known. To log by weight, switch the unit to **g**: the number converts by itself (1 serving of 175 g becomes 175 g), so what you ate stays the same. For a packaged food, fill **Whole package** once on its form (My foods > Packaged > the food) and eating the whole thing becomes one tap.

### Good to know
- Restaurant dishes are only there if Health Canada lists them (poutine, pad thai, sushi, donair, hamburgers, pizza). Shawarma, for example, is not. Use the closest thing, or **Add by hand** once with numbers from the restaurant.
- A package label only carries calories, macros, sodium, potassium, calcium and iron. For days that include packaged food, the vitamin lines show "3 of 4 items": they are a minimum.
- Editing or deleting a recipe or a packaged food never changes what is already in the diary. Changing the amount of an old line rescales the values it was logged with (since 1.3.0).
- A recipe that includes a packaged food shows "x of y items" on vitamins: the label gave none, so the number is a minimum.

### Daily targets (More screen, since 1.3.2)
- Set **Energy** and **Protein**. **Fat** follows calories: change calories and fat keeps its share (about 31% by default). **Carbs** are not typed: they are whatever calories protein and fat leave, so the three always add up to the calorie target.
- You can still type your own fat. Protein never moves on its own, since it depends on body weight, not calories.
- Under the boxes, a line shows the split in % of calories.

### Google Sheet (More screen, since 1.4.0)
Connect once:
1. Open the receipts app (`https://armanaksoy.github.io/kitchen-app/`), tap the gear, tap **Copy link**.
2. Open the food log, **More > Google Sheet**, paste the link in the box (if the box is already filled, skip this), tap **Connect**.

After that it runs by itself whenever the phone is online: when the app opens, a few seconds after every change, and every 10 minutes while it is open. Offline it simply waits. The card shows the last sync, and **Sync now** forces one.

What appears in the sheet:
- **Food diary** (both ways since 1.5.0): one row per thing eaten. Claude (or you) can add a row, change one, or delete one, and the phone follows on the next sync (when the app opens, or **More > Sync now**). Only five columns count: `date`, `time`, `food`, `amount`, `unit`. The app fills in the rest (nutrients and so on) a moment later. If the phone and the sheet both changed the same line, the sheet wins. A row the app cannot use stays, with the reason in an `error` column: fix it and clear `error`.
- **Food recipes**, **Food packaged**: copies of what is on the phone. Do not edit these by hand: the app overwrites them. To change a recipe or a food, use the app or the inbox.
- **Food inbox**: still works as before (Claude can use either). Use it for foods and recipes, and for meals if you prefer. The app takes each row in and deletes it. A row it cannot use stays, with the reason in an `error` column; fix it and clear `error`, or delete the row.

### Spreadsheet and backup (More screen)
- **Export a spreadsheet** makes one .xlsx file with four tabs: every entry, totals per day, recipes, packaged foods. It opens in Excel or Google Sheets.
- **Save a backup file** makes one file with everything. **Restore a backup** puts it back, on this phone or a new one. Since 1.3.0 a restore adds to what is on the phone and never deletes: restoring an old file by mistake cannot erase newer entries. Do it now and then: if Chrome's data for this site is cleared, the diary is gone and the backup is the only copy.
- The More screen says since when the data has been kept. If that date ever jumps to today, Chrome wiped it.

## For an agent or developer

Read this before changing anything, together with `../CLAUDE.md` for who the owner is and how he works (not a developer, no build steps, complete files, no review passes).

### His decisions (November 2026)
- Independence first: no external AI, no service the app depends on.
- Simple to use, modelled on Cronometer, which he liked. Logging must take seconds or he stops doing it.
- Budget, receipts and food cost are set aside for now. Do not wire this app to the receipts app unless he asks.
- He does not fill databases. The food database ships with the app.
- The Google Drive route of the old app (files dropped in a folder, a trigger every 5 minutes) was slow and tiresome. Export is a file, on demand.
- November 30, 2026: he asked for the app to sync with a Google Sheet when it can, so that Claude can enter things directly instead of him going through the app each time. Both ways, same sheet and backend as the receipts app. The phone stays the source of truth and works offline.
- December 19, 2026 (1.6.0): he found the phone reader mediocre and asked for image recognition AI, using Google AI (Gemini, his existing key) with an automatic model alias so Google updates do not break it. Agreed order: read what the photo shows, match an older entry when the product is known, estimate the rest only when no data is available. This relaxes "no external AI" for label photos only, and only when connected; offline the phone reader stays.
- December 17, 2026 (1.5.0): the Food diary tab syncs both ways, so Claude can log food straight into it. Rows added there become entries, edited rows change them, deleted rows are removed from the phone. Matched by `id`; the sheet wins when both sides differ. The Food inbox stays as it was.

### Files
| Path | Role |
|---|---|
| `index.html` | Screen and storage. No framework, no build step. |
| `logic.js` | All arithmetic and parsing, pure (global `F`, also a Node module): quick-entry parsing, search, nutrient maths, recipe maths, label parsing, the .xlsx writer. |
| `cnf.js` | Canadian Nutrient File 2026 (Health Canada, Open Government Licence), 5993 foods, 37 nutrients per 100 g, up to 8 household measures each. Generated, do not edit by hand. |
| `vendor/` | tesseract.js 7 (Apache-2.0): the text reader, its three engine builds, English and French language data. Loaded only when a label is scanned. |
| `sw.js`, `manifest.json`, `icon-*.png` | Offline cache and home screen install. Bump `CACHE` in `sw.js` when `cnf.js` or `vendor/` changes. |
| `tests/` | `sh food/tests/run.sh`. `logic.test.js` needs only Node. `app.test.js` drives the real page in Chromium at phone size (needs `playwright-core`, set `PLAYWRIGHT` to its path if it is not installed locally, and `CHROMIUM_PATH`), including a real on-device read of `label-sample.jpg`. Run both before every push. |

### Data (IndexedDB database `foodlog`, on the device)
- `log`: one row per thing eaten. `date`, `time`, `name`, `ref`, `amount` and `unit` (g or ml, always the real unit), `qty` and `measure` when it was entered as "2 x 1 large egg", `source`, and `nut`: the nutrients of that entry, frozen at the time of logging.
- `foods`: packaged foods. `vals` is what was printed per serving, with `serving`, `unit`, and `per100` derived from them. `pack` (optional, same unit as `serving`) is the whole package; it adds a `whole package` measure. `code` (optional) is the barcode, digits only; compare with `F.normCode` (leading zeros dropped, so UPC-A and EAN-13 match).
- `_p` (optional, on a recipe's `per100` and on a log entry's `nut`): keys whose value is a minimum because some ingredients did not give them. `F.scale` carries it, `F.sum` counts it in `partial`, the Today screen tags it like a missing value. Recipes saved before 1.3.0 do not have it until they are saved again.
- `recipes`: `items` (ref, name, amount, unit), `batch_g` (cooked weight, may be empty), `portion_g`, the `weight` used, and `per100` of the finished dish.
- `kv`: `targets`, `uses` and `last` (drive search ranking and the Recent list), `favs` (starred refs as `t:id` strings, in the order starred), `firstOpen`, `lastBackup`.

A ref is `{t, id}`: `c` = database food code, `u` = packaged food, `r` = recipe.

### Google Sheet sync (since 1.4.0)
Transport: the receipts backend (`Code.gs` at the repo root), actions `ping`, `read`, `append`, `remove`. No change to `Code.gs` was needed, so nothing to redeploy. Calls are text/plain POSTs (no CORS preflight). The connection (`url`, `token`, `sheetUrl`) is kept in `kv.conn`; `kv.sent` holds a fingerprint per row already in each copy tab, `kv.diarySeen` the editable columns of each Food diary row as the app last wrote them (`F.diaryKey`, since 1.5.0), `kv.inboxDone` the inbox ids already taken in, `kv.syncInfo` the last result. Those five keys never go into a backup file, and a restore ignores them.

Order of one sync: read Food diary (sheet to app), take in Food inbox, then write Food diary, Food recipes, Food packaged (app to sheet).

**Food diary, sheet to app** (since 1.5.0). `pullDiary` in `index.html`, the decision in `F.diaryPull` (pure, tested). Only `date`, `time`, `food`, `amount`, `unit` are read; the other columns are the app's and are ignored when read back. Per id:
- Not on the phone and never sent: a new row. The food is looked up like an inbox `log` line (own recipes and foods by exact name, then the search) with `amount` in `unit` (`g` by default). With `amount` empty, `food` can be written as `2 eggs` or `1 Croissant`. Empty `date` is today, empty `time` is now. The row keeps its id, whatever it looks like, and is written again with its values filled in.
- On the phone, and its five columns differ from what the app last wrote (`kv.diarySeen`): edited on the sheet. Same food: date and time are taken, a new amount rescales the line's frozen values (as an edit on the phone does). Another food or unit: the line is rebuilt from that food. Before 1.5.0 nothing was noted, so for those rows "edited on the sheet" means the phone's row is unchanged since it was sent.
- Edited on both sides: the sheet wins. Edited on the phone only: the phone's version is written.
- Sent by the app and no longer in the tab: deleted on the sheet, removed from the phone. Deleted on the phone and untouched on the sheet: the push removes it. Not sent yet: never treated as deleted.
- Guards: if the tab is gone or has no `id` column, nothing is deleted and everything is written again. More than 25 deletions in one sync (`MAX_SHEET_DELETES`) are taken as a mistake (a cleared tab): nothing is deleted on the phone, the rows are written back, and the More screen says so. Delete more in smaller steps, or with inbox `delete` rows.
- A row that cannot be used is removed and appended again with `error`, and waits (still counted as present) until `error` is cleared. A row without an id cannot be matched and is only counted on the More screen. The same id twice: the lower row wins and the push leaves one.

Copy tabs (app to sheet), one row per `id`, columns from `F.diaryRow`, `F.recipeRow`, `F.foodRow`. `F.syncPlan` compares fingerprints: a changed row is removed by id and appended again, a row deleted on the phone is removed. Progress is saved after each call, so an interrupted sync never appends a row twice.

**Food inbox** (sheet to app). Columns, created by whoever writes first: `id` (required, any unique text), `kind`, `data`, `date`, `time`, and optionally `barcode` and `package` for a food. `error` is filled by the app.

| kind | data |
|---|---|
| `food` | The label text block, per serving, same as `#food=` links (see below). Same name as an existing food updates it. |
| `recipe` | The recipe JSON block, same as below. All ingredients must resolve, or the row is refused. Same name updates the recipe. |
| `log` | `390 g Mercimek`, `2 eggs`, `1 Croissant` (one serving of an own food), or `{"code":2683,"g":130}` / `{"name":"Mercimek","g":390}`. Own recipes and foods with that exact name come first, then the search. `date` (YYYY-MM-DD) and `time` (HH:MM) are optional: today and now by default. |
| `delete` | An id from a copy tab (`e...` diary, `u...` packaged, `r...` recipe, or any id of a Food diary row). |

Order inside one sync: foods, recipes, deletes, then log lines, so a log line can name a food or recipe added in the same batch. Each row is its own save: a bad row does not block the others; it is removed and appended again with `error`, and rows with `error` are skipped until it is cleared. Log lines from the inbox carry `via: 'sheet'`. Their date and amount are written to the Food diary tab on the same sync, which is how to check them.

For Claude writing to the sheet: the spreadsheet is "Kitchen app" in his Drive. To log a meal, append a row to **Food diary** with a new unique `id` (for example `claude-20261217-1`), `date`, `time`, `food` and `amount` in grams (`unit` g), or `food` as `2 eggs` with `amount` empty; leave the other columns empty. To fix a line, change its `amount`, `date`, `time` or `food`; to remove it, delete the row. Never reuse an id. Do not clear the whole tab. Write plain values only (his Sheets locale is French: no formulas). Write `date` and `time` as text if possible; a cell the sheet turned into a date or time still works, because `read` sends it as `yyyy-MM-ddTHH:mm:ss` and the app takes the date or the time out of it.

### Rules that come from bugs in the old app
- **Unknown is not zero.** A nutrient the source does not give is `null`, never 0. Sums count how many entries lacked it and the screen says so. The old app showed 327 kcal for a 690 kcal burrito because four ingredients had empty rows.
- **A recipe is never saved with a hole.** Every ingredient must resolve to a food with values, or the save is refused.
- **Portions by weight.** A recipe stores the cooked batch weight; a portion is grams of it. Logging the whole batch returns exactly what went in.
- **No default of 100 for counted things.** A bare number picks a per-piece measure ("2 eggs"), and own foods and recipes default to one serving. An entry above 2500 kcal shows a warning. The old app once logged 100 cans of Red Bull.
- **No duplicates.** Saving a food or recipe under an existing name updates that one.
- **All or nothing.** Every save is one IndexedDB transaction. A pasted recipe with one unknown ingredient loads nothing.
- **One calculation path.** Everything is per 100 of its unit and goes through `F.scale`.
- **The spreadsheet holds numbers, not formulas, in a real .xlsx.** His spreadsheet locale is French, which broke comma formulas and would misread CSV decimals.
- **Never redraw a screen while he types.** It takes the keyboard away. Update only the summary.
- **The label photo is never stored.** Neither is the barcode photo.
- **A volume is not a weight.** `250 ml oats` was logged as 250 g before 1.3.0 (three times too much). A volume typed for a food kept in grams goes through `F.density` (from the food's own ml measures); with none, it is counted 1:1 and the screen says so. All amount choices go through `F.amountFor`, for the diary and for recipe ingredients alike.
- **Today follows the clock.** An installed app stays open for days; `checkDay` moves "today" when the date changes, or a morning entry would land on yesterday.
- **A diary line keeps its own values.** Editing its amount rescales its frozen `nut`, never the current food.
- **Restore merges, it never wipes.**

### Getting a food in without typing (since 1.0.3)
For foods with published numbers (a bakery, a restaurant), he does not want to type thirteen boxes. Two ways, both feeding the same `F.parseLabel` used for photos:
- **A link** prepared in a chat: `https://armanaksoy.github.io/kitchen-app/food/#food=` followed by the URL-encoded text block. It opens the form already filled; nothing is saved until he taps Save. `#recipe=` does the same with a recipe block. The part after `#` is never sent to a server.
- **Paste**: the food form has an "Or paste text" box that takes the same block, or a nutrition table copied from a web page.

The text block is plain lines, per serving, as on a label:

    Name: Croissant aux amandes Première Moisson
    Per 1 croissant (175 g)
    Calories 760
    Fat 49 g
    Sodium 310 mg

When he mentions something he ate that is not in the database, look up the maker's published values and answer with a ready link.

### Recipe block for pasting
The recipe screen accepts a block prepared in a chat (all or nothing):

    {"name":"Mercimek","batch_g":3617,"portion_g":390,"items":[{"code":2683,"g":1300},{"name":"lentils canned","g":2000}]}

`code` is a database food code from `cnf.js`; `name` is searched among his own foods first, then the database.

### Regenerating `cnf.js`
The official files are on open.canada.ca ("Canadian Nutrient File"). The build reads `Food_Name.csv`, `Nutrient_Amount.csv`, `Measure_Name.csv` and `Measure_Weight_Conversion.csv` (measure type 6 only), keeps the 37 nutrient codes whose keys are listed in `logic.js`, and drops foods without an energy value. The 2026 files used here were taken from a public GitHub mirror (emilyziraldo/cnf2026-dashboard) because the build sandbox could not reach canada.ca. Spot checks (banana 89 kcal, 2% milk 47 kcal per 100 g) are plausible, but the file was not compared line by line with the official download.

### Label photos read by Gemini (since 1.6.0)
`readLabel` in `index.html` tries `readLabelAI` first when `conn()` is set and the phone is online, and falls back to Tesseract on any error. The photo is sent in colour (1600 px JPEG) through the receipts backend's `ai` action, so the key stays in Script Properties and the model is `Code.gs`'s automatic `gemini-flash-latest` with its fallback to the newest plain Flash models. No `Code.gs` change, nothing to redeploy. The prompt is `F.labelPrompt(S.foods)` (his packaged food names, barcodes and servings are listed so the model can name an exact match). The model returns `printed`, `match` and `estimated` separately and `F.readAI` merges them in his order: photo, then the matched food (only when the serving size is the same), then estimates. Estimated keys go in `warnings`, so the form outlines them. "What Gemini answered" shows the raw reply. Arman asked (same day) to always know the source: the open form keeps `L` = `{ by, model, at, src }` (`by`: `gemini`, `phone`, `text`, `hand`, `sheet`; `src` per value: `photo`, `match`, `estimate`, `phone`, `text`, `typed`), shown by `byPill` and `showSrc`, and saved as `food.read`. `F.foodRow` sends `read_by`, `estimated`, `from_saved_food` to the sheet.

### Not verified on the real phone
Built and tested in a sandbox, in desktop Chrome at phone size. Unproven until he uses it:
1. Label reading on real photos. One real photo so far (2026-11-12, a Red Bull can held in a hand: curved, glossy, "Supplemented Food Facts" layout). Version 1.0.0 did not read it on his phone; the same photo in the sandbox gave 6 values, so the phone-side cause is unknown. Since 1.0.2 the photo is turned to grey levels and read twice (page segmentation 11, then 3), the two readings are merged by `F.parseLabel`, and the added vitamins and caffeine are captured: that photo now gives all 7 printed values plus 4 added ones. The scan screen has a "What the reader saw" link showing the raw text; ask him for a screenshot of it when a label reads badly. His photos are not committed (this repo is public); the raw text of that reading is a test case in `logic.test.js`.
2. Whether his Chrome keeps IndexedDB. The receipts app found that his browser did not keep localStorage between visits. The app asks for persistent storage and shows the result on the More screen; installing to the home screen is what normally grants it. If data still disappears, the fallback he was open to is an automatic background backup.
3. Download of the .xlsx and backup files from the installed app on Android.
4. The offline cache (`sw.js`) only runs over https, so the tests do not cover it.
5. Search ranking for his own vocabulary. `STAPLES` in `logic.js` maps everyday words to the right database rows; extend it when he reports a food that is hard to find.
6. Barcode reading uses Chrome's built-in `BarcodeDetector`, which Chrome on Android provides (through Google Play services) but desktop Linux Chromium does not: the tests play the reader. If his phone says it cannot read barcodes, typing the digits still works.
7. The sheet sync was tested against the real `Code.gs` on fake Google services, including the Food diary read-back of 1.5.0 (rows added, edited, deleted, conflicts, error rows). That the phone's browser can call the Apps Script web app (text/plain POST, redirect followed) was never confirmed on the real deployment for the receipts app either. If **Sync now** says the sheet could not be reached, check the deployment is "Execute as: Me" and "Who has access: Anyone".
8. Gemini label reading (1.6.0) was tested only with canned answers. Real reading quality, speed through Apps Script, and whether his Apps Script deployment still answers `ai` calls are unproven. If it fails, the phone reader takes over and the reason is shown above the form.

### Compared with other apps (benchmark, 2026-11-18)
| | Cronometer | MyFitnessPal | MacroFactor | This app |
|---|---|---|---|---|
| Barcode | free | paid only | yes | own foods only, on the phone (1.3.0) |
| Copy a day / an item | yes | yes | yes (to today / tomorrow) | yes (1.3.0) |
| Favourites, recents, own list | yes | favourites paid | smart history | yes (1.1.0) |
| Label photo | no | no | yes | yes, on the phone |
| Micronutrients | 80+ | paid | some | 37 |
| Trends | yes | paid | yes | 7-day average only (1.3.0) |
| Works offline, no account | no | no | no | yes |
| AI photo / voice logging | paid | paid | yes | label photos via Gemini when connected (1.6.0) |

What the others have that this app still lacks: a large branded barcode database (needs an outside service, against his independence rule), meal groups (breakfast, lunch...), and charts over weeks.

### Ideas noted, not requested
- Barcode lookup in Open Food Facts for unknown products (outside service: conflicts with independence unless he agrees to it).
- Automatic background backup to a folder he picks (the sheet copy now covers most of this need).
- Meal groups, and a weekly chart.
