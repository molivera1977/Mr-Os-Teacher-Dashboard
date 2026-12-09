/* ═══════════════════════════════════════════════════
   ✖️ MULTIPLICATION PRACTICE on the dashboard (Marcos 12/3/2026: "i want to also assign assignments to it just like the math fact
   practice site through dashboard"). The site: multi-digit-multiplication (Mr. O's Multi-Digit Multiplication; named 12/4). Loaded after the page's own script, whose helpers it uses
   (STUDENT_ROSTER, sendUntilSaved, escHtml, formatTime, renderRightNow …).
     mult-practice  one row per round: form '3-digit × 1-digit · The Short Way · With helpers[ · Assigned]', score / total = problems with
                    no wrong box / problems finished, events = every problem in order { e:'answer', id, ok, a, boxes, first }
     mult-assign    one row per assignment, the facts-assign shape (see the site's js/assign.js):
                    name 'Student #<order>' · form '3-digit × 1-digit · The Short Way · Get 3 right · With helpers · Stop after 6 tries'
   ═══════════════════════════════════════════════════ */
const MULT_GAME = 'mult-practice', MULT_ASSIGN_GAME = 'mult-assign', MULT_MAX_KEY = 1e15;
const MULT_SIZES = ['2-digit × 1-digit', '3-digit × 1-digit', '4-digit × 1-digit', '2-digit × 2-digit'];
const MULT_WAYS = ['The Short Way', 'Partial Products', 'Area Model'];
const MULT_HOW = { 'With helpers': '🤝 With helpers', 'On my own': '💪 On my own', 'Either': "Student's choice" };
HIDDEN_GAMES.add(MULT_GAME);          // its own page, not an Overview card
HIDDEN_GAMES.add(MULT_ASSIGN_GAME);
HOME_SKIP.add(MULT_ASSIGN_GAME);      // a list, not practice
GAME_LABELS[MULT_GAME] = '✖️ Multi-Digit Multiplication';
LIVE_LESSONS[MULT_GAME] = { group: [MULT_GAME], title: 'Multi-Digit Multiplication', labels: {}, stepOf: row => String(row.form || ''), legend: '✓ no wrong boxes · ✗ at least one wrong box' };
const MULT_LIVE_AT = { wrap: 'multLiveWrap', subtitle: 'multLiveSubtitle', body: 'multLiveBody', auto: 'multLiveAuto', game: () => MULT_GAME };

let multAssignRows = null, multAssignLoading = false, multAssignError = '', multLimitTouched = false;
let multLevel = 'all', multOpen = null;   // 'all' | 'With helpers' | 'On my own'; the tapped box { name, size, way }
let multSort = null;   // ↕ { key: '<size>|<way>' or '<size>', dir: 1 lowest % first / -1 highest first } — null = the class list
const multPicked = new Set();
const multEl = id => document.getElementById(id);

