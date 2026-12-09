/* ═══════════════════════════════════════════════════
   ➗ DIVISION PRACTICE on the dashboard (12/7/2026): Mr. O's Multi-Digit Division (multi-digit-division), on the ✖️ Multi-Digit tab
   behind a ✖️ Multiplication / ➗ Division switch (his pick 12/7). The same pieces as mult.js, which it sits next to — mult.js is
   left as it is: its live page and its tests do not move. Loaded after mult.js and the page's own script, whose helpers it uses.
     div-practice  one row per round: form '3-digit ÷ 1-digit · Long Division · With helpers · No remainder[ · Assigned]'
                   (the area model has no remainder part: it always comes out even), score / total = problems with no wrong box
     div-assign    one row per assignment, the facts-assign shape (see the site's js/assign.js):
                   name 'Student #<order>' · form '3-digit ÷ 1-digit · Long Division · Get 3 right · With helpers · No remainder · Stop after 6 tries'
   ═══════════════════════════════════════════════════ */
const DIV_GAME = 'div-practice', DIV_ASSIGN_GAME = 'div-assign', DIV_MAX_KEY = 1e15;
const DIV_SIZES = ['2-digit ÷ 1-digit', '3-digit ÷ 1-digit', '4-digit ÷ 1-digit', 'Zero in the quotient'];
const DIV_WAYS = ['Long Division', 'Partial Quotients', 'Area Model'];
const DIV_REMS = ['No remainder', 'With remainders'];
const DIV_EVEN_WAY = 'Area Model';   // always comes out even
const DIV_HOW = { 'With helpers': '🤝 With helpers', 'On my own': '💪 On my own', 'Either': "Student's choice" };
HIDDEN_GAMES.add(DIV_GAME);           // its own page, not an Overview card
HIDDEN_GAMES.add(DIV_ASSIGN_GAME);
HOME_SKIP.add(DIV_ASSIGN_GAME);       // a list, not practice
GAME_LABELS[DIV_GAME] = '➗ Multi-Digit Division';
LIVE_LESSONS[DIV_GAME] = { group: [DIV_GAME], title: 'Multi-Digit Division', labels: {}, stepOf: row => String(row.form || ''), legend: '✓ no wrong boxes · ✗ at least one wrong box' };
const DIV_LIVE_AT = { wrap: 'divLiveWrap', subtitle: 'divLiveSubtitle', body: 'divLiveBody', auto: 'divLiveAuto', game: () => DIV_GAME };

let divAssignRows = null, divAssignLoading = false, divAssignError = '', divLimitTouched = false;
let divLevel = 'all', divRem = 'all', divOpen = null;   // filters; the tapped box { name, size, way }
let divSort = null;    // ↕ 12/8 ("these should be sortable"): as the ✖️ grid's (mult.js nextGridSort) — null = the class list
let mdKind = 'mult';                                    // the switch: 'mult' | 'div'
const divPicked = new Set();
const divEl = id => document.getElementById(id);

