/* ═══════════════════════════════════════════════════
   📋 MY TO-DO LIST (Marcos 12/4/2026: "a site where the list of what each kid has left to finish pops up for them with a link
   to each assignment"). This page works out each student's list with 📋 Who Owes What's own rules (oweOf, ☑️ What counts, the
   📌 assignments) and sends it to the hidden sheet tab todo-list: one row per student, kept up to date in place (a fixed
   Session ID, done:false), the list as JSON in Wrong Questions. The My To-Do List site reads that tab.
   - 12/9 (Marcos: "They should show the exact same things"): exactly Who Owes What's cards (oweBlocksNow + oweListed, its
     time menu included — 2 weeks unless Mr. O picks another on this computer), the 📌 division assignments and the 🏟️ IXL Arena
     too. A list item is one site, so two cards on one site would share an item (none do on the 12/9 sheet).
   - Every 15 s: the lists are worked out again and only the ones that changed are sent (read back, sent again if missing).
     Nothing is sent until the sheet's data and every 📌 assignment tab have been read.
   - The ~order row on the same tab is Mr. O's order (the site's Teacher screen, or ⬆️⬇️ Order on Who Owes What); a
     "~order|<student>" row is one student's own order (⬆️⬇️ under their name on Who Owes What).
   Its own file, like mult.js: if it does not load, every other page works as before.
═══════════════════════════════════════════════════ */
const TODO_GAME = 'todo-list', TODO_MAX = 1e15, TODO_TICK_MS = 15000;
HIDDEN_GAMES.add(TODO_GAME);   // not an assignment: off the Overview, the tabs, Who Owes What
HOME_SKIP.add(TODO_GAME);      // and off 🏡 Home Practice (its rows carry student names)

// 🏟️ IXL ARENA (12/9): Who Owes What's own block (index.html OWE_ARENA_BLOCK, oweArenaOf) — the same chip there, an item here.

// The site a block's work is on (the To-Do List site's own keys, js/sites.js). First match wins.
const TODO_SITE_RULES = [
  [/^mod8/, 'math-module-8'], [/^mod5/, 'math-module-5'], [/^mod4/, 'math-module-4'], [/^mod3/, 'math-module-3'], [/^mod2/, 'math-module-2'], [/^mod1/, 'math-module-1'],
  [/^nbt/, 'sbac-base-ten'], [/^if[abrw]-/, 'sbac-inferences-info'], [/^ri[abrw]-/, 'sbac-read-informational'], [/^lf[abrw]-/, 'sbac-listening'],
  [/^ixl-teacher$/, 'ixl-teacher'],   // 12/23: his saved order holds 'portal:ixl-teacher', from a dashboard page opened before the IXL card was added
  [/^ag-/, 'the-ant-and-the-grasshopper'], [/^lab-/, 'the-lab'], [/^qps-/, 'qps-literacy-hub'],   // 12/23: it was "Another site" on 7 lists
  [/^aa-/, 'animal-adaptations'], [/^ds-/, 'dollars-and-sense'], [/^talent-/, 'the-talent-show'], [/^awoc-/, 'a-world-of-change'],
  [/^energymotion-/, 'science-energy-and-motion'], [/^startstop-/, 'science-starting-and-stopping'],
  [/^rounding2-/, 'rounding-numberline'], [/^rounding-/, 'rounding-mechanics'],
  [/^rliab/, 'sbac-read-literary'], [/^rad_quiz1$/, 'rad-online-quiz-1'], [/^gk-/, 'gk-hub'], [/^pos-/, 'parts-of-speech-hq'],
  [/^ilfiab/, 'sbac-inferences-lit'], [/^il[abrw]-/, 'sbac-inferences-lit'], [/^pvfiab/, 'sbac-place-value'], [/^pv[abrw]-/, 'sbac-place-value'], [/^rad-practice-/, 'rad-practice'],   // found by the 12/4 dry run
  [/^vocab-/, 'vocab-practice'], [/^atq-/, 'after-the-qps'],
];
// 12/23: a saved order can still hold a site's old 'portal:<game>' key, from before it had a rule above: that is the site
const todoSiteKey = k => { const m = /^portal:(.+)$/.exec(k), rule = m && TODO_SITE_RULES.find(([re]) => re.test(m[1])); return rule ? rule[1] : k; };
// A test (12/4, Marcos: "the one thing I want grayed out are tests and SBAC practices. Everything else can be done from
// home"): a game whose key is a test's (mod5t-test, nbta-test, ifa-test, ds-test-vocab, mod1a-test …). An item whose words
// are all about a test is sent with test: true; the kids' site grays it out away from school (SBAC by its site).
const todoIsTest = g => /-test(-|$)/.test(g);
const todoAllTests = parts => parts.length > 0 && parts.every(p => p.games.length > 0 && p.games.every(todoIsTest));
function todoSiteOf(b) {
  if (b.facts) return 'math-fact-review';
  if (b.mult) return 'multi-digit-multiplication';
  if (b.div) return 'multi-digit-division';   // 12/9: ➗ the 📌 division assignments, as on Who Owes What
  if (b.arena) return 'ixl-arena';
  if (b.ixlt) return 'ixl-teacher';   // 📌 12/23
  if (b.lexia) return 'lexia';        // 📗 12/23
  if (b.gk) return 'gk-hub';
  const g = b.game || b.members[0] || '';
  // 12/8: Find The Proof uses Inference Practice's level code (it is in INFP_GAMES), but it is its own site
  if (g === 'find-the-proof') return 'find-the-proof';
  // 12/10: so is Main Idea and Supporting Details (the same level code) — its own site
  if (g === 'main-idea-and-supporting-details') return 'main-idea-and-supporting-details';
  // 12/9: so is R.A.D. Practice (its levels use the same code) — its own site, by TODO_SITE_RULES
  if (INFP_GAMES.includes(g) && !RADP_GAMES.includes(g)) return 'inference-practice';
  const rule = TODO_SITE_RULES.find(([re]) => re.test(g));
  return rule ? rule[1] : 'portal:' + g;   // a site not known yet: the To-Do List site sends the kid to the class portal
}