/* ── the page ── */
(function buildMultPage() {
  const css = document.createElement('style');
  css.textContent = `.mult-grid td.mult-tap{cursor:pointer;text-align:center;} .mult-grid td.mult-tap:hover{outline:2px solid var(--blue);} .mult-grid th{text-align:center;} .mult-grid th.mult-size{border-left:3px solid var(--border);}
    .mult-hi{background:var(--complete);color:var(--complete-text);} .mult-mid{background:var(--inprogress);color:var(--inprogress-text);} .mult-low{background:var(--flagged);color:var(--flagged-text);} .mult-open{outline:3px solid var(--blue);}`;
  document.head.appendChild(css);
  const options = list => list.map(v => `<option value="${escHtml(v)}">${escHtml(MULT_HOW[v] || v)}</option>`).join('');
  multEl('view-mult').innerHTML = `
    <div class="fact-assign" id="multAssign">
      <div class="section-title">📌 Assign Multi-Digit Multiplication
        <span class="fact-assign-sub">When they sign in to Multi-Digit Multiplication, they see only their list, one assignment at a time, until they finish it.</span></div>
      <div class="fact-assign-form">
        <label>Size<select id="multSize">${options(MULT_SIZES)}</select></label>
        <label>Way<select id="multWay">${options(MULT_WAYS)}</select></label>
        <label>How<select id="multHow">${options(Object.keys(MULT_HOW))}</select></label>
        <label>Get … right<input id="multGoal" type="number" min="1" max="20" step="1" value="3" inputmode="numeric" oninput="followMultGoal()"></label>
        <label>Stop after … problems<input id="multLimit" type="number" min="1" max="40" step="1" value="6" inputmode="numeric" oninput="multLimitTouched = true"></label>
        <label>Add to<select id="multWhere"><option value="end">End of their list</option><option value="front">Front of their list</option><option value="replace">Replace their list</option></select></label>
      </div>
      <p class="fact-assign-note">A problem is right when no box in it was wrong.</p>
      <div class="fact-assign-who"><span class="fact-assign-label">Students</span>
        <button type="button" class="btn btn-ghost btn-sm" onclick="pickMultAll(true)">All</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="pickMultAll(false)">None</button>
        <span class="fact-assign-note">📌 = has an assignment open now · 📌3 = three open</span></div>
      <div class="fact-assign-students" id="multStudents"></div>
      <div class="fact-assign-send"><button type="button" class="btn btn-primary" id="multSend" onclick="sendMultAssignment()">📌 Assign</button><span id="multStatus" class="fact-assign-status" role="status"></span></div>
      <div class="fact-assign-now"><span class="fact-assign-label">Assigned now</span><button type="button" class="btn btn-ghost btn-sm" onclick="loadMultAssignments()">↻ Refresh</button></div>
      <div class="table-wrap" id="multTable"></div>
    </div>
    <div class="heatmap-wrap" id="multLiveWrap" style="display:none;"><div class="section-title">📍 Right Now <span style="font-size:.72rem;color:var(--muted);font-weight:700;" id="multLiveSubtitle"></span></div><div id="multLiveBody"></div></div>
    <div class="section-title">✖️ How They Do — all year <span style="font-size:.72rem;color:var(--muted);font-weight:700;">% of problems with no wrong box · right/done under it · tap a box to see each problem</span></div>
    <div class="heat-toggle" id="multLevel"><button type="button" data-level="all">All</button><button type="button" data-level="With helpers">🤝 With helpers</button><button type="button" data-level="On my own">💪 On my own</button></div>
    <div class="grid-wrap" id="multGrid" style="margin-top:10px;overflow-x:auto;"></div>
    <div id="multDetail"></div>`;
  multEl('multLevel').addEventListener('click', e => { const b = e.target.closest('[data-level]'); if (b) { multLevel = b.dataset.level; multOpen = null; renderMultGrid(); } });
  multEl('multGrid').addEventListener('click', e => {
    const th = e.target.closest('th[data-sort]');
    if (th) { multSort = nextGridSort(multSort, th.dataset.sort); renderMultGrid(); return; }
    const td = e.target.closest('td.mult-tap');
    if (!td) return;
    const same = multOpen && multOpen.name === td.dataset.name && multOpen.size === td.dataset.size && multOpen.way === td.dataset.way;
    multOpen = same ? null : { name: td.dataset.name, size: td.dataset.size, way: td.dataset.way };
    renderMultGrid();
  });
})();

/* ── 📌 reading the list ── */
function parseMultAssign(r) {
  const place = /^(.*) #(-?\d+)$/.exec(String(r.name || ''));
  if (!place || !STUDENT_ROSTER.includes(place[1])) return null;
  const [size, way, goalText, how, stopText] = String(r.form || '').split('·').map(p => p.trim());
  const goal = Number((/^Get (\d+) right$/.exec(goalText || '') || [])[1]) || 0;
  const limit = Number((/^Stop after (\d+) tries$/.exec(stopText || '') || [])[1]) || 0;
  if (!MULT_SIZES.includes(size) || !MULT_WAYS.includes(way) || !MULT_HOW[how] || !goal || (stopText && !limit)) return null;
  const key = Number(r.score) || 0, right = Number(r.correct) === key ? 0 : Number(r.correct) || 0;   // the sheet stores the score in Correct when Correct is 0
  const answered = Math.max(right, Number(r.total) || 0), stopped = right < goal && limit > 0 && answered >= limit;
  return { name: place[1], rowName: r.name, key, order: Number(place[2]), id: String(r.sessionId || ''), size, way, how, goal, limit, right, answered, stopped,
    done: r.done === true || r.done === 'true' || right >= goal || stopped, missed: String(r.wrongQuestions || '').split(' | ').filter(Boolean),
    elapsed: Number(r.elapsedSeconds) || 0, assigned: key ? new Date(key) : null };
}
function multAssignLists() {
  const items = (multAssignRows || []).map(parseMultAssign).filter(Boolean), open = s => (s.items.some(a => !a.done) ? 0 : 1);
  return STUDENT_ROSTER.map(name => ({ name, items: items.filter(a => a.name === name).sort((a, b) => a.order - b.order || a.key - b.key) }))
    .filter(s => s.items.length).sort((a, b) => open(a) - open(b) || ROSTER.indexOf(a.name) - ROSTER.indexOf(b.name));
}
const multItemsOf = name => (multAssignLists().find(s => s.name === name) || { items: [] }).items;
const multOpenCount = name => multItemsOf(name).filter(a => !a.done).length;
const multWhat = a => `${a.size} · ${a.way}`;
const multText = a => `${multWhat(a)} · Get ${a.goal} right · ${MULT_HOW[a.how]}` + (a.limit ? ` · Stop after ${a.limit} problems` : '');

