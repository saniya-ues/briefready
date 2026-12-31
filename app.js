import { analyze, questions, mergeReply, brief, guard, locate, mask, SLOTS } from './core.js';

const $ = id => document.getElementById(id);
const KEY = 'briefready-draft';
const empty = () => ({ input: '', source: '', points: [], edit: null, changes: [], reply: '' });
let s = empty(), history = [], busy = false, run = 0;

const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
const say = t => { $('msg').textContent = t; };
const store = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const save = () => store(KEY, JSON.stringify(s));
const snapshot = () => { history.push(JSON.stringify(s)); if (history.length > 20) history.shift(); };
const change = fn => { snapshot(); fn(); s.edit = s.edit && guard(brief(s.points), s.edit); render(); };

function highlight(quote) {
  const at = locate(s.source, quote), box = $('source');
  if (!at) return say('That quote comes from the client’s reply, not the first message.');
  const m = el('mark', s.source.slice(...at));
  box.replaceChildren(s.source.slice(0, at[0]), m, s.source.slice(at[1]));
  m.scrollIntoView({ block: 'nearest' });
}

function row(p) {
  const li = el('li', '', { className: p.status });
  const label = { confirmed: '✓ Confirmed', unclear: '? Unclear', missing: '! Missing', added: '+ Added by you, not confirmed by client' }[p.status];
  li.append(el('b', `${label} · ${SLOTS.find(x => x.id === p.slot)?.label}`), el('small', p.text));
  if (p.quote) li.append(el('button', `“${p.quote}”${p.from === 'reply' ? ' (from reply)' : ''}`, { className: 'quote', onclick: () => highlight(p.quote) }));
  const act = el('div', '', { className: 'row' });
  act.append(
    el('button', 'Edit', { onclick: () => {
      const input = el('input', '', { value: p.text, maxLength: 200, ariaLabel: 'Edit point' });
      const ok = el('button', 'Save', { onclick: () => {
        const v = input.value.trim();
        if (!v || v === p.text) return render();
        change(() => Object.assign(p, { text: v, status: 'added', quote: '', ask: '' }));
      } });
      act.replaceChildren(input, ok); input.focus();
    } }),
    el('button', 'Remove', { onclick: () => change(() => { s.points = s.points.filter(x => x !== p); }) })
  );
  li.append(act);
  return li;
}

function render() {
  $('input').value = s.input;
  $('count').textContent = `${s.input.length} / 6000`;
  $('undo').disabled = !history.length;
  $('result').hidden = !s.source;
  $('source').textContent = s.source;
  $('points').replaceChildren(...s.points.map(row));
  $('tally').textContent = ['confirmed', 'unclear', 'missing'].map(k => `${s.points.filter(p => p.status === k).length} ${k}`).join(', ');
  const q = questions(s.points);
  $('questions').replaceChildren(...(q.length ? q : ['No open questions. Check the brief with your client.']).map(t => el('li', t)));
  $('changes').replaceChildren(...s.changes.map(t => el('li', t)));
  $('brief').value = s.edit ?? brief(s.points);
  $('reply').value = s.reply;
  save();
}

$('go').onclick = async () => {
  const text = s.input.trim();
  if (busy) return;
  if (text.length < 10 || !/\p{L}{3}/u.test(text)) return say('Paste a request with at least a short sentence, then press Review request.');
  busy = true; const mine = ++run; $('go').disabled = true; say('Reading the request…');
  const source = mask(text);
  let ai = null, note = 'Review ready. Check each point.';
  try {
    const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: source }), signal: AbortSignal.timeout(28000) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'AI unavailable.');
    ai = (await r.json()).points;
  } catch (e) {
    note = `Basic review only: the AI step did not run (${e.name === 'Error' ? e.message : 'no connection'}). Check the points carefully.`;
  }
  busy = false; $('go').disabled = false;
  if (mine !== run) return;
  change(() => Object.assign(s, { source, points: analyze(source, ai), edit: null, changes: [], reply: '' }));
  say(note);
  $('result').scrollIntoView();
};

const samples = {
  Bakery: 'Need a modern website for my bakery ASAP. It should show our menu and have a contact form. I’ll send the photos.',
  'College fest': 'We want a simple site for our college fest with an event schedule page and a registration form. It must go live by 20 February. Budget is Rs 3000.',
  Vague: 'Build something nice for my business quickly, maybe with payments.'
};
$('samples').append(...Object.entries(samples).map(([k, v]) => el('button', k, { type: 'button', onclick: () => { snapshot(); s.input = v; render(); say('Sample added. Press Review request.'); } })));

$('input').oninput = e => { s.input = e.target.value; $('count').textContent = `${s.input.length} / 6000`; save(); };
$('reply').oninput = e => { s.reply = e.target.value; save(); };
$('brief').oninput = e => { s.edit = e.target.value; save(); };
$('undo').onclick = () => { if (history.length) { run++; s = JSON.parse(history.pop()); render(); say('Undone.'); } };
$('clear').onclick = () => { run++; snapshot(); s = empty(); render(); store(KEY, null); history = []; $('undo').disabled = true; say('Your saved draft was cleared.'); };
$('add').onclick = () => {
  const v = $('new').value.trim();
  if (!v) return say('Type a note first.');
  change(() => s.points.push({ id: String(Date.now()), slot: 'features', status: 'added', text: v, quote: '', ask: '' }));
  $('new').value = '';
};
$('merge').onclick = () => {
  if (!s.reply.trim()) return say('Paste the client’s reply first.');
  const out = mergeReply(s.points, mask(s.reply));
  if (!out.changes.length) return say('Nothing new was clear enough to update. Edit the points by hand if needed.');
  change(() => Object.assign(s, out, { reply: '' }));
  say(`${out.changes.length} update(s) made. Press Undo to reverse.`);
};
const output = () => guard(brief(s.points), $('brief').value);
async function copy(text) {
  try { await navigator.clipboard.writeText(text); say('Copied.'); }
  catch { say('Copy was blocked by the browser. Select the text and copy it yourself.'); }
}
$('copyb').onclick = () => copy(output());
$('copyq').onclick = () => copy(questions(s.points).map((q, i) => `${i + 1}. ${q}`).join('\n') || 'No open questions.');
$('down').onclick = () => {
  const a = el('a', '', { href: URL.createObjectURL(new Blob([output()], { type: 'text/plain' })), download: 'project-brief.txt' });
  a.click(); URL.revokeObjectURL(a.href); say('Downloaded project-brief.txt.');
};
window.onbeforeprint = () => { $('brief').value = output(); $('brief').style.height = `${$('brief').scrollHeight + 20}px`; };
window.onafterprint = () => { $('brief').style.height = ''; render(); };
$('print').onclick = () => window.print();
$('reset').onclick = () => change(() => { s.edit = null; });
const theme = t => { document.documentElement.dataset.theme = t; $('theme').textContent = t === 'dark' ? 'Light mode' : 'Dark mode'; store('briefready-theme', t); };
$('theme').onclick = () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

try {
  theme(localStorage.getItem('briefready-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old && Array.isArray(old.points)) s = { ...empty(), ...old };
} catch {}
render();