// ── The words a student reads (FK ≤ 3: short sentences, the part's own name, never a code) ──
const todoPlain = s => String(s).replace(/[\p{Extended_Pictographic}️‍]/gu, '').replace(/\s+/g, ' ').trim();
const todoUp = s => s.charAt(0).toUpperCase() + s.slice(1);
const todoBest = v => (v && v.best ? `Your best try was ${v.best.pct}%.` : '');
// The same line twice (two Second Chance lists of 5 facts) is said once: "… Do this 2 times."
function todoMore(lines, n) {
  const seen = [];
  lines.forEach(l => { const s = seen.find(x => x.l === l); if (s) s.k++; else seen.push({ l, k: 1 }); });
  const out = seen.map(s => (s.k > 1 ? `${s.l} Do this ${s.k} times.` : s.l));
  const more = out.slice(n).reduce((t, l, i) => t + seen[n + i].k, 0);
  return out.length > n ? [...out.slice(0, n), `And ${more} more after that.`] : out;
}
// A part's own name, said as a name (the dry run 12/4 read "Start with 1. Nouns · Learn." and "Finish 6. Is It R.A.D.?."):
// the step number and emoji off, "·" said as ":", in quotes, the sentence's end inside them.
const todoBare = label => todoPlain(label).replace(/^\d+\.\s*/, '').replace(/\s+·\s+/g, ': ');
const todoEnd = label => { const n = todoBare(label); return /[.?!]$/.test(n) ? `"${n}"` : `"${n}."`; };   // the name ends the sentence
const todoMid = label => `"${todoBare(label)}"`;                                                          // the sentence goes on