async function loadMultAssignments() {
  multAssignLoading = true;
  renderMultTable();
  try {
    const rows = await (await fetch(`${SHEET_URL}?action=leaderboard&game=${MULT_ASSIGN_GAME}`, { cache: 'no-store' })).json();
    if (!Array.isArray(rows)) throw new Error('not a list');
    multAssignRows = rows; multAssignError = '';
  } catch (e) { multAssignError = '⚠️ Could not read the assignments. Check the connection, then press ↻ Refresh.'; }
  multAssignLoading = false;
  renderMultStudents(); renderMultTable(); renderOwed();
  return multAssignError ? null : multAssignRows;
}

/* ── 📌 sending ── */
function followMultGoal() {
  const goal = Number(multEl('multGoal').value);
  if (!multLimitTouched && Number.isInteger(goal) && goal > 0) multEl('multLimit').value = String(goal * 2);
}
async function postMultRows(rows) {
  for (let i = 0; i < rows.length; i += 5) await Promise.all(rows.slice(i, i + 5).map(r => fetch(SHEET_URL, {
    method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'submit', game: MULT_ASSIGN_GAME, sessionId: r.sessionId, name: r.name, form: r.form, score: r.score, maxScore: MULT_MAX_KEY,
      correct: 0, total: 0, percent: 0, done: r.done, tabSwitches: 0, wrongQuestions: '' })
  }).catch(() => {})));   // a lost send shows up in the read back, and is sent again (sendUntilSaved)
}
const multNoneRow = (a, at, n) => ({ name: a.rowName, sessionId: `MX-${at}-${n}`, form: 'None', score: at, done: true });
const multLanded = (rows, sent) => sent.filter(s => (rows || []).some(r => r.name === s.name && r.sessionId === s.sessionId));