/* ── the switch, and the page ── */
(function buildDivPage() {
  const host = divEl('view-mult');
  const multBox = document.createElement('div');
  multBox.id = 'mdMult';
  while (host.firstChild) multBox.appendChild(host.firstChild);   // mult.js's page, its listeners kept
  const sw = document.createElement('div');
  sw.className = 'heat-toggle md-switch'; sw.id = 'mdSwitch';
  sw.innerHTML = '<button type="button" data-md="mult">✖️ Multiplication</button><button type="button" data-md="div">➗ Division</button>';
  const divBox = document.createElement('div');
  divBox.id = 'mdDiv'; divBox.style.display = 'none';
  const options = list => list.map(v => `<option value="${escHtml(v)}">${escHtml(DIV_HOW[v] || v)}</option>`).join('');
  divBox.innerHTML = `
    <div class="fact-assign" id="divAssign">
      <div class="section-title">📌 Assign Multi-Digit Division
        <span class="fact-assign-sub">When they sign in to Multi-Digit Division, they see only their list, one assignment at a time, until they finish it.</span></div>
      <div class="fact-assign-form">
        <label>Size<select id="divSize">${options(DIV_SIZES)}</select></label>
        <label>Way<select id="divWay" onchange="followDivWay()">${options(DIV_WAYS)}</select></label>
        <label>How<select id="divHow">${options(Object.keys(DIV_HOW))}</select></label>
        <label>Remainders<select id="divRem">${options(DIV_REMS)}</select></label>
        <label>Get … right<input id="divGoal" type="number" min="1" max="20" step="1" value="3" inputmode="numeric" oninput="followDivGoal()"></label>
        <label>Stop after … problems<input id="divLimit" type="number" min="1" max="40" step="1" value="6" inputmode="numeric" oninput="divLimitTouched = true"></label>
        <label>Add to<select id="divWhere"><option value="end">End of their list</option><option value="front">Front of their list</option><option value="replace">Replace their list</option></select></label>
      </div>
      <p class="fact-assign-note">A problem is right when no box in it was wrong. The area model always comes out even.</p>
      <div class="fact-assign-who"><span class="fact-assign-label">Students</span>
        <button type="button" class="btn btn-ghost btn-sm" onclick="pickDivAll(true)">All</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="pickDivAll(false)">None</button>
        <span class="fact-assign-note">📌 = has an assignment open now · 📌3 = three open</span></div>
      <div class="fact-assign-students" id="divStudents"></div>
      <div class="fact-assign-send"><button type="button" class="btn btn-primary" id="divSend" onclick="sendDivAssignment()">📌 Assign</button><span id="divStatus" class="fact-assign-status" role="status"></span></div>
      <div class="fact-assign-now"><span class="fact-assign-label">Assigned now</span><button type="button" class="btn btn-ghost btn-sm" onclick="loadDivAssignments()">↻ Refresh</button></div>
      <div class="table-wrap" id="divTable"></div>
    </div>
    <div class="heatmap-wrap" id="divLiveWrap" style="display:none;"><div class="section-title">📍 Right Now <span style="font-size:.72rem;color:var(--muted);font-weight:700;" id="divLiveSubtitle"></span></div><div id="divLiveBody"></div></div>
    <div class="section-title">➗ How They Do — all year <span style="font-size:.72rem;color:var(--muted);font-weight:700;">% of problems with no wrong box · right/done under it · tap a box to see each problem</span></div>
    <div class="heat-toggle" id="divLevel"><button type="button" data-level="all">All</button><button type="button" data-level="With helpers">🤝 With helpers</button><button type="button" data-level="On my own">💪 On my own</button></div>
    <div class="heat-toggle" id="divRems" style="margin-top:6px;"><button type="button" data-rem="all">All</button><button type="button" data-rem="No remainder">🎯 No remainder</button><button type="button" data-rem="With remainders">➕ With remainders</button></div>
    <div class="grid-wrap" id="divGrid" style="margin-top:10px;overflow-x:auto;"></div>
    <div id="divDetail"></div>`;
  host.append(sw, multBox, divBox);
  sw.addEventListener('click', e => { const b = e.target.closest('[data-md]'); if (b) { mdPick(b.dataset.md); renderCurrentView(); } });
  divEl('divLevel').addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (b) { divLevel = b.dataset.level; divOpen = null; renderDivGrid(); } });
  divEl('divRems').addEventListener('click', e => { const b = e.target.closest('[data-rem]'); if (b) { divRem = b.dataset.rem; divOpen = null; renderDivGrid(); } });
  divEl('divGrid').addEventListener('click', e => {
    const th = e.target.closest('th[data-sort]');
    if (th) { divSort = nextGridSort(divSort, th.dataset.sort); renderDivGrid(); return; }
    const td = e.target.closest('td.mult-tap');
    if (!td) return;
    const same = divOpen && divOpen.name === td.dataset.name && divOpen.size === td.dataset.size && divOpen.way === td.dataset.way;
    divOpen = same ? null : { name: td.dataset.name, size: td.dataset.size, way: td.dataset.way };
    renderDivGrid();
  });
  mdPick('mult');
})();
/* which one the ✖️ Multi-Digit tab shows (a 📋 Who Owes What chip for division opens it on ➗) */
function mdPick(kind) {
  mdKind = kind === 'div' ? 'div' : 'mult';
  divEl('mdMult').style.display = mdKind === 'mult' ? 'block' : 'none';
  divEl('mdDiv').style.display = mdKind === 'div' ? 'block' : 'none';
  divEl('mdSwitch').querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.md === mdKind));
}