function todoFactLine(a) {
  if (a.facts) return `Second Chance: ${a.facts.length} ${a.facts.length === 1 ? 'fact' : 'facts'} you missed. Get ${a.goal} right.`;
  return `${todoUp(FACT_OPS[a.op].word)}: ${a.set}. Get ${a.goal} right.`;
}
function todoAssigned(open, line, started) {
  const first = open[0];
  return { lines: todoMore(open.map(line), 3), note: first.right ? `You have ${first.right} right so far.` : '',
    state: open.some(started) ? 'working' : 'none' };
}
// A unit's parts by their own names (Inferences (Info): Warm Up · Review · Test A · Test B)
function todoUnitNames(u) {
  const N = u.names || {}, w = N.warmUp || 'Warm-Up';
  const a = N.practice ? `the ${N.practice}` : u.practiceB ? 'Practice A' : 'the Practice';
  const b = u.practiceB ? 'Practice B' : a;
  return { w: `the ${w}`, a, b, first: u.preWarmUp ? 'the Pre-Warm-Up' : u.warmUp ? `the ${w}` : a };
}
// unitStage's stages, said to a student
const TODO_UNIT = {
  readyTest:   (v, n, u, test) => [`Take ${test}.`],
  stuckReview: v => ['Do the Review again.', todoBest(v)],
  readyReview: () => ['Do the Review next.'],
  needA:       (v, n) => [`Do ${n.a} first.`],
  stuckB:      (v, n) => [`Do ${n.b} again.`, todoBest(v)],
  readyB:      (v, n) => [`Do ${n.b} next.`],
  stuckA:      (v, n) => [`Do ${n.a} again.`, todoBest(v)],
  readyA:      (v, n) => [`Do ${n.a} next.`],
  stuckW:      (v, n) => [`Do ${n.w} again.`, todoBest(v)],
  needZ:       () => ['Do the Pre-Warm-Up first.'],
};
function todoUnitWords(unit, name, ctx, o, test) {
  const [stage, v] = unitStage(unit, ctx.tallyOf(unit), name), n = todoUnitNames(unit);
  if (TODO_UNIT[stage]) { const [line, note] = TODO_UNIT[stage](v, n, unit, test); return { lines: [line], note: note || '', test: stage === 'readyTest' }; }
  return { lines: [o.state === 'working' ? 'Finish the part you started.' : `Start with ${n.first}.`], note: '' };
}
// Parts done in order (gated steps, levels): the one to do now. A unit's steps (its Test not given yet) by the unit's own
// names ("the Warm-Up", "the Practice"), any other part by its name in quotes.
function todoInOrder(parts, name, ctx, o, unit) {
  // 12/9: Inference Practice's step is an activity AT A LEVEL, on the merry-go-round's path: "Level 2: Prove It" (the level
  // first, so a name that ends in "?" still ends the quote: "Level 3: How Does the Character Feel?")
  const at = parts[0] && parts[0].leveled ? oweLevelNext(parts, name, ctx) : null;
  const left = parts.filter(p => oweCounts(p, ctx) && !p.done(name));
  const part = at ? at.part : left[0] || parts[0], label = at ? `Level ${at.level} · ${todoBare(part.label)}` : part.label;
  let mid = todoMid(label), end = todoEnd(label);
  if (unit) {
    const n = todoUnitNames(unit), g = part.games[0];
    const said = g === unit.preWarmUp ? 'the Pre-Warm-Up' : g === unit.warmUp ? n.w : g === unit.practiceA ? n.a : g === unit.practiceB ? n.b : g === unit.review ? 'the Review' : null;
    if (said) { mid = said; end = `${said}.`; }
  }
  const line = o.state === 'retry' ? `Do ${mid} again.` : o.state === 'working' ? `Finish ${end}`
    : o.state === 'next' ? `Do ${mid} next.` : `Start with ${end}`;
  return { lines: [todoUp(line)], note: '', test: todoAllTests([part]) };
}
// Who Owes What's "a Form (A, B or C)" (any one form of a part counts)
const todoPart = label => (/^a Form \(A, B or C\)$/.test(label) ? 'Do one Form: A, B or C.' : `Do ${todoEnd(label)}`);
// "📝 Test Words: Shapes & Measuring" → "Take the Test Words quiz: Shapes & Measuring."
function todoQuiz(subject) {
  const n = todoPlain(GK_QUIZZES[subject] || subject), tw = /^Test Words: (.+)$/.exec(n);
  return tw ? `Take the Test Words quiz: ${tw[1]}.` : `Take the ${n} quiz.`;
}
// One block that Who Owes What lists for this student (o = its { detail, state }) → the words for the student
function todoWords(b, o, name, ctx) {
  const parts = ctx.partsOf(b);
  if (b.facts) return todoAssigned(factAssignItemsOf(name).filter(a => !a.done), todoFactLine, a => a.right > 0 || a.answered > 0);
  if (b.mult) return todoAssigned(multItemsOf(name).filter(a => !a.done), a => `${a.way}: ${a.size.replace(/×/g, 'times')}. Get ${a.goal} right.`, a => a.answered > 0);
  // ➗ 12/9: "Long Division: 3-digit divided by 1-digit, with remainders. Get 5 right." (the Area Model always comes out even)
  if (b.div) return todoAssigned(divItemsOf(name).filter(a => !a.done),
    a => `${a.way}: ${a.size.replace(/÷/g, 'divided by')}${a.way === DIV_EVEN_WAY ? '' : `, ${a.rem.toLowerCase()}`}. Get ${a.goal} right.`, a => a.answered > 0);
  // 🏟️ the IXL Arena: a line per subject, then IXL's own steps
  if (b.arena) {
    const owed = oweArenaOwed(name);
    return { lines: owed.map(([k]) => `Go to the Arena for ${OWE_ARENA_SUBJECT[k]}.`), note: 'Sign in to IXL. Click Assessment. Then click Step into the arena.', state: oweArenaState(owed) };
  }
  // 📌 IXL: From Your Teacher: a line per subject with a lesson still open (no number: it changes the moment one is finished)
  if (b.ixlt) {
    const owed = oweIxltOwed(name);
    return { lines: owed.map(([k]) => `Finish all your ${OWE_ARENA_SUBJECT[k]} lessons.`), note: 'Sign in to IXL. Click From your teacher. Finish every lesson on that list.', state: oweIxltState(owed) };
  }
  if (b.lexia) return { lines: [`Get ${OWE_LEXIA_UNITS} units this week.`], note: 'Sign in to ClassLink. Then click Lexia.' };
  if (b.gk) {
    const open = gkAssignItemsOf(name).filter(a => !a.done);
    return { lines: todoMore(open.map(a => todoQuiz(a.subject)), 3), note: '', state: open.some(gkStartedSince) ? 'working' : 'none' };
  }
  if (parts[0].unit) {
    const unit = parts[0].unit, forms = parts.filter(p => p.unit), steps = parts.filter(p => !p.unit);
    if (!forms.some(p => oweCounts(p, ctx))) return todoInOrder(steps, name, ctx, o, unit);   // the Test not given (or left off): its steps
    const owed = forms.filter(p => oweCounts(p, ctx) && !p.done(name));
    const test = unit.eachTest ? todoPlain(owed[0].label) : 'the Test';
    if (unit.eachTest && owed.length < forms.filter(p => oweCounts(p, ctx)).length) return { lines: [`Take ${test}.`], note: '', test: true };   // Test A done: Test B
    return todoUnitWords(unit, name, ctx, o, test);
  }
  if (!b.fam) {
    const line = o.state === 'retry' ? 'Try again for a better score.' : o.state === 'working' ? 'Finish where you left off.' : 'Start at the beginning.';
    return { lines: [line], note: '', test: todoIsTest(b.game) };
  }
  if (parts[0].step) return todoInOrder(parts, name, ctx, o);
  const left = parts.filter(p => oweCounts(p, ctx) && !p.done(name));
  return { lines: todoMore(left.map(p => todoPart(p.label)), 3), note: '', test: todoAllTests(left) };
}

