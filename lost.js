/* ═══════════════════════════════════════════════════
   📮 FINISHED, BUT THE SCORE DIDN'T SAVE (Marcos 12/21/2026, "did fakeem finish his A&G test" → "Yes, look into it").
   A site sends a finished score once. When the sheet is busy it can be lost, or an older save of the same try can land on top
   of it (both seen to leave the same row on the stand-in sheet): the try then stays "Working" on its last question forever.
   The site ALSO keeps the student's own finished list, which spot-sync.js copies to the sheet ('_records') and re-sends.
   This file asks that list (POST spotGet, reads only) about the tries stopped on their LAST question, one at a time, and shows
   the ones that were finished in a box on the Overview, each with a ✓ Save button. Nothing is written until Mr. O taps it.
   - A match: the same part's site, the same total, a score the questions left can explain, no less time than the row, and no
     finished row that already is that try. Two possible entries: none shown (never a guess).
   - Save sends the try's own finished row (the same Session ID, so the sheet replaces the unfinished one), reads it back
     (POST progress) and sends it again if it is not there; first it asks whether the finish has arrived meanwhile.
   Its own file, like todo.js: if it does not load, every other page works as before.
═══════════════════════════════════════════════════ */
const LOST_DAYS = 14;                 // tries saved in the last 2 weeks
const LOST_WAIT_MS = 3 * 60000;       // a try saved less than 3 minutes ago is still being worked on
const LOST_AGAIN_MS = 5 * 60000;      // a try the list does not have yet is asked about again after this
const LOST_SITES = [[/^inference-practice-/, 'inference-practice'], [/^pos-/, 'parts-of-speech-hq'], [/^find-the-proof/, 'find-the-proof'], [/^main-idea/, 'main-idea-and-supporting-details']];

let lostFound = [];                   // { key, game, name, sess, rec }
let lostRunning = false;
const lostAsked = new Map();          // try → when its list was last asked
const lostSaid = new Map();           // try → what its Save said

const lostKey = (game, name, s) => `${game}|${name}|${s.sessionId}`;
const lostAt = s => new Date(s.timestamp).getTime() || 0;
function lostSiteOf(game) {
  const rep = SKILL_REPORTS[game];
  if (rep && rep.site) return rep.site;
  const rule = LOST_SITES.find(([re]) => re.test(game));
  return rule ? rule[1] : '';
}
const lostPost = body => fetch(SHEET_URL, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(45000) })
  .then(r => r.json()).then(j => { if (!j || j.error || j.ok === false) throw new Error((j && j.error) || 'no answer'); return j; });

// the tries stopped on their last question, not finished in any row
function lostCandidates(now = Date.now()) {
  const out = [];
  Object.entries(dashData).forEach(([game, list]) => {
    if (HIDDEN_GAMES.has(game) || !Array.isArray(list) || !lostSiteOf(game)) return;
    list.forEach(st => {
      if (!STUDENT_ROSTER.includes(st.name)) return;
      (st.sessions || []).forEach(s => {
        if (s.status !== 'inprogress' || !s.sessionId) return;
        const log = eventsOf(s), on = log[log.length - 1], age = now - lostAt(s);
        if (!on || on.e !== 'on' || !(Number(on.of) > 0) || Number(on.q) !== Number(on.of)) return;
        if (age < LOST_WAIT_MS || age > LOST_DAYS * 864e5) return;
        if (st.sessions.some(x => x.status === 'complete' && String(x.sessionId).replace(/-F$/, '') === String(s.sessionId))) return;
        out.push({ key: lostKey(game, st.name, s), game, name: st.name, sess: s });
      });
    });
  });
  return out.sort((a, b) => lostAt(b.sess) - lostAt(a.sess));
}

