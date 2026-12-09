/* ═══════════════════════════════════════════════════
   📋 MY TO-DO LIST (Marcos 12/4/2026: "a site where the list of what each kid has left to finish pops up for them with a link
   to each assignment"). This page works out each student's list with 📋 Who Owes What's own rules (oweOf, ☑️ What counts, the
   📌 assignments) and sends it to the hidden sheet tab todo-list: one row per student, kept up to date in place (a fixed
   Session ID, done:false), the list as JSON in Wrong Questions. The My To-Do List site reads that tab.
   - Always the last 2 weeks (his 11/13 pick), whatever the Who Owes What menu says on this computer, so the kids' lists do
     not change with a menu.
   - Every 15 s: the lists are worked out again and only the ones that changed are sent (read back, sent again if missing).
     Nothing is sent until the sheet's data and all three 📌 assignment tabs have been read.
   - The ~order row on the same tab is Mr. O's order, saved by the site's Teacher screen. This page never writes it.
   Its own file, like mult.js: if it does not load, every other page works as before.
═══════════════════════════════════════════════════ */
const TODO_GAME = 'todo-list', TODO_DAYS = 14, TODO_MAX = 1e15, TODO_TICK_MS = 15000;
HIDDEN_GAMES.add(TODO_GAME);   // not an assignment: off the Overview, the tabs, Who Owes What
HOME_SKIP.add(TODO_GAME);      // and off 🏡 Home Practice (its rows carry student names)

// 🏟️ IXL ARENA (12/9, Marcos: "Can we include needing a trip to the Arena from IXL on the To-Do List" → "At school only"):
// the IXL Progress Tracker's Finish List, sent by Claude after each IXL update (node ixl.js arena-send) as one row per student
// on the hidden ixl-arena tab: Form = "math=<state>|ela=<state>|as-of=<date>", Score = when. A state: start (no level yet) ·
// range (IXL is still narrowing the level) · update (a level IXL says is not up to date) · done. Not done → an IXL Arena item.
// The kids' site grays it away from school. Only these states go online — never a level.
const TODO_ARENA_GAME = 'ixl-arena';
HIDDEN_GAMES.add(TODO_ARENA_GAME);
HOME_SKIP.add(TODO_ARENA_GAME);
const TODO_ARENA_STATES = ['start', 'range', 'update', 'done'];
function todoArenaOf(name) {
  let newest = null;
  (dashData[TODO_ARENA_GAME] || []).filter(st => st.name === name).forEach(st => (st.sessions || []).forEach(s => {
    const at = Number(s.score) || 0;
    if (!newest || at > newest.at) newest = { at, form: String(s.form || '') };
  }));
  if (!newest) return null;
  const get = k => { const m = new RegExp(`(?:^|\\|)${k}=([a-z-0-9]+)`).exec(newest.form); return m ? m[1] : ''; };
  const math = get('math'), ela = get('ela');
  return TODO_ARENA_STATES.includes(math) && TODO_ARENA_STATES.includes(ela) ? { math, ela, asOf: get('as-of') } : null;
}
function todoArenaItem(name) {
  const a = todoArenaOf(name);
  if (!a) return null;
  const owed = [['math', 'Go to the Arena for Math.'], ['ela', 'Go to the Arena for Language Arts.']].filter(([k]) => a[k] !== 'done');
  if (!owed.length) return null;
  const st = owed.map(([k]) => a[k]);
  return { site: 'ixl-arena', mine: true, lines: owed.map(([, line]) => line), note: 'Sign in to IXL. Click Assessment. Then click Step into the arena.',
    state: st.includes('range') ? 'working' : st.includes('start') ? 'none' : 'next' };
}