/* ── 📌 reading the list ── */
function parseDivAssign(r) {
  const place = /^(.*) #(-?\d+)$/.exec(String(r.name || ''));
  if (!place || !STUDENT_ROSTER.includes(place[1])) return null;
  const [size, way, goalText, how, rem, stopText] = String(r.form || '').split('·').map(p => p.trim());
  const goal = Number((/^Get (\d+) right$/.exec(goalText || '') || [])[1]) || 0;
  const limit = Number((/^Stop after (\d+) tries$/.exec(stopText || '') || [])[1]) || 0;
  if (!DIV_SIZES.includes(size) || !DIV_WAYS.includes(way) || !DIV_HOW[how] || !DIV_REMS.includes(rem) || !goal || (stopText && !limit)) return null;
  const key = Number(r.score) || 0, right = Number(r.correct) === key ? 0 : Number(r.correct) || 0;   // the sheet stores the score in Correct when Correct is 0
  const answered = Math.max(right, Number(r.total) || 0), stopped = right < goal && limit > 0 && answered >= limit;
  return { name: place[1], rowName: r.name, key, order: Number(place[2]), id: String(r.sessionId || ''), size, way, how, rem: way === DIV_EVEN_WAY ? DIV_REMS[0] : rem, goal, limit, right, answered, stopped,
    done: r.done === true || r.done === 'true' || right >= goal || stopped, missed: String(r.wrongQuestions || '').split(' | ').filter(Boolean),
    elapsed: Number(r.elapsedSeconds) || 0, assigned: key ? new Date(key) : null };
}
function divAssignLists() {
  const items = (divAssignRows || []).map(parseDivAssign).filter(Boolean), open = s => (s.items.some(a => !a.done) ? 0 : 1);
  return STUDENT_ROSTER.map(name => ({ name, items: items.filter(a => a.name === name).sort((a, b) => a.order - b.order || a.key - b.key) }))
    .filter(s => s.items.length).sort((a, b) => open(a) - open(b) || ROSTER.indexOf(a.name) - ROSTER.indexOf(b.name));
}
const divItemsOf = name => (divAssignLists().find(s => s.name === name) || { items: [] }).items;
const divOpenCount = name => divItemsOf(name).filter(a => !a.done).length;
const divWhat = a => [a.size, a.way, a.way === DIV_EVEN_WAY ? '' : a.rem].filter(Boolean).join(' · ');
const divText = a => `${divWhat(a)} · Get ${a.goal} right · ${DIV_HOW[a.how]}` + (a.limit ? ` · Stop after ${a.limit} problems` : '');

async function loadDivAssignments() {
  divAssignLoading = true;
  renderDivTable();
  try {
    const rows = await (await fetch(`${SHEET_URL}?action=leaderboard&game=${DIV_ASSIGN_GAME}`, { cache: 'no-store' })).json();
    if (!Array.isArray(rows)) throw new Error('not a list');
    divAssignRows = rows; divAssignError = '';
  } catch (e) { divAssignError = '⚠️ Could not read the division assignments. Check the connection, then press ↻ Refresh.'; }
  divAssignLoading = false;
  renderDivStudents(); renderDivTable(); renderOwed();
  return divAssignError ? null : divAssignRows;
}