// this try's own entry on the student's finished list, or null
function lostEntryOf(stores, c) {
  const s = c.sess, total = Number(s.total), score = Number(s.score) || 0, time = Number(s.elapsed) || 0;
  const left = Math.max(1, total - new Set(eventsOf(s).filter(e => e && e.e === 'answer' && e.id).map(e => e.id)).size);
  const site = lostSiteOf(c.game);
  const doneRows = Object.keys(dashData).filter(g => lostSiteOf(g) === site)
    .flatMap(g => ((dashData[g] || []).find(x => x.name === c.name) || { sessions: [] }).sessions).filter(x => x.status === 'complete');
  const isRow = r => doneRows.some(x => Number(x.score) === Number(r.score) && Number(x.total) === Number(r.total) && Math.abs((Number(x.elapsed) || 0) - (Number(r.elapsed) || 0)) <= 2);
  const startedAt = new Date(s.startedAt).getTime() || 0;
  const hits = Object.values(stores || {}).filter(v => v && v.kind === 'list')
    .flatMap(v => Object.values(v.items || {})).filter(it => it && it.e && it.e.done && !it.e.fromSheet && Number(it.t) > 0)
    .filter(({ e, t }) => (!e.name || e.name === c.name) && Number(e.total) === total && Number(e.score) >= score && Number(e.score) <= score + left
      && Number(e.elapsed) >= time - 1 && t > startedAt && Math.abs(t - lostAt(s)) < 6 * 3600e3
      && (!e.section || !/^[a-z]+$/.test(e.section) || c.game.endsWith('-' + e.section) || !/^(ag|aa|ds|talent|awoc)-/.test(c.game)) && !isRow(e));
  return hits.length === 1 ? { ...hits[0].e, t: Number(hits[0].t) } : null;
}

// the finished row the try should have left
function lostRow({ game, name, sess: s, rec }) {
  const at = new Date(rec.t).toISOString(), log = eventsOf(s).filter(e => e && e.e !== 'on');
  const answered = new Set(log.filter(e => e.e === 'answer' && e.id).map(e => e.id));
  const cfg = SKILL_REPORTS[game], q = Number(s.total);
  // the part's questions (a table = one), when the dashboard's list is the whole try
  const all = cfg && cfg.bank ? [...new Set(Object.keys(cfg.bank).filter(id => id[0] === cfg.form).map(id => id.replace(ROW_ID, '')))] : [];
  const left = all.length === q ? all.filter(id => !answered.has(id)) : [];
  const gain = Number(rec.score) - (Number(s.score) || 0);
  // the last question's box: only when the score says how it went (every one left right, or every one missed)
  const known = left.length > 0 && left.length === q - answered.size && (gain === left.length || gain === 0);
  const more = known ? left.map(id => ({ at, e: 'answer', q, on: Number(rec.elapsed) || 0, id, ok: gain > 0 })) : [];
  // its words: the student's version's; a leveled site's or an unread version's would be the wrong ones → its skill only
  const words = id => { const v = tryVersion(s), own = versionLabel(game, id, v), bank = String(cfg.bank[id] || ''); return plainText(own || (cfg.site && !(v > 1) ? bank : (/^\([^)]*\)/.exec(bank) || [''])[0])); };
  const misses = known && gain === 0 ? left.map(id => `[${id}] ${words(id)}`.trim()) : [];
  return { action: 'submit', game, sessionId: s.sessionId, name, form: s.form || '', status: 'Complete', done: true,
    score: Number(rec.score), total: Number(s.total), maxScore: Number(s.total), percent: Math.round(rec.score / s.total * 100),
    elapsed: Number(rec.elapsed) || Number(s.elapsed) || 0, minSecs: 0, tabSwitches: Number(s.tabSwitches) || 0,
    wrongQuestions: [s.wrongQuestions, ...misses].filter(Boolean).join(' | '), startedAt: s.startedAt || '', finishedAt: at,
    events: JSON.stringify([...log, ...more, { at, e: 'finish', q, on: Number(rec.elapsed) || 0 }]) };
}

