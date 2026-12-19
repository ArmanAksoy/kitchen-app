/* Food log: pure logic. No DOM, no storage, no network.
   Loaded by index.html as a plain script (global F) and by the tests under Node. */
const F = (() => {
  'use strict';

  /* Every nutrient the app knows. `key` matches the keys in cnf.js.
     target = daily goal, max = daily ceiling (bar turns red above it). Defaults are
     general adult reference values; the owner edits them on the More screen. */
  const NUTRIENTS = [
    { key: 'kcal', name: 'Energy', unit: 'kcal', group: 'main', target: 2000 },
    { key: 'protein', name: 'Protein', unit: 'g', group: 'main', target: 120 },
    { key: 'carbs', name: 'Carbs', unit: 'g', group: 'main', target: 225 },
    { key: 'fat', name: 'Fat', unit: 'g', group: 'main', target: 70 },
    { key: 'fibre', name: 'Fibre', unit: 'g', group: 'detail', target: 38 },
    { key: 'sugars', name: 'Sugars', unit: 'g', group: 'detail' },
    { key: 'satfat', name: 'Saturated fat', unit: 'g', group: 'detail', max: 22 },
    { key: 'transfat', name: 'Trans fat', unit: 'g', group: 'detail' },
    { key: 'monofat', name: 'Monounsaturated fat', unit: 'g', group: 'detail' },
    { key: 'polyfat', name: 'Polyunsaturated fat', unit: 'g', group: 'detail' },
    { key: 'chol', name: 'Cholesterol', unit: 'mg', group: 'detail' },
    { key: 'sodium', name: 'Sodium', unit: 'mg', group: 'mineral', max: 2300 },
    { key: 'potassium', name: 'Potassium', unit: 'mg', group: 'mineral', target: 3400 },
    { key: 'calcium', name: 'Calcium', unit: 'mg', group: 'mineral', target: 1000 },
    { key: 'iron', name: 'Iron', unit: 'mg', group: 'mineral', target: 8 },
    { key: 'magnesium', name: 'Magnesium', unit: 'mg', group: 'mineral', target: 420 },
    { key: 'phosphorus', name: 'Phosphorus', unit: 'mg', group: 'mineral', target: 700 },
    { key: 'zinc', name: 'Zinc', unit: 'mg', group: 'mineral', target: 11 },
    { key: 'copper', name: 'Copper', unit: 'mg', group: 'mineral', target: 0.9 },
    { key: 'manganese', name: 'Manganese', unit: 'mg', group: 'mineral', target: 2.3 },
    { key: 'selenium', name: 'Selenium', unit: 'µg', group: 'mineral', target: 55 },
    { key: 'vita', name: 'Vitamin A', unit: 'µg', group: 'vitamin', target: 900 },
    { key: 'vitc', name: 'Vitamin C', unit: 'mg', group: 'vitamin', target: 90 },
    { key: 'vitd', name: 'Vitamin D', unit: 'µg', group: 'vitamin', target: 15 },
    { key: 'vite', name: 'Vitamin E', unit: 'mg', group: 'vitamin', target: 15 },
    { key: 'vitk', name: 'Vitamin K', unit: 'µg', group: 'vitamin', target: 120 },
    { key: 'thiamin', name: 'B1 Thiamine', unit: 'mg', group: 'vitamin', target: 1.2 },
    { key: 'riboflavin', name: 'B2 Riboflavin', unit: 'mg', group: 'vitamin', target: 1.3 },
    { key: 'niacin', name: 'B3 Niacin', unit: 'mg', group: 'vitamin', target: 16 },
    { key: 'pantothenic', name: 'B5 Pantothenic acid', unit: 'mg', group: 'vitamin', target: 5 },
    { key: 'b6', name: 'B6', unit: 'mg', group: 'vitamin', target: 1.3 },
    { key: 'folate', name: 'Folate', unit: 'µg', group: 'vitamin', target: 400 },
    { key: 'b12', name: 'B12', unit: 'µg', group: 'vitamin', target: 2.4 },
    { key: 'choline', name: 'Choline', unit: 'mg', group: 'vitamin', target: 550 },
    { key: 'caffeine', name: 'Caffeine', unit: 'mg', group: 'other' },
    { key: 'alcohol', name: 'Alcohol', unit: 'g', group: 'other' },
    { key: 'water', name: 'Water', unit: 'g', group: 'other' }
  ];
  const KEYS = NUTRIENTS.map(n => n.key);
  /* What a Canadian Nutrition Facts table can give us. */
  const LABEL_KEYS = ['kcal', 'fat', 'satfat', 'transfat', 'carbs', 'fibre', 'sugars', 'protein',
    'chol', 'sodium', 'potassium', 'calcium', 'iron'];
  /* Printed only on "Supplemented Food Facts" tables (energy drinks, fortified foods). */
  const EXTRA_LABEL_KEYS = ['niacin', 'pantothenic', 'b6', 'b12', 'caffeine'];

  /* ---------- text ---------- */
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/œ/g, 'oe').replace(/[^a-z0-9%]+/g, ' ').trim();
  }
  function stem(w) { return w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w; }
  const FRAC = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
  /* "2", "2,5", "1/2", "1 1/2", "½", "1½" -> number */
  function num(s) {
    s = String(s).trim();
    let m = s.match(/^(\d+)?\s*([½¼¾⅓⅔])$/);
    if (m) return (m[1] ? Number(m[1]) : 0) + FRAC[m[2]];
    m = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
    if (m) return (m[1] ? Number(m[1]) : 0) + Number(m[2]) / Number(m[3]);
    return parseFloat(s.replace(',', '.'));
  }
  const NUM = '(\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d*\\s?[½¼¾⅓⅔]|\\d+(?:[.,]\\d+)?)';

  /* Kitchen measures are Canadian metric: 1 cup = 250 ml, 1 tbsp = 15 ml, 1 tsp = 5 ml. */
  const UNIT_TO = {
    g: ['g', 1], gr: ['g', 1], gram: ['g', 1], grams: ['g', 1], gramme: ['g', 1], grammes: ['g', 1],
    kg: ['g', 1000], oz: ['g', 28.35], lb: ['g', 453.6], lbs: ['g', 453.6],
    ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000],
    cup: ['ml', 250], cups: ['ml', 250], tasse: ['ml', 250], tasses: ['ml', 250],
    tbsp: ['ml', 15], tbs: ['ml', 15], tablespoon: ['ml', 15], tablespoons: ['ml', 15],
    tsp: ['ml', 5], teaspoon: ['ml', 5], teaspoons: ['ml', 5]
  };
  const UNIT_RE = '(g|gr|grams?|grammes?|kg|oz|lbs?|ml|cl|l|cups?|tasses?|tbsp|tbs|tablespoons?|tsp|teaspoons?)';
  /* Words that name a piece rather than a food: "2 slices bread" means the bread's slice measure. */
  const PIECE_WORDS = { slice: 'slice', slices: 'slice', tranche: 'slice', tranches: 'slice', piece: 'piece', pieces: 'piece',
    morceau: 'piece', morceaux: 'piece', medium: 'medium', moyen: 'medium', moyenne: 'medium', large: 'large', gros: 'large',
    grosse: 'large', small: 'small', petit: 'small', petite: 'small', can: 'can', cans: 'can', canette: 'can', serving: 'serving',
    servings: 'serving', portion: 'portion', portions: 'portion', scoop: 'scoop', scoops: 'scoop', fillet: 'fillet', filet: 'fillet',
    cookie: 'cookie', cookies: 'cookie', bar: 'bar', bars: 'bar', muffin: 'muffin', muffins: 'muffin' };

  /* "130 g banana", "130gr of banana", "banana 130g", "2 tbsp peanut butter", "½ cup oats",
     "2 eggs", "2 slices bread", "banana"
     -> { query, amount, unit }   (weight or volume given; volume is always in ml)
     or { query, count, word }    (bare number: a count of pieces or servings; word = piece word typed, if any)
     or { query }                 (nothing but a name) */
  function parseQuick(text) {
    const t = String(text || '').trim().replace(/\s+/g, ' ');
    let m = t.match(new RegExp('^' + NUM + '\\s*' + UNIT_RE + '\\b\\.?\\s*(?:of |de |d\')?(.*)$', 'i'));
    if (!m) {
      const x = t.match(new RegExp('^(.+?)\\s+' + NUM + '\\s*' + UNIT_RE + '\\.?$', 'i'));
      if (x) m = [x[0], x[2], x[3], x[1]];
    }
    if (m) {
      const u = UNIT_TO[m[2].toLowerCase()];
      return { query: m[3].trim(), amount: Math.round(num(m[1]) * u[1] * 10) / 10, unit: u[0] };
    }
    let count = null, query = t;
    m = t.match(new RegExp('^' + NUM + '\\s+(?!%)(.+)$'));             // "2 eggs" but not "2% milk"
    if (m && !/^%/.test(m[2])) { count = num(m[1]); query = m[2].trim(); }
    else if ((m = t.match(/^([½¼¾⅓⅔])\s*(.+)$/))) { count = num(m[1]); query = m[2].trim(); }
    else if ((m = t.match(/^(.+?)\s+x?\s*(\d+(?:[.,]\d+)?)$/i))) { count = num(m[2]); query = m[1].trim(); }   // "eggs 2"
    if (count === null) return { query: t };
    const out = { query, count };
    const w = query.match(/^(\S+)\s+(?:of |de |d')?(.+)$/i);
    if (w && PIECE_WORDS[w[1].toLowerCase()]) { out.word = PIECE_WORDS[w[1].toLowerCase()]; out.query = w[2].trim(); }
    return out;
  }

  /* Grams per ml of a database food, from its household measures ("250 ml" = 257.8 g). null if none. */
  function density(measures) {
    const ms = measures || [];
    const m = ms.find(x => /^\d+(?:\.\d+)? ml$/.test(x[0])) || ms.find(x => /^\d+(?:\.\d+)? ml\b/.test(x[0]));
    return m ? m[1] / parseFloat(m[0]) : null;
  }
  /* The measure that a piece word or a count points to. -1 if none.
     word: "slice" picks "1 slice"; no word picks the first "1 ..." per-piece measure (not a volume). */
  function pieceMeasure(measures, word) {
    const ms = measures || [];
    if (word) {
      const hits = ms.map((m, i) => [m, i]).filter(([m]) => norm(m[0]).split(' ').map(stem).includes(word));
      const first = hits.find(([m]) => /^1 /.test(m[0])) || hits[0];
      if (first) return first[1];
    }
    return ms.findIndex(m => /^1 (?!food guide)/.test(m[0]) && !/^\d+\s*ml\b/.test(m[0]));
  }
  /* What a parsed entry means for one food: { mi (measure index or -1), qty, note }.
     food: { unit, measures }. own = an own food or recipe (defaults to one serving, never 100).
     A volume typed for a food kept in grams goes through its density: 250 ml of oats is not 250 g. */
  function amountFor(food, parsed, own) {
    const ms = food.measures || [], p = parsed || {};
    if (p.amount) {
      if (p.unit === food.unit) return { mi: -1, qty: p.amount, note: '' };
      if (p.unit === 'ml' && food.unit === 'g') {
        const d = density(ms);
        if (d) { const g = Math.round(p.amount * d * 10) / 10; return { mi: -1, qty: g, note: p.amount + ' ml is about ' + g + ' g of this food.' }; }
        return { mi: -1, qty: p.amount, note: 'This food has no volume measure: ' + p.amount + ' ml was counted as ' + p.amount + ' g. Weigh it if it matters.' };
      }
      return { mi: -1, qty: p.amount, note: 'Counted ' + p.amount + ' ' + p.unit + ' as ' + p.amount + ' ' + food.unit + '.' };
    }
    if (p.measure) { const i = ms.findIndex(m => m[0] === p.measure); if (i >= 0) return { mi: i, qty: p.count || 1, note: '' }; }
    if (p.count && ms.length) {
      const i = own ? 0 : pieceMeasure(ms, p.word);
      return { mi: i >= 0 ? i : 0, qty: p.count, note: '' };
    }
    if (own && ms.length) return { mi: 0, qty: 1, note: '' };
    return { mi: -1, qty: p.count || 100, note: '' };
  }
  /* Barcodes are compared without leading zeros: a UPC-A of 12 digits and the same EAN-13 with a 0 in front match. */
  function normCode(s) { const d = String(s || '').replace(/\D/g, ''); return d.length >= 6 ? d.replace(/^0+/, '') : ''; }

  /* ---------- search ---------- */
  const STOP = new Set(['of', 'de', 'du', 'des', 'la', 'le', 'les', 'the', 'a', 'an', 'un', 'une', 'and', 'et', 'with', 'avec', 'd', 'l']);
  /* Everyday foods, by database code, with the words people actually type. The database files
     them under names like "Plant-based beverage, almond beverage..." or "Grains, rice, white...".
     These come first in a search, and the extra words make them findable. */
  const STAPLES = {
    125: 'egg eggs oeuf', 126: 'egg white blanc oeuf', 61: 'milk lait', 841: 'chicken breast poitrine poulet',
    7322: 'chicken breast grilled cooked poulet', 2683: 'ground beef boeuf hache', 2687: 'ground beef cooked',
    1704: 'banana banane', 1696: 'apple pomme', 2873: 'coffee cafe', 2909: 'tea the', 118: 'butter beurre',
    4066: 'white bread pain blanc', 4067: 'bread whole wheat pain ble', 2413: 'green bell pepper poivron vert',
    2460: 'tomato tomate', 2505: 'potato pomme de terre patate', 1511: 'avocado avocat',
    7802: 'almond milk lait amande', 6330: 'soy milk lait soya', 6979: 'greek yogurt yogourt grec',
    7229: 'whey protein powder proteine', 214: 'salt sel', 422: 'olive oil huile', 2401: 'onion oignon',
    119: 'cheddar cheese fromage', 1439: 'oats quick oatmeal gruau avoine', 1464: 'oats rolled large flake oatmeal avoine',
    4318: 'sugar sucre', 2394: 'garlic ail', 2380: 'carrot carotte', 2374: 'broccoli brocoli', 2213: 'spinach epinard',
    2363: 'cucumber concombre', 3393: 'lentils lentilles cooked', 4860: 'jalapeno', 2258: 'tomato paste pate tomate',
    1749: 'strawberry fraise', 1705: 'blueberry bleuet', 3081: 'tuna thon can', 4049: 'tortilla flour',
    4523: 'rice white cooked riz', 4466: 'pasta spaghetti macaroni cooked pates', 4489: 'bulgur cooked boulgour',
    4414: 'bulgur dry boulgour',
    6236: 'double whopper burger king hamburger', 6433: 'whopper burger king hamburger', 4664: 'fries french fries frites fast food',
    2926: 'diet coke coca cola zero pepsi soda', 5288: 'coke coca cola pepsi soda'
  };
  /* item: { ref:{t,id}, name, alt, group }  ->  adds the precomputed word lists */
  function indexItem(it) {
    const words = s => norm(s).split(' ').filter(Boolean).map(stem);
    const extra = it.ref.t === 'c' ? STAPLES[it.ref.id] : null;
    return Object.assign({}, it, { w1: words(it.name), w2: words(it.alt), w3: extra ? words(extra) : [], staple: !!extra });
  }
  /* uses: { "c:1704": 12, ... } how often each item was logged. Returns best matches first. */
  function search(index, query, uses, limit) {
    const toks = norm(query).split(' ').filter(w => w && !STOP.has(w)).map(stem);
    if (!toks.length) return [];
    const wantsCooked = /cook|cuit|boil|bouilli|fried|frit|roast|roti|bake|grill/.test(norm(query));
    const out = [];
    for (const it of index) {
      let best = Infinity;
      for (const words of [it.w1, it.w2, it.w3]) {
        if (!words.length) continue;
        let score = 0, ok = true;
        for (let i = 0; i < toks.length && ok; i++) {
          let pos = -1, exact = false;
          for (let j = 0; j < words.length; j++) {
            if (words[j] === toks[i]) { pos = j; exact = true; break; }
            if (pos < 0 && words[j].startsWith(toks[i])) pos = j;
          }
          if (pos < 0) ok = false;
          else score += pos * (i === 0 ? 6 : 2) + (exact ? 0 : 4);
        }
        if (ok) best = Math.min(best, words === it.w3 ? 0 : score + words.length * 1.5);
      }
      if (best === Infinity) continue;
      const own = it.ref.t !== 'c';
      let s = best + (own ? 0 : 60);
      s -= Math.min((uses && uses[it.ref.t + ':' + it.ref.id]) || 0, 20) * 8;
      const all = ' ' + it.w1.join(' ') + ' ';
      if (!own && !wantsCooked && / raw /.test(all)) s -= 4;
      if (it.staple) s -= 30;
      if (it.group === 3) s += 40;                             // baby foods last
      out.push({ item: it, score: s });
    }
    out.sort((a, b) => a.score - b.score || a.item.name.length - b.item.name.length);
    return out.slice(0, limit || 30).map(o => o.item);
  }

  /* ---------- nutrient arithmetic ---------- */
  /* per100: {key: number|null}. null means "unknown", which is not the same as 0. */
  /* `_p` (optional) lists the keys whose value is a minimum: a recipe where some ingredients
     did not give that nutrient (a packaged food carries no vitamins). It travels with the values. */
  function scale(per100, amount) {
    const out = {};
    for (const k of KEYS) {
      const v = per100[k];
      out[k] = (v === null || v === undefined || v === '') ? null : v * amount / 100;
    }
    if (per100._p && per100._p.length) out._p = per100._p.slice();
    return out;
  }
  /* Adds entries. missing[k] counts the entries that had no value for k, partial[k] those whose value is only a minimum. */
  function sum(list) {
    const total = {}, missing = {}, partial = {};
    for (const k of KEYS) { total[k] = 0; missing[k] = 0; partial[k] = 0; }
    for (const n of list) for (const k of KEYS) {
      if (n[k] === null || n[k] === undefined) missing[k]++;
      else { total[k] += n[k]; if (n._p && n._p.includes(k)) partial[k]++; }
    }
    return { total, missing, partial, count: list.length };
  }
  /* items: [{ per100, amount }], batch = cooked weight in g (0 or empty: the raw weights added up).
     Returns the recipe's values per 100 g of finished dish. A nutrient that only some ingredients
     give is summed and listed in per100._p, so the screen can say it is a minimum. */
  function recipePer100(items, batch) {
    const raw = items.reduce((a, it) => a + (Number(it.amount) || 0), 0);
    const weight = Number(batch) > 0 ? Number(batch) : raw;
    const s = sum(items.map(it => scale(it.per100, Number(it.amount) || 0)));
    const per100 = {}, p = [];
    for (const k of KEYS) {
      const none = s.missing[k] === items.length;
      per100[k] = (!weight || none) ? null : s.total[k] / weight * 100;
      if (!none && (s.missing[k] || s.partial[k])) p.push(k);
    }
    if (p.length) per100._p = p;
    return { per100, weight, raw };
  }
  function round(v, unit) {
    if (v === null || v === undefined || isNaN(v)) return '';
    if (unit === 'kcal') return String(Math.round(v));
    const a = Math.abs(v);
    return String(a >= 100 ? Math.round(v) : a >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);
  }

  /* ---------- nutrition label reading ---------- */
  const LABEL_WORDS = [
    ['satfat', /satur\w*(?:\s+fat)?/g], ['transfat', /\btrans(?:\s+fat)?\b/g],
    ['fat', /\b(?:total\s+)?fat\b|\blipides?\b/g], ['carbs', /carbohydrates?|glucides?/g],
    ['fibre', /\bfib(?:re|er)s?\b/g], ['sugars', /\bsugars?\b|\bsucres?\b/g],
    ['protein', /protein\w*/g], ['chol', /cholest\w*/g], ['sodium', /\bsodium\b/g],
    ['potassium', /\bpotassium\b/g], ['calcium', /\bcalcium\b/g], ['iron', /\biron\b|\bfer\b/g],
    ['kcal', /\bcalories\b/g],
    ['niacin', /\bniacine?\b/g], ['pantothenic', /pantoth\w*/g], ['b6', /\bb\s?6\b/g], ['b12', /\bb\s?12\b/g],
    ['caffeine', /\bcaff?eine\b/g]
  ];
  const MG_KEYS = new Set(['chol', 'sodium', 'potassium', 'calcium', 'iron', 'niacin', 'pantothenic', 'b6', 'caffeine']);
  const UG_KEYS = new Set(['b12']);          /* printed in µg, which text readers render as ug, pg, vo... */

  /* One reading of the table -> { serving, unit, servingLabel, vals } (vals are per serving). */
  function readLabelText(text) {
    let t = String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    t = t.replace(/\bo\s?(m?g)\b/g, '0 $1').replace(/(\d)\s?[,]\s?(\d)/g, '$1.$2').replace(/[|]/g, ' ');
    const res = { serving: null, unit: 'g', servingLabel: '', vals: {}, name: '' };
    const nm = String(text || '').match(/^\s*(?:name|nom)\s*:\s*(.+)$/im);      /* pasted blocks start with "Name: ..." */
    if (nm) { res.name = nm[1].trim(); t = t.replace(/^\s*(?:name|nom)\s*:.*$/m, ''); }

    let m = t.match(/(?:per|pour|par)\s+([^\n(]{0,40}?)\(\s*(\d+(?:\.\d+)?)\s*(g|ml)\s*\)/);
    if (m) { res.servingLabel = m[1].trim(); res.serving = num(m[2]); res.unit = m[3]; }
    else {
      m = t.match(/(?:per|pour|par)\s+(\d+(?:\.\d+)?)\s*(g|ml)\b/) || t.match(/\(\s*(\d+(?:\.\d+)?)\s*(g|ml)\s*\)/);
      if (m) { res.serving = num(m[1]); res.unit = m[2]; }
    }

    const hits = [];
    for (const [key, re] of LABEL_WORDS) {
      re.lastIndex = 0; let h;
      while ((h = re.exec(t))) hits.push({ key, start: h.index, end: h.index + h[0].length });
    }
    hits.sort((a, b) => a.start - b.start);
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (res.vals[h.key] !== undefined) continue;
      let stop = Math.min(t.length, h.end + 45);
      for (let j = i + 1; j < hits.length; j++) if (hits[j].start >= h.end) { stop = Math.min(stop, hits[j].start); break; }
      const seg = t.slice(h.end, stop).split('\n')[0];
      const wantMg = MG_KEYS.has(h.key), wantUg = UG_KEYS.has(h.key);
      const re = /(\d+(?:\.\d+)?)\s*(mg|g|%)?/g; let n;
      while ((n = re.exec(seg))) {
        if (h.key === 'kcal') { res.vals.kcal = num(n[1]); break; }   // "Calories 130   % Daily Value" is one printed line
        if (n[2] === '%') continue;                                  // a % daily value, not an amount
        if (wantMg && n[2] !== 'mg') continue;                       // "Calcium 2 %" style: no amount
        if (!wantMg && n[2] === 'mg') continue;
        if (wantUg && n[2] === 'g') continue;
        if (!n[2] && /^\s*%/.test(seg.slice(re.lastIndex))) continue;
        res.vals[h.key] = num(n[1]); break;
      }
    }
    return res;
  }

  /* text: what the text reader saw on a Nutrition Facts table (English, French or both), or an
     array of several readings of the same photo. Readings are merged: the first one that has a
     value wins, and a value two readings disagree on is listed in `warnings` under its key.
     Returns { serving, unit, servingLabel, vals (per serving), per100 (null until a serving
     size is known), found, warnings }. Never throws: unread fields are simply absent. */
  function parseLabel(text) {
    const reads = (Array.isArray(text) ? text : [text]).map(readLabelText);
    const res = { serving: null, unit: 'g', servingLabel: '', vals: {}, per100: null, found: 0, warnings: [], name: '' };
    for (const r of reads) {
      if (!res.name && r.name) res.name = r.name;
      if (!res.serving && r.serving) { res.serving = r.serving; res.unit = r.unit; res.servingLabel = r.servingLabel; }
      else if (res.serving && r.serving && r.serving !== res.serving && !res.warnings.includes('servingsize')) res.warnings.push('servingsize');
      for (const k of Object.keys(r.vals)) {
        if (res.vals[k] === undefined) res.vals[k] = r.vals[k];
        else if (res.vals[k] !== r.vals[k] && !res.warnings.includes(k)) res.warnings.push(k);
      }
    }
    res.found = Object.keys(res.vals).length;
    return labelChecks(res);
  }
  /* Sanity checks shared by the phone reader and the Gemini reader. Adds to res.warnings, sets per100. */
  function labelChecks(res) {
    const v = res.vals;
    if (v.kcal !== undefined && v.protein !== undefined && v.carbs !== undefined && v.fat !== undefined) {
      const est = 4 * v.protein + 4 * v.carbs + 9 * v.fat;
      if (Math.abs(est - v.kcal) > Math.max(25, 0.25 * v.kcal)) res.warnings.push('energy');
    }
    if (v.satfat !== undefined && v.fat !== undefined && v.satfat > v.fat + 0.5 && !res.warnings.includes('satfat')) res.warnings.push('satfat');
    if (v.sugars !== undefined && v.carbs !== undefined && v.sugars > v.carbs + 0.5 && !res.warnings.includes('sugars')) res.warnings.push('sugars');
    if (!res.serving) res.warnings.push('serving');
    if (res.serving) res.per100 = servingToPer100(res.vals, res.serving);
    return res;
  }

  /* ---------- label photo read by Gemini (since 1.6.0) ----------
     The order Arman asked for: read what the photo shows, take what is missing from a food he already has
     when it is the same product, and estimate only what is still missing. The model is asked for the three
     parts separately and the merge happens here, so the order cannot be bent by the model. */
  const AI_UNITS = { kcal: 'kcal', fat: 'g', satfat: 'g', transfat: 'g', carbs: 'g', fibre: 'g', sugars: 'g', protein: 'g', chol: 'mg',
    sodium: 'mg', potassium: 'mg', calcium: 'mg', iron: 'mg', niacin: 'mg', pantothenic: 'mg', b6: 'mg', b12: 'µg', caffeine: 'mg' };
  function labelPrompt(foods) {
    const mine = (foods || []).slice(0, 400).map(f => '- ' + JSON.stringify(f.name) + (f.code ? ' barcode ' + f.code : '') + ', serving ' + f.serving + ' ' + f.unit).join('\n');
    return [
      'You read one photo for a food diary kept in Canada (labels in English, French or both). Work in this order.',
      '',
      '1. READ. Copy what is printed: the Nutrition Facts table (Valeur nutritive) per serving as printed, the product name with brand',
      '   and flavour, the barcode digits, the serving size and the whole package size. Put in "printed" only numbers you can actually',
      '   read on the photo. Never guess there. When only a % daily value is printed for a nutrient, leave it out of "printed".',
      '',
      '2. MATCH. These are the packaged foods the owner already has:',
      mine || '(none yet)',
      '   If the photo is the same product as one of them (same barcode, or same product, brand and flavour), set "match" to its name',
      '   copied exactly from the list. A product that is only similar is not a match: then "match" is null.',
      '',
      '3. ESTIMATE. Only for nutrients that are neither in "printed" nor in the matched food, give your best estimate for the same',
      '   serving in "estimated" (a printed % daily value converted to an amount counts as an estimate). If the photo shows no',
      '   Nutrition Facts table at all (a plain food or a dish), estimate everything for one sensible serving and set',
      '   "serving_estimated" to true.',
      '',
      'Nutrient keys and units: ' + Object.keys(AI_UNITS).map(k => k + ' (' + AI_UNITS[k] + ')').join(', ') + '.',
      'kcal is Calories. carbs is total carbohydrate. Use numbers, not text. Leave out keys you have nothing for.',
      '',
      'Reply with JSON only, in this shape:',
      '{"name": "", "barcode": "", "serving": 0, "unit": "g or ml", "serving_label": "as printed, e.g. 3/4 cup", "package": 0,',
      ' "serving_estimated": false, "printed": {"kcal": 0}, "match": null, "estimated": {}}'
    ].join('\n');
  }
  /* text: the model's answer. foods: his packaged foods. Returns the shape of parseLabel, plus name, code, pack,
     match (the food, or null) and src: for each value, 'photo', 'match' or 'estimate'. Estimated values are listed
     in warnings so the form outlines them. Throws when the answer is not usable. */
  function readAI(text, foods) {
    let a;
    try { a = JSON.parse(String(text || '').replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '')); } catch (e) { a = null; }
    if (!a || typeof a !== 'object') throw new Error('the answer was not readable');
    const pos = x => { const n = typeof x === 'number' ? x : num(String(x === undefined || x === null ? '' : x)); return isFinite(n) && n >= 0 && x !== '' && x !== null ? n : undefined; };
    const pick = o => { const out = {}; if (o && typeof o === 'object') for (const k of Object.keys(AI_UNITS)) { const n = pos(o[k]); if (n !== undefined) out[k] = n; } return out; };
    const printed = pick(a.printed), estimated = pick(a.estimated);
    const code = normCode(a.barcode);
    const match = (foods || []).find(f => a.match && f.name === String(a.match).trim()) || (foods || []).find(f => a.match && norm(f.name) === norm(a.match))
      || (code && (foods || []).find(f => normCode(f.code) === code)) || null;
    const res = { serving: null, unit: 'g', servingLabel: '', vals: {}, per100: null, found: 0, warnings: [], name: '', code: code || '', pack: '', match, src: {} };
    const serving = pos(a.serving);
    if (serving > 0) { res.serving = serving; res.unit = a.unit === 'ml' ? 'ml' : 'g'; res.servingLabel = String(a.serving_label || '').trim(); if (a.serving_estimated) res.warnings.push('servingsize'); }
    else if (match) { res.serving = match.serving; res.unit = match.unit; res.servingLabel = match.servingLabel || ''; }
    /* Values from the matched food only fit when the serving is the same. */
    const sameServing = match && res.serving === match.serving && res.unit === match.unit;
    for (const k of Object.keys(AI_UNITS)) {
      if (printed[k] !== undefined) { res.vals[k] = printed[k]; res.src[k] = 'photo'; }
      else if (sameServing && match.vals && match.vals[k] !== undefined && match.vals[k] !== null && match.vals[k] !== '') { res.vals[k] = Number(match.vals[k]); res.src[k] = 'match'; }
      else if (estimated[k] !== undefined) { res.vals[k] = estimated[k]; res.src[k] = 'estimate'; res.warnings.push(k); }
    }
    res.name = match ? match.name : String(a.name || '').trim();
    const pack = pos(a.package); res.pack = pack > 0 ? pack : (match && match.pack > 0 ? match.pack : '');
    res.found = Object.keys(res.vals).length;
    return labelChecks(res);
  }
  /* vals are per serving; result is per 100 g or ml, with null for everything a label does not carry. */
  function servingToPer100(vals, serving) {
    const out = {};
    for (const k of KEYS) {
      const v = vals[k];
      out[k] = (v === undefined || v === null || v === '' || isNaN(v) || !(serving > 0)) ? null : Number(v) * 100 / serving;
    }
    return out;
  }

  /* ---------- dates ---------- */
  function ymd(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  /* Average per logged day over the 7 days ending on `date` (days with nothing logged are left out). */
  function weekAverage(log, date) {
    const from = addDays(date, -6), days = {};
    for (const e of log) if (e.date >= from && e.date <= date) (days[e.date] = days[e.date] || []).push(e.nut);
    const n = Object.keys(days).length, avg = {};
    for (const k of KEYS) avg[k] = n ? Object.values(days).reduce((a, d) => a + sum(d).total[k], 0) / n : 0;
    return { days: n, avg };
  }
  /* Copies diary entries to another day: new ids, same food, amount, time and frozen values. */
  function copyEntries(entries, date, newId) {
    return entries.map(e => Object.assign(JSON.parse(JSON.stringify(e)), { id: newId('e'), date }));
  }

  /* ---------- export tables ---------- */
  function logTable(log) {
    const head = ['date', 'time', 'food', 'amount', 'unit', 'source'].concat(NUTRIENTS.map(n => n.key + '_' + n.unit));
    const rows = log.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map(e =>
      [e.date, e.time || '', e.name, e.amount, e.unit, e.source || ''].concat(KEYS.map(k => cell(e.nut[k]))));
    return [head].concat(rows);
  }
  function dayTable(log) {
    const days = {};
    for (const e of log) (days[e.date] = days[e.date] || []).push(e.nut);
    const head = ['date', 'entries'].concat(NUTRIENTS.map(n => n.key + '_' + n.unit));
    return [head].concat(Object.keys(days).sort().map(d => {
      const s = sum(days[d]);
      return [d, s.count].concat(KEYS.map(k => cell(s.total[k])));
    }));
  }
  function cell(v) { return (v === null || v === undefined) ? '' : Math.round(v * 1000) / 1000; }

  /* ---------- .xlsx writer (no library) ----------
     sheets: [{ name, rows: [[cell,...],...] }]. Numbers are written as numbers, so the file
     opens correctly whatever the spreadsheet's language is (the old app broke on French commas). */
  function xlsx(sheets) {
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    const col = i => { let s = ''; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; };
    const sheetXml = rows => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      rows.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => {
        const ref = col(ci) + (ri + 1);
        if (v === '' || v === null || v === undefined) return '';
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"><v>' + v + '</v></c>';
        return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      }).join('') + '</row>').join('') + '</sheetData></worksheet>';
    const files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        sheets.map((s, i) => '<sheet name="' + esc(s.name).slice(0, 31) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '</Relationships>']
    ].concat(sheets.map((s, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s.rows)]));
    return zip(files);
  }
  let CRC = null;
  function crc32(b) {
    if (!CRC) { CRC = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  /* Stored (uncompressed) zip: enough for a spreadsheet of a few thousand rows. */
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    for (const [name, text] of files) {
      const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const common = [].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(nb.length), u16(0));
      const local = Uint8Array.from([0x50, 0x4B, 3, 4].concat(common));
      parts.push(local, nb, data);
      central.push(Uint8Array.from([0x50, 0x4B, 1, 2].concat(u16(20), common, u16(0), u16(0), u16(0), u32(0), u32(offset))), nb);
      offset += local.length + nb.length + data.length;
    }
    const csize = central.reduce((a, p) => a + p.length, 0);
    const end = Uint8Array.from([0x50, 0x4B, 5, 6].concat(u16(0), u16(0), u16(files.length), u16(files.length), u32(csize), u32(offset), u16(0)));
    const all = parts.concat(central, [end]);
    const out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
    let o = 0; for (const p of all) { out.set(p, o); o += p.length; }
    return out;
  }

  /* Macro targets follow the calorie target. Protein is set in grams (it depends on body weight,
     not on calories). Fat keeps its share of calories: 70 g of 2000 kcal by default. Carbs are what
     is left, so protein*4 + fat*9 + carbs*4 always equals the calorie target. */
  const FAT_SHARE = 70 * 9 / 2000;
  function macroTargets(kcal, protein, fat) {
    if (!(fat > 0)) fat = Math.round(kcal * FAT_SHARE / 9);
    const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
    return { protein, fat, carbs };
  }

  /* ---------- Google Sheet sync (since 1.4.0) ----------
     The sheet is optional. Four tabs: three copies the app keeps up to date (diary, recipes, packaged foods),
     and an inbox where Claude or Arman adds rows that the app takes in and then deletes.
     Rows are objects keyed by column name: the backend creates any column it does not know yet. */
  const TABS = { diary: 'Food diary', recipes: 'Food recipes', foods: 'Food packaged', inbox: 'Food inbox' };
  const r1 = v => (v === null || v === undefined || !isFinite(v)) ? '' : Math.round(v * 10) / 10;
  function diaryRow(e) {
    const row = { id: e.id, date: e.date, time: e.time || '', food: e.name, amount: r1(e.amount), unit: e.unit,
      how_much: e.measure ? r1(e.qty) + ' x ' + e.measure : '', source: e.source || '' };
    for (const n of NUTRIENTS) row[n.key + '_' + n.unit] = cell(e.nut[n.key]);
    return row;
  }
  function recipeRow(r) {
    const p = r.portion_g > 0 ? scale(r.per100, r.portion_g) : {};
    return { id: r.id, name: r.name, portion_g: r.portion_g || '', batch_g: r1(r.weight), portions: r.portion_g > 0 ? r1(r.weight / r.portion_g) : '',
      kcal_per_portion: r1(p.kcal), protein_per_portion: r1(p.protein), carbs_per_portion: r1(p.carbs), fat_per_portion: r1(p.fat), fibre_per_portion: r1(p.fibre),
      kcal_per_100g: r1(r.per100.kcal), protein_per_100g: r1(r.per100.protein),
      ingredients: (r.items || []).map(it => it.name + ' ' + r1(it.amount) + ' ' + it.unit).join('; ') };
  }
  function foodRow(f) {
    const row = { id: f.id, name: f.name, barcode: f.code || '', unit: f.unit, serving: f.serving, serving_name: f.servingLabel || '', package: f.pack || '' };
    for (const k of LABEL_KEYS.concat(EXTRA_LABEL_KEYS)) row[k + '_per_serving'] = f.vals[k] === undefined ? '' : f.vals[k];
    /* Since 1.6.0: who read the values, and which ones were estimated or taken from another of his foods. */
    const src = (f.read && f.read.src) || {}, keys = w => Object.keys(src).filter(k => src[k] === w).join(', ');
    row.read_by = f.read && f.read.by ? f.read.by + (f.read.model ? ' (' + f.read.model + ')' : '') : '';
    row.estimated = keys('estimate'); row.from_saved_food = keys('match');
    return row;
  }
  /* A short fingerprint of a row, to send only what changed since the last sync. */
  function rowHash(row) {
    const s = JSON.stringify(Object.keys(row).sort().map(k => [k, row[k]]));
    let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36) + s.length.toString(36);
  }
  /* rows: what the app has now. sent: { id: hash } of what the sheet holds.
     upserts: rows to (re)write; removes: ids to delete first (changed or gone); next: the new { id: hash }. */
  function syncPlan(rows, sent) {
    sent = sent || {};
    const upserts = [], removes = [], next = {}, seen = new Set();
    for (const row of rows) {
      const hsh = rowHash(row); next[row.id] = hsh; seen.add(row.id);
      if (sent[row.id] !== hsh) { upserts.push(row); if (sent[row.id]) removes.push(row.id); }
    }
    for (const id of Object.keys(sent)) if (!seen.has(id)) removes.push(id);
    return { upserts, removes, next };
  }
  /* The read action returns headers + arrays; turn them into objects, skipping empty lines. */
  function tableRows(headers, rows) {
    const keys = (headers || []).map(x => String(x).trim().toLowerCase());
    return (rows || []).map(r => { const o = {}; keys.forEach((k, i) => { if (k) o[k] = r[i] === null || r[i] === undefined ? '' : String(r[i]).trim(); }); return o; })
      .filter(o => Object.values(o).some(v => v !== ''));
  }
  /* The connection can be pasted as the receipts app's link (...#c=...), or as the web app URL and the token. */
  function parseConnection(text) {
    const t = String(text || '').trim();
    const m = t.match(/[#&]c=([A-Za-z0-9_-]+)/);
    if (m) {
      try {
        const b = m[1].replace(/-/g, '+').replace(/_/g, '/');
        const raw = typeof atob === 'function' ? atob(b) : Buffer.from(b, 'base64').toString('binary');
        const c = JSON.parse(decodeURIComponent(escape(raw)));
        if (c.u && c.t) return { url: String(c.u), token: String(c.t) };
      } catch (e) { return null; }
    }
    const url = (t.match(/https:\/\/script\.google(?:usercontent)?\.com\/\S+?\/exec\b/) || [])[0];
    const token = t.replace(url || '', ' ').split(/\s+/).find(w => /^[A-Za-z0-9]{20,}$/.test(w));
    return url && token ? { url, token } : null;
  }
  /* A diary line from the inbox: "390 g Mercimek", "2 eggs", or {"code":2683,"g":130} / {"name":"Mercimek","g":390}. */
  function parseInboxLog(data) {
    const t = String(data || '').trim();
    if (t.startsWith('{')) {
      let d; try { d = JSON.parse(t); } catch (e) { return null; }
      const g = Number(d.g || d.ml); if (!(g > 0)) return null;
      return { code: d.code ? Number(d.code) : null, query: d.name ? String(d.name) : '', parsed: { amount: g, unit: d.ml ? 'ml' : 'g' } };
    }
    const p = parseQuick(t); return p.query ? { code: null, query: p.query, parsed: p } : null;
  }

  /* Dates and times read back from the sheet. A cell the sheet turned into a date or a time comes back
     as 2026-11-29T00:00:00 or 1899-12-30T19:30:00. '' when it cannot be read. */
  function sheetDate(v) { const m = String(v || '').trim().match(/^(\d{4}-\d{2}-\d{2})/); return m && !m[1].startsWith('1899') ? m[1] : ''; }
  function sheetTime(v) { const m = String(v || '').trim().match(/(?:^|T)(\d{1,2})[:h](\d{2})/); return m ? m[1].padStart(2, '0') + ':' + m[2] : ''; }

  /* ---------- Food diary tab, sheet to app (since 1.5.0) ----------
     The columns a person or Claude may change in the Food diary tab: date, time, food, amount, unit.
     The rest (how_much, source, nutrients) is written by the app and ignored when read back. */
  function diaryKey(r) {
    const a = r.amount === '' || r.amount === null || r.amount === undefined ? NaN : num(r.amount);
    return [sheetDate(r.date), sheetTime(r.time), norm(r.food), isFinite(a) ? Math.round(a * 10) / 10 : '', String(r.unit || '').trim().toLowerCase()].join('|');
  }
  /* rows: the Food diary tab (tableRows). entries: the diary on the phone. sent: { id: hash } of rows the app wrote.
     seen: { id: diaryKey } of the same rows as written. The sheet wins when both changed.
     - a row whose id is not on the phone and was never sent: added on the sheet -> adds
     - a row whose editable columns differ from what the app wrote: edited on the sheet -> edits
     - an id the app sent that is no longer in the tab: deleted on the sheet -> deletes
     - a row the app sent and then deleted on the phone, unchanged on the sheet: left alone (the push removes it)
     - rows with an error wait for a fix (they still count as present); rows without an id cannot be matched.
     rewrite: ids the sheet holds in a form the app did not note (duplicates, a sync cut off), to be written again. */
  function diaryPull(rows, entries, sent, seen) {
    sent = sent || {}; seen = seen || {};
    const byId = new Map(entries.map(e => [e.id, e])), last = new Map(), count = {};
    const out = { adds: [], edits: [], deletes: [], rewrite: [], waiting: 0, noId: 0 };
    for (const r of rows) {
      const id = String(r.id || '').trim();
      if (!id) { out.noId++; continue; }
      count[id] = (count[id] || 0) + 1; last.set(id, r);                 /* the same id twice: the lower row wins */
    }
    for (const [id, r] of last) {
      if (r.error) { out.waiting++; continue; }
      const k = diaryKey(r), e = byId.get(id);
      if (!e) {
        if (!sent[id] || (seen[id] && seen[id] !== k)) out.adds.push(r);
        continue;
      }
      const appRow = diaryRow(e);
      if (k !== diaryKey(appRow)) {
        const sheetChanged = seen[id] ? seen[id] !== k : rowHash(appRow) === sent[id];
        if (sheetChanged) { out.edits.push({ entry: e, row: r }); continue; }
      }
      if (!sent[id] || count[id] > 1) out.rewrite.push(id);
    }
    for (const e of entries) if (sent[e.id] && !last.has(e.id)) out.deletes.push(e.id);
    return out;
  }

  return { NUTRIENTS, KEYS, macroTargets, LABEL_KEYS, EXTRA_LABEL_KEYS, norm, num, parseQuick, density, pieceMeasure, amountFor, normCode,
    indexItem, search, scale, sum, recipePer100, round, parseLabel, labelPrompt, readAI, servingToPer100, ymd, addDays, weekAverage, copyEntries,
    logTable, dayTable, xlsx, TABS, diaryRow, recipeRow, foodRow, rowHash, syncPlan, tableRows, parseConnection, parseInboxLog,
    sheetDate, sheetTime, diaryKey, diaryPull };
})();
if (typeof module !== 'undefined') module.exports = F;