async function sendMultAssignment() {
  const status = multEl('multStatus'), names = STUDENT_ROSTER.filter(n => multPicked.has(n));
  const [size, way, how, where] = ['multSize', 'multWay', 'multHow', 'multWhere'].map(id => multEl(id).value);
  const goal = Number(multEl('multGoal').value), limit = Number(multEl('multLimit').value);
  if (!names.length) { status.textContent = '⚠️ Pick at least one student.'; return; }
  if (!Number.isInteger(goal) || goal < 1 || goal > 20) { status.textContent = '⚠️ "Get … right" must be a whole number from 1 to 20.'; return; }
  if (!Number.isInteger(limit) || limit < goal || limit > 40) { status.textContent = `⚠️ "Stop after … problems" must be a whole number from ${goal} (the goal) to 40.`; return; }
  const who = `${names.length} student${names.length > 1 ? 's' : ''}`, replacing = where === 'replace' ? names.filter(n => multOpenCount(n) > 0) : [];
  const ask = (where === 'front' ? `Add this to the FRONT of the list for ${who}? It comes before anything they have now.` : where === 'replace' ? `REPLACE the list for ${who} with this?` : `Add this to the end of the list for ${who}?`) +
    `\n\n${multText({ size, way, how, goal, limit })}` + (replacing.length ? `\n\nTheir unfinished assignments are taken away: ${replacing.map(n => `${n} (${multOpenCount(n)})`).join('; ')}` : '');
  if (!confirm(ask)) return;
  multEl('multSend').disabled = true;
  status.textContent = '⏳ Sending…';
  const at = Date.now(), form = `${size} · ${way} · Get ${goal} right · ${how} · Stop after ${limit} tries`;
  const sent = names.map((name, i) => ({ student: name, name: `${name} #${where === 'front' ? -at : at}`, sessionId: `MA-${at}-${i + 1}`, form, score: at, done: false }));
  const clear = replacing.flatMap((name, i) => multItemsOf(name).filter(a => !a.done).map((a, k) => multNoneRow(a, at, `${i + 1}-${k + 1}`)));
  const rows = await sendUntilSaved([...clear, ...sent], postMultRows, loadMultAssignments, multLanded, status);
  const saved = multLanded(rows, sent), missing = sent.filter(s => !saved.includes(s)).map(s => s.student), unclear = clear.length - multLanded(rows, clear).length;
  saved.forEach(s => multPicked.delete(s.student));   // anyone not saved stays picked, ready to send again
  status.textContent = rows === null ? '⚠️ Sent, but the sheet could not be read back. Press ↻ Refresh to check.'
    : missing.length ? `⚠️ Saved for ${saved.length} of ${sent.length}. Not saved: ${missing.join('; ')} — still picked, press 📌 Assign again.`
    : unclear ? `⚠️ Assigned, but ${unclear} old assignment${unclear > 1 ? 's were' : ' was'} not taken away. Use ✕ Remove.`
    : `✓ Assigned to ${who}${where === 'front' ? ' (front of the list)' : where === 'replace' ? ' (list replaced)' : ''}.`;
  renderMultStudents();
  multEl('multSend').disabled = false;
}
async function takeMultAway(items, ask, good) {
  if (!items.length || !confirm(ask)) return;
  const status = multEl('multStatus'), at = Date.now(), sent = items.map((a, k) => multNoneRow(a, at, k + 1));
  status.textContent = '⏳ Sending…';
  const rows = await sendUntilSaved(sent, postMultRows, loadMultAssignments, multLanded, status);
  status.textContent = multLanded(rows, sent).length === sent.length ? good : '⚠️ Not all of it saved. Press ↻ Refresh, then try again.';
}
function removeMultAssignment(rowName) {
  const a = multAssignLists().flatMap(s => s.items).find(x => x.rowName === rowName);
  if (a) takeMultAway([a], a.done ? `Take this finished assignment off ${a.name}'s list?\n\n${multText(a)}` : `Take this assignment away from ${a.name}?\n\n${multText(a)}`, a.done ? `✓ Cleared from ${a.name}'s list.` : `✓ Taken away from ${a.name}.`);
}
function clearMultList(name) {
  const items = multItemsOf(name), open = items.filter(a => !a.done).length;
  takeMultAway(items, `Clear ${name}'s whole list (${items.length} assignments)?` + (open ? `\n\n${open} unfinished — they are taken away.` : ''), `✓ Cleared ${name}'s list.`);
}
// ✕ 12/7 (Marcos, his screenshot of Assigned now: "there should be a button that clears all of the done assignments" ·
// then "Clear Stopped too"): every finished assignment — ✅ Done and ⏹ Stopped at limit — off every list at once, the same as
// its own ✕ Clear. ✏️ Working and ⏳ Not started stay.
const multDoneItems = () => multAssignLists().flatMap(s => s.items).filter(a => a.done);
function clearMultDone() {
  const items = multDoneItems(), kids = new Set(items.map(a => a.name)).size, s = n => (n === 1 ? '' : 's');
  const stopped = items.filter(a => a.stopped).length, done = items.length - stopped;
  takeMultAway(items, `Clear all ${items.length} finished assignment${s(items.length)} (${done} ✅ Done, ${stopped} ⏹ Stopped at limit · ${kids} student${s(kids)}) off the lists?\n\n✏️ Working and ⏳ Not started ones stay.`,
    `✓ Cleared ${items.length} finished assignment${s(items.length)}.`);
}