// Who Owes What's blocks (12/9, Marcos: "They should show the exact same things"): its very cards, its menu's time (1 / 2 / 4
// weeks / everything) and its "listed" rule — index.html oweBlocksNow + oweListed; ☑️ What counts' skips and adds the same
function todoBlocks() {
  return oweBlocksNow();
}
function todoCtx(blocks) {
  return oweCtx(blocks);   // Who Owes What's own: the same given, left off and added (12/8) parts
}
// Every student's list: [{ site, mine, lines, state, note }], one item per site (two blocks on one site share an item)
function todoLists() {
  const all = todoBlocks(), ctx = todoCtx(all), blocks = oweListed(all, ctx), clears = oweClears(), out = new Map();
  STUDENT_ROSTER.forEach(name => {
    const items = [];
    blocks.forEach(b => {
      const o = oweOf(b, name, ctx);
      if (!o || oweCleared(b, name, o, clears)) return;   // 12/9: ✕ on Who Owes What took it off this student's list
      const w = todoWords(b, o, name, ctx), site = todoSiteOf(b), same = items.find(it => it.site === site);
      const lines = w.lines.filter(Boolean);
      if (same) { same.lines = [...same.lines, ...lines].slice(0, 6); same.mine = same.mine || !!(b.facts || b.mult || b.div || b.gk || b.arena || b.ixlt || b.lexia); if (!same.note) same.note = w.note; if (!w.test) delete same.test; return; }
      items.push({ site, mine: !!(b.facts || b.mult || b.div || b.gk || b.arena || b.ixlt || b.lexia), lines, state: w.state || o.state, note: w.note || '', ...(w.test ? { test: true } : {}) });
    });
    out.set(name, items);
  });
  return out;
}