/* ── 📌 sending ── */
function followDivGoal() {
  const goal = Number(divEl('divGoal').value);
  if (!divLimitTouched && Number.isInteger(goal) && goal > 0) divEl('divLimit').value = String(goal * 2);
}
/* the area model always comes out even: no remainder to pick */
function followDivWay() {
  const even = divEl('divWay').value === DIV_EVEN_WAY, rem = divEl('divRem');
  if (even) rem.value = DIV_REMS[0];
  rem.disabled = even;
}
async function postDivRows(rows) {
  for (let i = 0; i < rows.length; i += 5) await Promise.all(rows.slice(i, i + 5).map(r => fetch(SHEET_URL, {
    method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'submit', game: DIV_ASSIGN_GAME, sessionId: r.sessionId, name: r.name, form: r.form, score: r.score, maxScore: DIV_MAX_KEY,
      correct: 0, total: 0, percent: 0, done: r.done, tabSwitches: 0, wrongQuestions: '' })
  }).catch(() => {})));   // a lost send shows up in the read back, and is sent again (sendUntilSaved)
}
const divNoneRow = (a, at, n) => ({ name: a.rowName, sessionId: `DX-${at}-${n}`, form: 'None', score: at, done: true });
const divLanded = (rows, sent) => sent.filter(s => (rows || []).some(r => r.name === s.name && r.sessionId === s.sessionId));

async function sendDivAssignment() {
  const status = divEl('divStatus'), names = STUDENT_ROSTER.filter(n => divPicked.has(n));
  const [size, way, how, where] = ['divSize', 'divWay', 'divHow', 'divWhere'].map(id => divEl(id).value);
  const rem = way === DIV_EVEN_WAY ? DIV_REMS[0] : divEl('divRem').value;
  const goal = Number(divEl('divGoal').value), limit = Number(divEl('divLimit').value);
  if (!names.length) { status.textContent = '⚠️ Pick at least one student.'; return; }
  if (!Number.isInteger(goal) || goal < 1 || goal > 20) { status.textContent = '⚠️ "Get … right" must be a whole number from 1 to 20.'; return; }
  if (!Number.isInteger(limit) || limit < goal || limit > 40) { status.textContent = `⚠️ "Stop after … problems" must be a whole number from ${goal} (the goal) to 40.`; return; }
  const who = `${names.length} student${names.length > 1 ? 's' : ''}`, replacing = where === 'replace' ? names.filter(n => divOpenCount(n) > 0) : [];
  const ask = (where === 'front' ? `Add this to the FRONT of the list for ${who}? It comes before anything they have now.` : where === 'replace' ? `REPLACE the list for ${who} with this?` : `Add this to the end of the list for ${who}?`) +
    `\n\n${divText({ size, way, how, rem, goal, limit })}` + (replacing.length ? `\n\nTheir unfinished assignments are taken away: ${replacing.map(n => `${n} (${divOpenCount(n)})`).join('; ')}` : '');
  if (!confirm(ask)) return;
  divEl('divSend').disabled = true;
  status.textContent = '⏳ Sending…';
  const at = Date.now(), form = `${size} · ${way} · Get ${goal} right · ${how} · ${rem} · Stop after ${limit} tries`;
  const sent = names.map((name, i) => ({ student: name, name: `${name} #${where === 'front' ? -at : at}`, sessionId: `DA-${at}-${i + 1}`, form, score: at, done: false }));
  const clear = replacing.flatMap((name, i) => divItemsOf(name).filter(a => !a.done).map((a, k) => divNoneRow(a, at, `${i + 1}-${k + 1}`)));
  const rows = await sendUntilSaved([...clear, ...sent], postDivRows, loadDivAssignments, divLanded, status);
  const saved = divLanded(rows, sent), missing = sent.filter(s => !saved.includes(s)).map(s => s.student), unclear = clear.length - divLanded(rows, clear).length;
  saved.forEach(s => divPicked.delete(s.student));   // anyone not saved stays picked, ready to send again
  status.textContent = rows === null ? '⚠️ Sent, but the sheet could not be read back. Press ↻ Refresh to check.'
    : missing.length ? `⚠️ Saved for ${saved.length} of ${sent.length}. Not saved: ${missing.join('; ')} — still picked, press 📌 Assign again.`
    : unclear ? `⚠️ Assigned, but ${unclear} old assignment${unclear > 1 ? 's were' : ' was'} not taken away. Use ✕ Remove.`
    : `✓ Assigned to ${who}${where === 'front' ? ' (front of the list)' : where === 'replace' ? ' (list replaced)' : ''}.`;
  renderDivStudents();
  divEl('divSend').disabled = false;
}
async function takeDivAway(items, ask, good) {
  if (!items.length || !confirm(ask)) return;
  const status = divEl('divStatus'), at = Date.now(), sent = items.map((a, k) => divNoneRow(a, at, k + 1));
  status.textContent = '⏳ Sending…';
  const rows = await sendUntilSaved(sent, postDivRows, loadDivAssignments, divLanded, status);
  status.textContent = divLanded(rows, sent).length === sent.length ? good : '⚠️ Not all of it saved. Press ↻ Refresh, then try again.';
}
function removeDivAssignment(rowName) {
  const a = divAssignLists().flatMap(s => s.items).find(x => x.rowName === rowName);
  if (a) takeDivAway([a], a.done ? `Take this finished assignment off ${a.name}'s list?\n\n${divText(a)}` : `Take this assignment away from ${a.name}?\n\n${divText(a)}`, a.done ? `✓ Cleared from ${a.name}'s list.` : `✓ Taken away from ${a.name}.`);
}
function clearDivList(name) {
  const items = divItemsOf(name), open = items.filter(a => !a.done).length;
  takeDivAway(items, `Clear ${name}'s whole division list (${items.length} assignments)?` + (open ? `\n\n${open} unfinished — they are taken away.` : ''), `✓ Cleared ${name}'s list.`);
}