/* ── drawing ── */
function pickMult(name, on) { if (on) multPicked.add(name); else multPicked.delete(name); }
function pickMultAll(on) { STUDENT_ROSTER.forEach(n => pickMult(n, on)); renderMultStudents(); }
function renderMultStudents() {
  multEl('multStudents').innerHTML = STUDENT_ROSTER.map(name => {
    const open = multOpenCount(name);
    return `<label><input type="checkbox" data-name="${escHtml(name)}"${multPicked.has(name) ? ' checked' : ''} onchange="pickMult(this.dataset.name, this.checked)">${escHtml(name)}${open ? ` 📌${open > 1 ? open : ''}` : ''}</label>`;
  }).join('');
}
function renderMultTable() {
  const el = multEl('multTable'), note = multAssignError ? `<p class="fact-assign-note">${escHtml(multAssignError)}</p>` : '';
  if (multAssignRows === null) { el.innerHTML = multAssignLoading ? '<p class="fact-assign-note">⏳ Reading the assignments…</p>' : note; return; }
  const lists = multAssignLists(), all = lists.flatMap(s => s.items);
  if (!lists.length) { el.innerHTML = note + '<p class="fact-assign-note">No one has an assignment right now.</p>'; return; }
  const pill = a => a.stopped ? '<span class="fact-assign-pill stopped">⏹ Stopped at limit</span>' : a.done ? '<span class="fact-assign-pill done">✅ Done</span>'
    : a.answered ? '<span class="fact-assign-pill working">✏️ Working</span>' : '<span class="fact-assign-pill waiting">⏳ Not started</span>';
  const rows = lists.map(({ name, items }, li) => {
    const current = items.find(a => !a.done);
    return items.map((a, i) => `<tr data-student="${escHtml(name)}"${!i && li ? ' class="fa-next-student"' : ''}>
      ${i ? '' : `<td class="fact-nowrap fact-assign-who-cell" rowspan="${items.length}">${escHtml(name)}${items.length > 1 ? `<div><button type="button" class="btn btn-ghost btn-sm" data-name="${escHtml(name)}" onclick="clearMultList(this.dataset.name)">✕ Clear all</button></div>` : ''}</td>`}
      <td class="fact-nowrap">${a === current ? '▶ ' : ''}${i + 1}</td>
      <td class="fa-cell"><div class="fa-what">${escHtml(multWhat(a))}</div><div class="fa-how"><span>${escHtml(MULT_HOW[a.how])}</span> · <span>Get ${a.goal} right</span></div></td>
      <td class="fact-last">${a.assigned ? `${a.assigned.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}<div class="fact-sub">${a.assigned.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</div>` : '—'}</td>
      <td class="fact-nowrap"><strong>${a.right} / ${a.goal}</strong> right${a.answered ? `<div class="fact-sub">${a.limit ? `${a.answered} of ${a.limit} problems` : `${a.answered} done`} · ${formatTime(a.elapsed)}</div>` : a.limit ? `<div class="fact-sub">stops after ${a.limit} problems</div>` : ''}</td>
      <td>${pill(a)}</td>
      <td class="fact-missed">${a.missed.length ? a.missed.slice(0, 4).map(m => `<div class="fa-miss">${escHtml(m)}</div>`).join('') + (a.missed.length > 4 ? `<div>+${a.missed.length - 4} more</div>` : '') : '—'}</td>
      <td><button type="button" class="btn btn-ghost btn-sm" data-row="${escHtml(a.rowName)}" onclick="removeMultAssignment(this.dataset.row)">${a.done ? '✕ Clear' : '✕ Remove'}</button></td></tr>`).join('');
  }).join('');
  const n = f => all.filter(f).length;
  const doneN = multDoneItems().length;   // ✕ 12/7: one button for every finished one (✅ Done, ⏹ Stopped)
  el.innerHTML = note + (doneN ? `<div style="margin:0 0 8px;"><button type="button" class="btn btn-ghost btn-sm" id="multClearDone" onclick="clearMultDone()">✕ Clear all ✅ Done + ⏹ Stopped (${doneN})</button></div>` : '') + `<table class="grid-table fact-assign-list"><thead><tr><th>Student</th><th>#</th><th>Assignment</th><th>Assigned</th><th>Progress</th><th>Status</th><th>Wrong boxes (typed)</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    <p class="fact-assign-note" style="margin-top:8px;">▶ = the one they are on now · ${n(a => !a.done && a.answered)} working · ${n(a => !a.done && !a.answered)} not started · ${n(a => a.stopped)} stopped at the limit · ${n(a => a.done && !a.stopped)} done</p>`;
}

/* every problem a student finished: { size, way, level, id, ok, at, misses } */
function multProblems(name) {
  const st = (dashData[MULT_GAME] || []).find(s => s.name === name);
  return ((st && st.sessions) || []).flatMap(s => {
    const [size, way, level] = String(s.form || '').split('·').map(p => p.trim());
    let log = [];
    try { log = JSON.parse(s.events || '[]'); } catch (e) { log = []; }
    const misses = liveMissEntries(s.wrongQuestions);
    return (Array.isArray(log) ? log : []).filter(e => e && e.e === 'answer').map(e => ({ size, way, level, id: e.id, ok: !!e.ok, at: new Date(e.at), misses: misses.filter(m => m.id === e.id) }));
  });
}
const multShown = p => multLevel === 'all' || p.level === multLevel;
function renderMultGrid() {
  multEl('multLevel').querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.level === multLevel));
  const rows = gridSorted(STUDENT_ROSTER.map((name, i) => ({ name, i, cells: gridCounts(multProblems(name).filter(multShown), MULT_SIZES, MULT_WAYS) })), multSort);
  const body = rows.map(({ name, cells }) => {
    return `<tr><td class="fact-nowrap">${escHtml(name)}</td>` + MULT_SIZES.map(size => MULT_WAYS.map(way => {
      const { right, n } = cells[`${size}|${way}`];
      if (!n) return '<td style="text-align:center;color:var(--muted);">–</td>';
      const pct = Math.round(right / n * 100), open = multOpen && multOpen.name === name && multOpen.size === size && multOpen.way === way;
      return `<td class="mult-tap ${pct >= 80 ? 'mult-hi' : pct >= 60 ? 'mult-mid' : 'mult-low'}${open ? ' mult-open' : ''}" data-name="${escHtml(name)}" data-size="${escHtml(size)}" data-way="${escHtml(way)}"><strong>${pct}%</strong><div class="fact-sub">${right}/${n}</div></td>`;
    }).join('')).join('') + '</tr>';
  }).join('');
  multEl('multGrid').innerHTML = `<table class="grid-table mult-grid"><thead>${gridHead(multSort, MULT_SIZES, MULT_WAYS, w => w.replace('The ', ''))}</thead><tbody>${body}</tbody></table>`;
  renderMultDetail();
}
function renderMultDetail() {
  const el = multEl('multDetail');
  if (!multOpen) { el.innerHTML = ''; return; }
  const list = multProblems(multOpen.name).filter(p => multShown(p) && p.size === multOpen.size && p.way === multOpen.way).sort((a, b) => b.at - a.at);
  el.innerHTML = `<div class="fact-assign" style="margin-top:12px;"><div class="section-title">${escHtml(`${multOpen.name} · ${multOpen.size} · ${multOpen.way}`)}</div>
    <table class="grid-table"><thead><tr><th>When</th><th>Problem</th><th>How</th><th>Wrong boxes</th></tr></thead><tbody>${list.map(p => `<tr>
      <td class="fact-nowrap">${p.at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${p.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</td>
      <td class="fact-nowrap">${p.ok ? '✓' : '✗'} ${escHtml(p.id)}</td><td>${escHtml(p.level || '')}</td>
      <td>${p.misses.length ? p.misses.map(m => `<div>${escHtml(m.text)}: typed ${escHtml(m.pick)}, right is ${escHtml(m.right)}</div>`).join('') : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}
function renderMult() {
  renderMultStudents(); renderMultTable();
  if (multAssignRows === null && !multAssignLoading && !multAssignError) loadMultAssignments();
  renderRightNow(dashData[MULT_GAME] || [], MULT_LIVE_AT);
  renderMultGrid();
}

/* 📋 Who Owes What: an open 📌 assignment is owed, like the fact assignments */
const OWE_MULT_BLOCK = { fam: null, game: null, view: 'mult', mult: true, members: [], label: '✖️ Multi-Digit (📌 assigned)' };
function oweMult(p, name, ctx) {
  if (!oweCounts(p, ctx)) return null;
  const open = multItemsOf(name).filter(a => !a.done);
  if (!open.length) return null;
  const names = open.map(a => multWhat(a) + (a.right ? ` (${a.right} of ${a.goal} right)` : ''));
  return { detail: `${open.length} to do: ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2} more` : ''}`, state: open.some(a => a.answered) ? 'working' : 'none' };
}