// ── Sending ──
// The tab is looked at again every minute (another computer's dashboard may have written an older list over a row), and
// each send's time is later than anything already on that row, so the newest list is the one the sheet keeps.
const TODO_REREAD_MS = 60000;
let todoOnTab = null;              // name → the items JSON the tab holds (null = not read yet)
let todoScore = new Map();         // name → the row's time (score) on the tab
let todoReadAt = 0, todoBusy = false, todoLastOk = 0, todoMsg = '', todoSendAnyway = false;
const todoLanded = (rows, sent) => sent.filter(s => (rows || []).some(r => r.name === s.name && Number(r.score) >= s.score));
async function todoRead() {
  try {
    const rows = await (await fetch(`${SHEET_URL}?action=leaderboard&game=${TODO_GAME}`, { cache: 'no-store' })).json();
    return Array.isArray(rows) ? rows : null;
  } catch (e) { return null; }
}
async function todoPost(rows) {
  await Promise.all(rows.map(r => fetch(SHEET_URL, {
    method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'submit', game: TODO_GAME, sessionId: r.sessionId, name: r.name, form: 'list', score: r.score, maxScore: TODO_MAX,
      correct: 0, total: 0, percent: 0, done: false, tabSwitches: 0, wrongQuestions: r.wrongQuestions })
  }).catch(() => {})));
}
// ⬆️⬇️ Mr. O's order: the ~order row My To-Do List's Teacher screen saves on this same tab (a list of site keys). The kids' site
// sorts every list by it; Who Owes What sorts each student's chips by it too (12/9, Marcos: "the order on my work owed for each
// kid should be the same order on their my to do lists"). The same rule as the site's js/list.js cleanOrder + sortItems:
// the sites he placed first, in his order; the rest after, in the dashboard's order. Read with the tab (every minute).
let todoOrder = null, todoOrderKey = 'null';
// ⬆️⬇️ one student's own order (12/9): one more row on the same tab, name "~order|<student>", read with the tab like ~order
const TODO_KID_ORDER = '~order|';
const todoKidOrders = new Map();   // student → [site keys] placed for that student alone (from the sheet, or a move made here)
function todoOrderOf(rows, rowName) {
  const row = (rows || []).find(r => r && r.name === rowName);
  let data = row ? row.wrongQuestions : null;
  if (typeof data === 'string') { if (!data.trim()) return null; try { data = JSON.parse(data); } catch (e) { return null; } }
  if (!Array.isArray(data)) return null;
  const seen = new Set();
  const keys = data.map(k => (typeof k === 'string' ? todoSiteKey(k.trim().slice(0, 60)) : '')).filter(k => k && !seen.has(k) && seen.add(k));
  return keys.length ? keys.slice(0, 80) : null;
}
const todoOrderFrom = rows => todoOrderOf(rows, '~order');
function todoNoteOrder(rows) {
  let changed = false;
  if (!todoOrderBusy()) {   // a move made on this page is still being saved: the sheet catches up first
    const order = todoOrderFrom(rows), key = JSON.stringify(order);
    if (key !== todoOrderKey) { todoOrder = order; todoOrderKey = key; changed = true; }
  }
  STUDENT_ROSTER.forEach(name => {   // each student's own order, the same way
    if (todoKidBusy(name)) return;
    const order = todoOrderOf(rows, TODO_KID_ORDER + name);
    if (JSON.stringify(order) === JSON.stringify(todoKidOrders.get(name) || null)) return;
    if (order) todoKidOrders.set(name, order); else todoKidOrders.delete(name);
    changed = true;
  });
  if (changed && Object.keys(dashData).length && typeof renderOwed === 'function') renderOwed();   // Who Owes What in the new order
}
// a new array: the sites in `order` first, in that order; the rest after, as they were. siteOf(x) = x's site key
function todoSortBy(order, list, siteOf) {
  if (!order || !order.length) return list.slice();
  const at = x => { const i = order.indexOf(siteOf(x)); return i < 0 ? order.length : i; };
  return list.map((x, i) => ({ x, i })).sort((a, b) => at(a.x) - at(b.x) || a.i - b.i).map(o => o.x);
}
// a new array in Mr. O's order
const todoSorted = (list, siteOf) => todoSortBy(todoOrder, list, siteOf);
// one student's list: the sites placed for that student first, in that order; the rest in the class order (the kids' site:
// js/list.js ordered, the same rule)
const todoSortedFor = (name, list, siteOf) => todoSortBy(todoKidOrders.get(name), todoSorted(list, siteOf), siteOf);
// ⬆️⬇️ THE ORDER PANEL on Who Owes What (12/9, Marcos: "can i change the order from my who owes pages too?"): the same rows, moves
// and saved row as My To-Do List's Teacher screen (its js/order-editor.js + js/list.js saveOrder): one row per site on a list now,
// Up / Down / To the top, saved a moment after the last click, "Back to the dashboard's order". A move on either page is the order.
const TODO_ORDER_SAVE_MS = 700;
let todoOrderOpen = false, todoOrderMsg = '', todoOrderTimer = null, todoOrderSaving = 0, todoOrderInFlight = 0;
const todoOrderBusy = () => !!todoOrderTimer || todoOrderInFlight > 0;
function todoOrderRows() {
  const pos = {}, counts = {}, mine = {};
  let lists = new Map();
  try { lists = todoLists(); } catch (e) { /* the lists could not be worked out: no rows */ }
  lists.forEach(items => items.forEach((it, i) => { counts[it.site] = (counts[it.site] || 0) + 1; pos[it.site] = (pos[it.site] || 0) + i; if (it.mine) mine[it.site] = true; }));
  const onLists = Object.keys(counts).sort((a, b) => pos[a] / counts[a] - pos[b] / counts[b] || counts[b] - counts[a] || a.localeCompare(b));
  return { shown: todoSorted(onLists, k => k), counts, mine };
}
function todoSiteLabels() {   // site key → the name its first card on Who Owes What has
  const labelOf = {};
  oweBlocksNow().forEach(b => { const k = todoSiteOf(b); if (!labelOf[k]) labelOf[k] = b.label; });
  return labelOf;
}
function todoOrderPanelHtml() {
  const { shown, counts, mine } = todoOrderRows(), saved = todoOrder, labelOf = todoSiteLabels();
  const btn = (k, how, text, off) => `<button type="button" class="todo-order-btn" data-tmove="${how}" data-site="${escHtml(k)}"${off ? ' disabled' : ''}>${text}</button>`;
  const row = (k, i) => `<li class="todo-order-row" data-site="${escHtml(k)}"><span class="todo-order-num">${i + 1}</span><span class="todo-order-name">${escHtml(labelOf[k] || k)}` +
    `<small>On ${counts[k]} ${counts[k] === 1 ? "student's list" : "students' lists"}${mine[k] ? ' · 📌 your assignments' : ''}${saved && !saved.includes(k) ? ' · 🆕 new — move it where you want it' : ''}</small></span>` +
    btn(k, 'up', '⬆️ Up', i === 0) + btn(k, 'down', '⬇️ Down', i === shown.length - 1) + btn(k, 'top', '⏫ To the top', i === 0) + '</li>';
  return `<details class="owe-pick todo-order" id="todoOrderPanel"${todoOrderOpen ? ' open' : ''}><summary>⬆️⬇️ Order — the same on Who Owes What and every student's To-Do list (saved to your sheet)` +
    `${saved ? '' : " · the dashboard's order"} <span id="todoOrderStatus">${escHtml(todoOrderMsg)}</span></summary>` +
    (shown.length ? `<ol class="todo-order-list">${shown.map(row).join('')}</ol>` : '<p class="owe-pick-n">Nothing is on a list right now.</p>') +
    `<button type="button" class="todo-order-reset" id="todoOrderReset"${saved ? '' : ' disabled'}>↩ Back to the dashboard's order</button></details>`;
}
// an order row (~order, or a student's own): sent with form 'order'; landed = the sheet holds this save or a newer one
const todoOrderPost = rows => Promise.all(rows.map(r => fetch(SHEET_URL, {
  method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ action: 'submit', game: TODO_GAME, sessionId: r.sessionId, name: r.name, form: 'order', score: r.score, maxScore: TODO_MAX,
    correct: 0, total: 0, percent: 0, done: false, tabSwitches: 0, wrongQuestions: r.wrongQuestions })
}).catch(() => {})));
const todoOrderLanded = (rows, sent) => sent.filter(x => (rows || []).some(r => r.name === x.name && Number(r.score) >= x.score));
function todoOrderSay(t) { todoOrderMsg = t; const el = document.getElementById('todoOrderStatus'); if (el) el.textContent = t; }
async function todoOrderSave(order) {
  const mineNow = ++todoOrderSaving, at = Date.now();
  todoOrderInFlight++;
  todoOrderSay('⏳ Saving…');
  const row = { name: '~order', sessionId: 'TD-ORDER', score: at, wrongQuestions: order ? JSON.stringify(order) : '' };
  const status = { set textContent(t) { if (mineNow === todoOrderSaving) todoOrderSay(t); } };
  let read = null;
  try { read = await sendUntilSaved([row], todoOrderPost, todoRead, todoOrderLanded, status); } finally { todoOrderInFlight--; }
  if (mineNow !== todoOrderSaving) return;   // a later move is being saved: its word is the last
  const ok = read !== null && todoOrderLanded(read, [row]).length > 0;
  todoOrderSay(ok ? "✅ Saved. Who Owes What and every student's To-Do list use this order." : '⚠️ Not saved. Check the connection. Then move a site again.');
  if (read) todoNoteOrder(read);
}
function todoOrderSet(order) {   // shown on this page at once; saved a moment after the last click
  todoOrder = order && order.length ? order : null; todoOrderKey = JSON.stringify(todoOrder);
  clearTimeout(todoOrderTimer);
  todoOrderTimer = setTimeout(() => { todoOrderTimer = null; todoOrderSave(todoOrder); }, TODO_ORDER_SAVE_MS);
  todoOrderSay('⏳ Saving…');
  renderOwed();
}
document.addEventListener('click', e => {
  const b = e.target.closest('#todoOrderPanel [data-tmove]');
  if (b) {
    const { shown } = todoOrderRows(), k = b.dataset.site, i = shown.indexOf(k);
    if (i < 0) return;
    const to = b.dataset.tmove === 'top' ? 0 : b.dataset.tmove === 'up' ? i - 1 : i + 1;
    if (to < 0 || to >= shown.length) return;
    const next = shown.slice(); next.splice(i, 1); next.splice(to, 0, k);
    todoOrderSet(next.concat((todoOrder || []).filter(x => !next.includes(x))));   // a site on no list now keeps its place at the end
    return;
  }
  if (e.target.closest('#todoOrderReset')) todoOrderSet(null);
});
document.addEventListener('toggle', e => { if (e.target.id === 'todoOrderPanel') todoOrderOpen = e.target.open; }, true);