// The site a block's work is on (the To-Do List site's own keys, js/sites.js). First match wins.
const TODO_SITE_RULES = [
  [/^mod5/, 'math-module-5'], [/^mod4/, 'math-module-4'], [/^mod3/, 'math-module-3'], [/^mod2/, 'math-module-2'], [/^mod1/, 'math-module-1'],
  [/^nbt/, 'sbac-base-ten'], [/^if[abrw]-/, 'sbac-inferences-info'],
  [/^aa-/, 'animal-adaptations'], [/^ds-/, 'dollars-and-sense'], [/^talent-/, 'the-talent-show'], [/^awoc-/, 'a-world-of-change'],
  [/^energymotion-/, 'science-energy-and-motion'], [/^startstop-/, 'science-starting-and-stopping'],
  [/^rounding2-/, 'rounding-numberline'], [/^rounding-/, 'rounding-mechanics'],
  [/^rliab/, 'sbac-read-literary'], [/^rad_quiz1$/, 'rad-online-quiz-1'], [/^gk-/, 'gk-hub'], [/^pos-/, 'parts-of-speech-hq'],
  [/^ilfiab/, 'sbac-inferences-lit'], [/^pvfiab/, 'sbac-place-value'], [/^rad-practice-/, 'rad-practice'],   // found by the 12/4 dry run
  [/^vocab-/, 'vocab-practice'], [/^atq-/, 'after-the-qps'],
];
// A test (12/4, Marcos: "the one thing I want grayed out are tests and SBAC practices. Everything else can be done from
// home"): a game whose key is a test's (mod5t-test, nbta-test, ifa-test, ds-test-vocab, mod1a-test …). An item whose words
// are all about a test is sent with test: true; the kids' site grays it out away from school (SBAC by its site).
const todoIsTest = g => /-test(-|$)/.test(g);
const todoAllTests = parts => parts.length > 0 && parts.every(p => p.games.length > 0 && p.games.every(todoIsTest));
function todoSiteOf(b) {
  if (b.facts) return 'math-fact-review';
  if (b.mult) return 'multi-digit-multiplication';
  if (b.gk) return 'gk-hub';
  const g = b.game || b.members[0] || '';
  // 12/8: Find The Proof uses Inference Practice's level code (it is in INFP_GAMES), but it is its own site
  if (g === 'find-the-proof') return 'find-the-proof';
  if (INFP_GAMES.includes(g)) return 'inference-practice';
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

// Who Owes What's blocks and its ctx, the same way renderOwed builds them, over the last TODO_DAYS days
function todoBlocks() {
  const keep = oweDays;
  oweDays = TODO_DAYS;
  // 12/8: every card — outside the days only a part Mr. O added in ☑️ What counts is owed (oweCounts)
  try { return [OWE_FACT_BLOCK, ...(MULT_ON() ? [OWE_MULT_BLOCK] : []), OWE_GK_BLOCK, ...oweAllBlocks()]; }
  finally { oweDays = keep; }
}
function todoCtx(blocks) {
  return oweCtx(blocks);   // Who Owes What's own: the same given, left off and added (12/8) parts
}
// Every student's list: [{ site, mine, lines, state, note }], one item per site (two blocks on one site share an item)
function todoLists() {
  const blocks = todoBlocks(), ctx = todoCtx(blocks), out = new Map();
  STUDENT_ROSTER.forEach(name => {
    const items = [];
    blocks.forEach(b => {
      const o = oweOf(b, name, ctx);
      if (!o) return;
      const w = todoWords(b, o, name, ctx), site = todoSiteOf(b), same = items.find(it => it.site === site);
      const lines = w.lines.filter(Boolean);
      if (same) { same.lines = [...same.lines, ...lines].slice(0, 6); same.mine = same.mine || !!(b.facts || b.mult || b.gk); if (!same.note) same.note = w.note; if (!w.test) delete same.test; return; }
      items.push({ site, mine: !!(b.facts || b.mult || b.gk), lines, state: w.state || o.state, note: w.note || '', ...(w.test ? { test: true } : {}) });
    });
    const arena = todoArenaItem(name);   // 🏟️ last: Mr. O moves it where he wants it on the Teacher screen
    if (arena) items.push(arena);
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
function todoOnTabFrom(rows) {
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
  if (factAssignError || gkAssignError || (MULT_ON() && multAssignError)) return `${TODO_PAUSED}Your 📌 assignments could not be read. Press ↻ Refresh.`;
  if (factAssignRows === null || gkAssignRows === null || (MULT_ON() && multAssignRows === null)) return '⏳ Waiting for your 📌 assignments to load…';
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
const todoCount = lists => [...lists.values()].reduce((n, items) => n + (Array.isArray(items) ? items.length : 0), 0);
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