/* ── drawing ── */
function pickDiv(name, on) { if (on) divPicked.add(name); else divPicked.delete(name); }
function pickDivAll(on) { STUDENT_ROSTER.forEach(n => pickDiv(n, on)); renderDivStudents(); }
function renderDivStudents() {
  divEl('divStudents').innerHTML = STUDENT_ROSTER.map(name => {
    const open = divOpenCount(name);
    return `<label><input type="checkbox" data-name="${escHtml(name)}"${divPicked.has(name) ? ' checked' : ''} onchange="pickDiv(this.dataset.name, this.checked)">${escHtml(name)}${open ? ` 📌${open > 1 ? open : ''}` : ''}</label>`;
  }).join('');
}
function renderDivTable() {
  const el = divEl('divTable'), note = divAssignError ? `<p class="fact-assign-note">${escHtml(divAssignError)}</p>` : '';
  if (divAssignRows === null) { el.innerHTML = divAssignLoading ? '<p class="fact-assign-note">⏳ Reading the assignments…</p>' : note; return; }
  const lists = divAssignLists(), all = lists.flatMap(s => s.items);
  if (!lists.length) { el.innerHTML = note + '<p class="fact-assign-note">No one has a division assignment right now.</p>'; return; }
  const pill = a => a.stopped ? '<span class="fact-assign-pill stopped">⏹ Stopped at limit</span>' : a.done ? '<span class="fact-assign-pill done">✅ Done</span>'
    : a.answered ? '<span class="fact-assign-pill working">✏️ Working</span>' : '<span class="fact-assign-pill waiting">⏳ Not started</span>';
  const rows = lists.map(({ name, items }, li) => {
    const current = items.find(a => !a.done);
    return items.map((a, i) => `<tr data-student="${escHtml(name)}"${!i && li ? ' class="fa-next-student"' : ''}>
      ${i ? '' : `<td class="fact-nowrap fact-assign-who-cell" rowspan="${items.length}">${escHtml(name)}${items.length > 1 ? `<div><button type="button" class="btn btn-ghost btn-sm" data-name="${escHtml(name)}" onclick="clearDivList(this.dataset.name)">✕ Clear all</button></div>` : ''}</td>`}
      <td class="fact-nowrap">${a === current ? '▶ ' : ''}${i + 1}</td>
      <td class="fa-cell"><div class="fa-what">${escHtml(`${a.size} · ${a.way}`)}</div><div class="fa-how"><span>${escHtml(DIV_HOW[a.how])}</span>${a.way === DIV_EVEN_WAY ? '' : ` · <span>${escHtml(a.rem)}</span>`} · <span>Get ${a.goal} right</span></div></td>
      <td class="fact-last">${a.assigned ? `${a.assigned.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}<div class="fact-sub">${a.assigned.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</div>` : '—'}</td>
      <td class="fact-nowrap"><strong>${a.right} / ${a.goal}</strong> right${a.answered ? `<div class="fact-sub">${a.limit ? `${a.answered} of ${a.limit} problems` : `${a.answered} done`} · ${formatTime(a.elapsed)}</div>` : a.limit ? `<div class="fact-sub">stops after ${a.limit} problems</div>` : ''}</td>
      <td>${pill(a)}</td>
      <td class="fact-missed">${a.missed.length ? a.missed.slice(0, 4).map(m => `<div class="fa-miss">${escHtml(m)}</div>`).join('') + (a.missed.length > 4 ? `<div>+${a.missed.length - 4} more</div>` : '') : '—'}</td>
      <td><button type="button" class="btn btn-ghost btn-sm" data-row="${escHtml(a.rowName)}" onclick="removeDivAssignment(this.dataset.row)">${a.done ? '✕ Clear' : '✕ Remove'}</button></td></tr>`).join('');
  }).join('');
  const n = f => all.filter(f).length;
  el.innerHTML = note + `<table class="grid-table fact-assign-list"><thead><tr><th>Student</th><th>#</th><th>Assignment</th><th>Assigned</th><th>Progress</th><th>Status</th><th>Wrong boxes (typed)</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    <p class="fact-assign-note" style="margin-top:8px;">▶ = the one they are on now · ${n(a => !a.done && a.answered)} working · ${n(a => !a.done && !a.answered)} not started · ${n(a => a.stopped)} stopped at the limit · ${n(a => a.done && !a.stopped)} done</p>`;
}

/* every problem a student finished: { size, way, level, rem, id, answer, ok, at, misses } */
function divProblems(name) {
  const st = (dashData[DIV_GAME] || []).find(s => s.name === name);
  return ((st && st.sessions) || []).flatMap(s => {
    const parts = String(s.form || '').split('·').map(p => p.trim()), [size, way, level] = parts;
    const rem = way === DIV_EVEN_WAY ? DIV_REMS[0] : (DIV_REMS.includes(parts[3]) ? parts[3] : DIV_REMS[0]);
    let log = [];
    try { log = JSON.parse(s.events || '[]'); } catch (e) { log = []; }
    const misses = liveMissEntries(s.wrongQuestions);
    return (Array.isArray(log) ? log : []).filter(e => e && e.e === 'answer').map(e => ({ size, way, level, rem, id: e.id, answer: e.a || '', ok: !!e.ok, at: new Date(e.at), misses: misses.filter(m => m.id === e.id) }));
  });
}
const divShown = p => (divLevel === 'all' || p.level === divLevel) && (divRem === 'all' || p.rem === divRem);
function renderDivGrid() {
  divEl('divLevel').querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.level === divLevel));
  divEl('divRems').querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.rem === divRem));
  const rows = gridSorted(STUDENT_ROSTER.map((name, i) => ({ name, i, cells: gridCounts(divProblems(name).filter(divShown), DIV_SIZES, DIV_WAYS) })), divSort);
  const body = rows.map(({ name, cells }) => {
    return `<tr><td class="fact-nowrap">${escHtml(name)}</td>` + DIV_SIZES.map(size => DIV_WAYS.map(way => {
      const { right, n } = cells[`${size}|${way}`];
      if (!n) return '<td style="text-align:center;color:var(--muted);">–</td>';
      const pct = Math.round(right / n * 100), open = divOpen && divOpen.name === name && divOpen.size === size && divOpen.way === way;
      return `<td class="mult-tap ${pct >= 80 ? 'mult-hi' : pct >= 60 ? 'mult-mid' : 'mult-low'}${open ? ' mult-open' : ''}" data-name="${escHtml(name)}" data-size="${escHtml(size)}" data-way="${escHtml(way)}"><strong>${pct}%</strong><div class="fact-sub">${right}/${n}</div></td>`;
    }).join('')).join('') + '</tr>';
  }).join('');
  divEl('divGrid').innerHTML = `<table class="grid-table mult-grid"><thead>${gridHead(divSort, DIV_SIZES, DIV_WAYS, w => w.replace(' Division', '').replace(' Quotients', ''))}</thead><tbody>${body}</tbody></table>`;
  renderDivDetail();
}
function renderDivDetail() {
  const el = divEl('divDetail');
  if (!divOpen) { el.innerHTML = ''; return; }
  const list = divProblems(divOpen.name).filter(p => divShown(p) && p.size === divOpen.size && p.way === divOpen.way).sort((a, b) => b.at - a.at);
  el.innerHTML = `<div class="fact-assign" style="margin-top:12px;"><div class="section-title">${escHtml(`${divOpen.name} · ${divOpen.size} · ${divOpen.way}`)}</div>
    <table class="grid-table"><thead><tr><th>When</th><th>Problem</th><th>How</th><th>Wrong boxes</th></tr></thead><tbody>${list.map(p => `<tr>
      <td class="fact-nowrap">${p.at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${p.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</td>
      <td class="fact-nowrap">${p.ok ? '✓' : '✗'} ${escHtml(p.id)}${p.answer ? ` = ${escHtml(p.answer)}` : ''}</td><td>${escHtml([p.level, p.way === DIV_EVEN_WAY ? '' : p.rem].filter(Boolean).join(' · '))}</td>
      <td>${p.misses.length ? p.misses.map(m => `<div>${escHtml(m.text)}: typed ${escHtml(m.pick)}, right is ${escHtml(m.right)}</div>`).join('') : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}
function renderDiv() {
  if (mdKind !== 'div') return;
  renderDivStudents(); renderDivTable();
  if (divAssignRows === null && !divAssignLoading && !divAssignError) loadDivAssignments();
  renderRightNow(dashData[DIV_GAME] || [], DIV_LIVE_AT);
  renderDivGrid();
}

/* 📋 Who Owes What: an open 📌 division assignment is owed, like multiplication's */
const OWE_DIV_BLOCK = { fam: null, game: null, view: 'div', div: true, members: [], label: '➗ Multi-Digit Division (📌 assigned)' };
function oweDiv(p, name, ctx) {
  if (!oweCounts(p, ctx)) return null;
  const open = divItemsOf(name).filter(a => !a.done);
  if (!open.length) return null;
  const names = open.map(a => divWhat(a) + (a.right ? ` (${a.right} of ${a.goal} right)` : ''));
  return { detail: `${open.length} to do: ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2} more` : ''}`, state: open.some(a => a.answered) ? 'working' : 'none' };
}