// ⬆️⬇️ ONE STUDENT'S OWN ORDER (12/9, Marcos: "can i move the kid's list on the dashboard as well" → "One kid only"): a ⬆️⬇️ Order
// button under each name on Who Owes What opens that student's sites — Up / Down / To the top, saved a moment after the last click,
// "↶ Back to the class order". Only that student's row and To-Do list change: the sites placed for them first, the rest in the
// class order (a site new to their list since lands after the placed ones, marked 🆕). Saved as one more row on the todo-list tab
// (name "~order|<student>", a fixed Session ID per student, like ~order); the kids' site reads it with the tab.
let todoKidOpen = null;            // whose order is open (one at a time)
const todoKidState = new Map();    // student → { timer, inFlight, saving, msg }
function todoKid(name) {
  let s = todoKidState.get(name);
  if (!s) todoKidState.set(name, s = { timer: null, inFlight: 0, saving: 0, msg: '' });
  return s;
}
function todoKidBusy(name) { const s = todoKidState.get(name); return !!s && (!!s.timer || s.inFlight > 0); }
function todoKidSites(name) {   // the sites on this student's To-Do list now, in their order
  let items = [];
  try { items = todoLists().get(name) || []; } catch (e) { /* the lists could not be worked out: no rows */ }
  return todoSortedFor(name, [...new Set(items.map(it => it.site))], k => k);
}
const todoFirst = name => (name.includes(',') ? name.split(',')[1].trim() : name);
function todoKidBtnHtml(name, owedCount) {
  const own = todoKidOrders.has(name), open = todoKidOpen === name;
  if (!own && owedCount < 2 && !open) return '';   // one thing or none: nothing to put in order
  return `<button type="button" class="owe-kid-btn${own ? ' own' : ''}" data-kidorder="${escHtml(name)}" aria-expanded="${open}" ` +
    `title="Change the order of ${escHtml(todoFirst(name))}'s list only">⬆️⬇️ ${own ? 'Own order' : 'Order'}</button>`;
}
function todoKidPanelHtml(name) {
  if (todoKidOpen !== name) return '';
  const shown = todoKidSites(name), saved = todoKidOrders.get(name) || null, labelOf = todoSiteLabels(), who = escHtml(todoFirst(name));
  const btn = (k, how, text, off) => `<button type="button" class="todo-order-btn" data-kmove="${how}" data-site="${escHtml(k)}"${off ? ' disabled' : ''}>${text}</button>`;
  const row = (k, i) => `<li class="todo-order-row" data-site="${escHtml(k)}"><span class="todo-order-num">${i + 1}</span><span class="todo-order-name">${escHtml(labelOf[k] || k)}` +
    `${saved && !saved.includes(k) ? '<small>🆕 new on the list — move it where you want it</small>' : ''}</span>` +
    btn(k, 'up', '⬆️ Up', i === 0) + btn(k, 'down', '⬇️ Down', i === shown.length - 1) + btn(k, 'top', '⏫ To the top', i === 0) +
    `<button type="button" class="todo-order-x" data-kx="${escHtml(k)}" title="Finished — take it off ${who}'s list" aria-label="Take ${escHtml(labelOf[k] || k)} off ${who}'s list">✕</button></li>`;
  return `<div class="owe-kid-order" id="todoKidPanel" data-kid="${escHtml(name)}"><div class="owe-kid-order-head">⬆️⬇️ ${who}'s own order — only ${who}'s To-Do list and this row` +
    ` (everyone else keeps the class order) · ${saved ? 'saved to your sheet' : 'the class order now'} <span id="todoKidStatus">${escHtml(todoKid(name).msg)}</span></div>` +
    (shown.length ? `<ol class="todo-order-list">${shown.map(row).join('')}</ol>` : `<p class="owe-pick-n">Nothing is on ${who}'s list right now.</p>`) +
    `<div class="owe-kid-order-foot"><button type="button" class="todo-order-reset" id="todoKidReset"${saved ? '' : ' disabled'}>↶ Back to the class order</button>` +
    `<button type="button" class="todo-order-reset" id="todoKidClose">✕ Close</button></div></div>`;
}
// ✕ on a line (12/9, Marcos: "Add ✕ there too"): the same as the ✕ on that student's chips for that site (index.html
// setOweClear) — off their row and their To-Do list only; ↶ Put back is on the row
async function todoKidTakeOff(name, site) {
  const row = [...document.querySelectorAll('#oweList .owe-row')].find(r => r.querySelector('.owe-name')?.dataset.profile === name);
  const refs = row ? [...row.querySelectorAll('.owe-chip-wrap')].filter(w => w.querySelector('.owe-chip')?.dataset.site === site)
    .map(w => oweXRefs[Number(w.querySelector('.owe-x').dataset.ref)]).filter(Boolean) : [];
  if (!refs.length) return;
  todoKidSay(name, '⏳ Taking it off…');
  await Promise.all(refs.map(r => setOweClear(r.name, r.b, r.print, `clear|${r.print}`)));
  const label = todoSiteLabels()[site] || site;
  todoKidSay(name, oweSaveMsg.startsWith('✅') ? `✅ ${label} is off ${todoFirst(name)}'s list. ↶ Put back is on the row.` : oweSaveMsg);
}
function todoKidSay(name, t) {
  todoKid(name).msg = t;
  const el = document.getElementById('todoKidStatus');
  if (el && todoKidOpen === name) el.textContent = t;
}
async function todoKidSave(name, order) {
  const s = todoKid(name), mineNow = ++s.saving, at = Date.now();
  s.inFlight++;
  todoKidSay(name, '⏳ Saving…');
  const row = { name: TODO_KID_ORDER + name, sessionId: `TD-ORDER-${name}`, score: at, wrongQuestions: order ? JSON.stringify(order) : '' };
  const status = { set textContent(t) { if (mineNow === s.saving) todoKidSay(name, t); } };
  let read = null;
  try { read = await sendUntilSaved([row], todoOrderPost, todoRead, todoOrderLanded, status); } finally { s.inFlight--; }
  if (mineNow !== s.saving) return;   // a later move is being saved: its word is the last
  const ok = read !== null && todoOrderLanded(read, [row]).length > 0;
  todoKidSay(name, ok ? `✅ Saved. ${todoFirst(name)}'s row and To-Do list use this order.` : '⚠️ Not saved. Check the connection. Then move a site again.');
  if (read) todoNoteOrder(read);
}
function todoKidSet(name, order) {   // shown on this page at once; saved a moment after the last click
  if (order && order.length) todoKidOrders.set(name, order); else todoKidOrders.delete(name);
  const s = todoKid(name);
  clearTimeout(s.timer);
  s.timer = setTimeout(() => { s.timer = null; todoKidSave(name, todoKidOrders.get(name) || null); }, TODO_ORDER_SAVE_MS);
  todoKidSay(name, '⏳ Saving…');
  renderOwed();
}
document.addEventListener('click', e => {
  const open = e.target.closest('#oweList [data-kidorder]');
  if (open) { todoKidOpen = todoKidOpen === open.dataset.kidorder ? null : open.dataset.kidorder; renderOwed(); return; }
  const panel = e.target.closest('#todoKidPanel');
  if (!panel) return;
  const name = panel.dataset.kid;
  if (e.target.closest('#todoKidClose')) { todoKidOpen = null; renderOwed(); return; }
  if (e.target.closest('#todoKidReset')) { todoKidSet(name, null); return; }
  const x = e.target.closest('[data-kx]');
  if (x) { todoKidTakeOff(name, x.dataset.kx); return; }
  const b = e.target.closest('[data-kmove]');
  if (!b) return;
  const shown = todoKidSites(name), k = b.dataset.site, i = shown.indexOf(k);
  if (i < 0) return;
  const to = b.dataset.kmove === 'top' ? 0 : b.dataset.kmove === 'up' ? i - 1 : i + 1;
  if (to < 0 || to >= shown.length) return;
  const next = shown.slice(); next.splice(i, 1); next.splice(to, 0, k);
  todoKidSet(name, next.concat((todoKidOrders.get(name) || []).filter(x => !next.includes(x))));   // a site on no list now keeps its place at the end
});