// after each load: the box follows the new data, then any try not asked about lately is looked up, one at a time
async function lostCheck() {
  const now = Date.now(), open = lostCandidates(now), keys = new Set(open.map(c => c.key));
  lostFound = lostFound.filter(f => keys.has(f.key) || lostSaid.has(f.key));
  renderLost();
  if (lostRunning) return;
  lostRunning = true;
  try {
    for (const c of open) {
      if (lostFound.some(f => f.key === c.key) || now - (lostAsked.get(c.key) || 0) < LOST_AGAIN_MS) continue;
      lostAsked.set(c.key, now);
      const site = lostSiteOf(c.game);
      try {
        const got = await lostPost({ action: 'spotGet', site, name: c.name, recs: [site] });
        const rec = lostEntryOf((got.recs || {})[site], c);
        if (rec && !lostFound.some(f => f.key === c.key)) { lostFound = [...lostFound, { ...c, rec }]; renderLost(); }
      } catch (err) { console.warn('finished list not read', c.game, err); }   // asked again after LOST_AGAIN_MS
    }
  } finally { lostRunning = false; }
}

function renderLost() {
  const el = document.getElementById('lostFinishes');
  if (!el) return;
  if (!lostFound.length) { el.innerHTML = ''; return; }
  const n = lostFound.filter(f => lostSaid.get(f.key) !== 'saved').length;
  el.innerHTML = `<div class="lost-box"><div class="lost-title">📮 ${n ? `${n} finished score${n > 1 ? 's' : ''} didn’t save` : 'Every finished score is saved'}</div>
    ${n ? `<div class="lost-sub">Their own site says they finished, but the dashboard still shows “Working”. Tap ✓ to save the score they got.</div>` : ''}
    ${lostFound.map(f => {
      const said = lostSaid.get(f.key), score = `${f.rec.score}/${f.sess.total} (${Math.round(f.rec.score / f.sess.total * 100)}%)`;
      return `<div class="lost-row"><div><b>${escHtml(f.name)}</b> · ${escHtml(GAME_LABELS[f.game] || f.game)}: <b>${score}</b> <span class="lost-when">finished ${escHtml(formatSessionDate(new Date(f.rec.t)))}</span></div>
        ${said === 'saved' ? '<span class="lost-ok">✅ Saved</span>' : `<button type="button" class="btn btn-primary btn-sm" data-lost="${escHtml(f.key)}"${said === 'busy' ? ' disabled' : ''}>${said === 'busy' ? '⏳ Saving…' : `✓ Save ${f.rec.score}/${f.sess.total}`}</button>`}
        ${said === 'failed' ? '<span class="lost-bad">⚠️ It did not save. Try again in a minute.</span>' : ''}</div>`;
    }).join('')}</div>`;
}

async function saveLost(key) {
  const f = lostFound.find(x => x.key === key);
  if (!f || ['busy', 'saved'].includes(lostSaid.get(key))) return;
  lostSaid.set(key, 'busy'); renderLost();
  const row = lostRow(f), id = String(f.sess.sessionId);
  const same = t => Number(t.score) === row.score && Number(t.total) === row.total;
  // is the try finished on the sheet now? (its unfinished row is gone, and a finished one with this score is there)
  const landed = async () => {
    const got = await lostPost({ action: 'progress', name: f.name, games: [f.game], open: true });
    const open = ((got.open || {})[f.game] || []).some(o => String(o.sessionId) === id);
    return !open && ((got.games || {})[f.game] || []).some(same);
  };
  try {
    let ok = await landed();   // it may have arrived since the page loaded: then nothing is sent
    for (let n = 0; !ok && n < 3; n++) {
      if (n) await new Promise(done => setTimeout(done, 1500 * n));
      await lostPost(row).catch(err => console.warn('finished score not sent', err));
      ok = await landed();
    }
    lostSaid.set(key, ok ? 'saved' : 'failed');
    if (ok) refreshData();
  } catch (err) {
    console.error('finished score', f.game, err);
    lostSaid.set(key, 'failed');
  }
  renderLost();
}

document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-lost]');
  if (b) saveLost(b.dataset.lost);
});