function todoOnTabFrom(rows) {
  todoNoteOrder(rows);
  const m = new Map();
  todoScore = new Map();
  (rows || []).forEach(r => {
    if (!STUDENT_ROSTER.includes(r.name)) return;
    todoScore.set(r.name, Number(r.score) || 0);
    try { m.set(r.name, JSON.stringify(JSON.parse(r.wrongQuestions).items)); } catch (e) { /* unreadable row: sent again */ }
  });
  return m;
}
const TODO_PAUSED = "⏸️ Paused — the lists on the sheet stay as they were. ";
// Ready = the sheet's data read without an error, and every 📌 tab read (a list worked out before them would drop a
// student's assignments). → '' when ready, else what to say. The review 12/4: when the sheet's read fails, Code.js answers
// { error } (HTTP 200) and refreshData takes it as the data — every unit would look empty and every list "all done".
function todoNotReady() {
  if (!Object.keys(dashData).length) return '⏳ Waiting for the sheet to load…';
  if (typeof dashData.error === 'string') return `${TODO_PAUSED}The sheet's data did not load. Press ↻ Refresh.`;
  if (factAssignRows === null && !factAssignLoading && !factAssignError) loadFactAssignments();
  if (gkAssignRows === null && !gkAssignLoading && !gkAssignError) loadGkAssignments();
  if (MULT_ON() && multAssignRows === null && !multAssignLoading && !multAssignError) loadMultAssignments();
  if (DIV_ON() && divAssignRows === null && !divAssignLoading && !divAssignError) loadDivAssignments();
  if (factAssignError || gkAssignError || (MULT_ON() && multAssignError) || (DIV_ON() && divAssignError)) return `${TODO_PAUSED}Your 📌 assignments could not be read. Press ↻ Refresh.`;
  if (factAssignRows === null || gkAssignRows === null || (MULT_ON() && multAssignRows === null) || (DIV_ON() && divAssignRows === null)) return '⏳ Waiting for your 📌 assignments to load…';
  return '';
}
const todoReady = () => !todoNotReady();
function todoShow(text, anyway) {
  todoMsg = text;
  let el = document.getElementById('todoStatus');
  const list = document.getElementById('oweList');
  if (!el && list) { el = document.createElement('div'); el.id = 'todoStatus'; el.className = 'owe-summary'; list.parentNode.insertBefore(el, list); }
  if (!el) return;
  el.textContent = `📋 Kids' To-Do Lists: ${text}`;
  if (anyway) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'todoAnyway'; b.className = 'owe-chip'; b.textContent = '📤 Send them anyway';
    b.onclick = () => { todoSendAnyway = true; todoShow('⏳ Sending…'); todoSync(); };
    el.append(' ', b);
  }
}
// the class's things, to notice most of them gone at once (📗 Lexia is on every list whatever was read, so it says nothing)
const todoCount = lists => [...lists.values()].reduce((n, items) => n + (Array.isArray(items) ? items.filter(i => i.site !== 'lexia').length : 0), 0);
async function todoSync() {
  if (todoBusy) return;
  const why = todoNotReady();
  if (why) { todoShow(why); return; }
  todoBusy = true;
  try {
    if (todoOnTab === null || Date.now() - todoReadAt >= TODO_REREAD_MS) {
      const rows = await todoRead();
      if (rows === null) { if (todoOnTab === null) { todoShow('⚠️ Could not read the lists on the sheet. Trying again soon.'); return; } }
      else { todoOnTab = todoOnTabFrom(rows); todoReadAt = Date.now(); }
    }
    const lists = todoLists();
    // A guard (the review 12/4): most of the class's items gone at once looks like a bad read, not finished work
    const onTab = todoCount(new Map([...todoOnTab].map(([n, j]) => [n, JSON.parse(j)]))), now = todoCount(lists);
    if (!todoSendAnyway && onTab >= 10 && now < onTab / 3) {
      todoShow(`${TODO_PAUSED}Most of the work on the lists (${onTab} → ${now} things) would be gone at once. That looks like a bad read. ` +
        'Press ↻ Refresh. If the work really is done,', true);
      return;
    }
    todoSendAnyway = false;
    const at = Date.now();
    const rows = [...lists].filter(([name, items]) => todoOnTab.get(name) !== JSON.stringify(items))
      .map(([name, items]) => { const score = Math.max(at, (todoScore.get(name) || 0) + 1);   // later than the row's own time
        return { name, sessionId: `TD-${name}`, score, wrongQuestions: JSON.stringify({ v: 1, at, items }) }; });
    const when = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    if (!rows.length) { todoShow(`✅ All ${lists.size} are up to date (checked ${when}).`); return; }
    const status = { set textContent(t) { todoShow(t.replace(/^⏳ /, `⏳ ${rows.length} changed · `)); } };
    const read = await sendUntilSaved(rows, todoPost, todoRead, todoLanded, status);
    if (read !== null) { todoOnTab = todoOnTabFrom(read); todoReadAt = Date.now(); }
    const missing = read === null ? rows.length : rows.filter(r => !todoLanded(read, [r]).length).length;
    if (!missing) todoLastOk = at;
    todoShow(missing ? `⚠️ ${missing} of ${rows.length} did not save. They are sent again in a moment.` : `✅ Sent ${rows.length} changed ${rows.length === 1 ? 'list' : 'lists'} (${when}). All ${lists.size} are up to date.`);
  } catch (e) {
    todoShow('⚠️ The lists could not be worked out. Nothing was sent.');
  } finally {
    todoBusy = false;
  }
}
setInterval(todoSync, TODO_TICK_MS);
todoRead().then(rows => { if (rows) todoNoteOrder(rows); });   // Mr. O's order right away, not at the first send
