// Pure logic, shared by the page and the tests. No DOM in here.
export const MAX = 6000;

export const mask = t => t
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email hidden]')
  .replace(/(?<!\d)(\+?\d[\d -]{8,}\d)(?!\d)/g, '[phone hidden]');

// Find a quote in the source, ignoring case, curly quotes and extra spaces.
// Returns [start, end] in the ORIGINAL text, or null. This is the "proof lock".
export function locate(source, quote) {
  let flat = '', map = [];
  for (let i = 0; i < source.length; i++) {
    let c = source[i].toLowerCase().replace(/[‘’]/, "'").replace(/[“”]/, '"');
    if (/\s/.test(c)) { if (flat.endsWith(' ')) continue; c = ' '; }
    flat += c[0]; map.push(i);
  }
  const q = String(quote || '').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
  if (q.length < 3) return null;
  const word = /[a-z0-9]/;
  for (let at = flat.indexOf(q); at >= 0; at = flat.indexOf(q, at + 1)) {
    const cut = (word.test(q[0]) && word.test(flat[at - 1] || '')) || (word.test(q.at(-1)) && word.test(flat[at + q.length] || ''));
    if (!cut) return [map[at], map[at + q.length - 1] + 1];
  }
  return null;
}

export const SLOTS = [
  ['goal', 'Main goal', /\b(goal|so that|to (sell|book|show|promote|collect|get))\b/i, 'What is the one thing visitors should be able to do?'],
  ['pages', 'Pages or screens', /\b(pages?|screens?|sections?)\b/i, 'Which pages do you need?'],
  ['features', 'Features', /\b(form|login|log in|payment|order|booking|search|gallery|menu|cart|chat|dashboard)\b/i, 'What must people be able to do on the site?'],
  ['content', 'Content (text and photos)', /\b(content|text|photos?|images?|logo|copy)\b/i, 'Who will provide the text and photos, and by when?'],
  ['deadline', 'Deadline', /\b(deadline|launch|go live|by (\d|mon|tue|wed|thu|fri|sat|sun|next|end)|before \w+|within \d+|in \d+ (days?|weeks?|months?)|\d{1,2}(st|nd|rd|th)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)/i, 'Which exact date must it be live?'],
  ['done', 'Definition of done', /\b(approve|sign.?off|accept|done when|complete when)\b/i, 'What has to work before you approve it?'],
  ['budget', 'Budget', /(₹|\$|\brs\.?\s?\d|\bbudget\b|\binr\b)/i, 'What budget range do you have in mind?'],
  ['design', 'Look and style', /\b(colou?rs?|theme|brand|design like|similar to|reference)\b/i, 'Can you share two websites you like, or your brand colours?'],
  ['hosting', 'Domain and hosting', /\b(domain|hosting|server)\b/i, 'Do you already have a domain and hosting?'],
  ['upkeep', 'Updates after launch', /\b(maintain|maintenance|update|support)\b/i, 'Who will update the site after launch?']
].map(([id, label, re, ask], rank) => ({ id, label, re, ask, rank }));

export const VAGUE = [
  ['quickly|asap|soon|urgent(ly)?', 'deadline', 'Which exact date must it be live?'],
  ['modern|beautiful|nice|clean|attractive|cool|professional|premium', 'design', 'Can you share two websites that look the way you mean?'],
  ['simple|basic|small', 'features', 'What is the smallest set of things it must do?'],
  ['some|few|several|etc\\.?|and so on|stuff', 'features', 'Can you list every item you have in mind?'],
  ['maybe|might|if possible|probably', 'features', 'Is this required for the first version, or optional?'],
  ['user.?friendly|fast|secure|good', 'done', 'How will we check that it is good enough?'],
  ['cheap|affordable|reasonable', 'budget', 'What amount are you comfortable with?']
].map(([w, slot, ask]) => ({ re: new RegExp(`\\b(${w})(?![a-z])`, 'gi'), slot, ask }));

const slotFor = s => SLOTS.find(x => x.re.test(s))?.id || 'features';
const rankOf = id => SLOTS.find(x => x.id === id)?.rank ?? 9;
let n = 0;
const point = (o) => ({ id: `p${Date.now()}-${n++}`, quote: '', ask: '', from: 'request', ...o });

export const clauses = t => t.split(/(?<=[.!?;])\s+|\n+|,\s*(?=(?:and |but )?(?:i|we|it|they)\b)|\s+(?=and (?:i|we|it)\b)/i)
  .map(s => s.replace(/^(and|but)\s+/i, '').replace(/[.!?;,]+$/, '').trim()).filter(s => s.length > 2);

function rulePoints(text) {
  const asks = /\b(need|want|should|must|include|add|build|make|create|have|has|i'?ll|we'?ll|i will|we will|budget|deadline|by|before|within|only|no|not|don'?t)\b/i;
  return clauses(text.replace(/’/g, "'")).filter(c => asks.test(c) || SLOTS.some(s => s.re.test(c)))
    .map(c => ({ text: c, quote: c, status: 'confirmed' }));
}

export function analyze(text, ai) {
  const points = [];
  for (const p of (ai?.length ? ai : rulePoints(text))) {
    const found = locate(text, p.quote);
    const vague = VAGUE.find(v => String(p.quote).match(v.re));
    const slot = SLOTS.some(s => s.id === p.slot) ? p.slot : SLOTS.find(s => s.re.test(p.quote))?.id || vague?.slot || 'features';
    let status = p.status === 'unclear' || vague ? 'unclear' : 'confirmed';
    if (!found) status = 'unclear';
    const shown = found ? text.slice(...found) : '';
    points.push(point({
      slot, status, quote: shown,
      // Confirmed points are always the client's own words.
      text: status === 'confirmed' ? shown : String(p.text || shown).slice(0, 200),
      ask: status === 'confirmed' ? '' : !found ? `Please confirm: ${String(p.text).slice(0, 150)}?` : (vague?.ask || p.ask || `What exactly do you mean by "${shown}"?`)
    }));
  }
  for (const v of VAGUE) for (const m of text.matchAll(v.re)) {
    if (!points.some(p => p.slot === v.slot && p.status === 'unclear' && p.quote.toLowerCase().includes(m[0].toLowerCase())))
      points.push(point({ slot: v.slot, status: 'unclear', quote: m[0], text: `"${m[0]}" is open to interpretation`, ask: v.ask }));
  }
  const dates = points.filter(p => p.slot === 'deadline' && p.status === 'confirmed');
  if (new Set(dates.map(p => p.quote.toLowerCase())).size > 1)
    dates.forEach(p => Object.assign(p, { status: 'unclear', ask: `More than one date is mentioned. Which one is final?` }));
  for (const s of SLOTS) if (!points.some(p => p.slot === s.id))
    points.push(point({ slot: s.id, status: 'missing', text: s.label, ask: s.ask }));
  return points.sort((a, b) => rankOf(a.slot) - rankOf(b.slot));
}

export function questions(points) {
  const open = points.filter(p => p.status === 'unclear' || p.status === 'missing')
    .sort((a, b) => rankOf(a.slot) - rankOf(b.slot));
  return [...new Set(open.map(p => p.ask).filter(Boolean))].slice(0, 7);
}

// A client's reply only closes points it clearly talks about, with no vague wording.
export function mergeReply(points, reply) {
  const changes = [], next = points.map(p => ({ ...p }));
  for (const c of clauses(reply)) {
    if (VAGUE.some(v => c.match(v.re)) || /\b(not sure|don'?t know|later|will see)\b/i.test(c)) continue;
    for (const s of SLOTS.filter(s => s.re.test(c))) {
      const hits = next.filter(p => p.slot === s.id && (p.status !== 'confirmed' || s.id === 'deadline' || s.id === 'budget'));
      const add = { status: 'confirmed', text: c, quote: c, ask: '', from: 'reply' };
      if (hits.length) {
        changes.push(`${s.label}: now "${c}" (was ${hits[0].status}${hits[0].quote ? `, "${hits[0].quote}"` : ''})`);
        Object.assign(hits[0], add);
        hits.slice(1).forEach(h => next.splice(next.indexOf(h), 1));
      } else if (!next.some(p => p.quote === c)) {
        changes.push(`${s.label}: added "${c}"`);
        next.push(point({ slot: s.id, ...add }));
      }
    }
  }
  return { points: next, changes };
}

export function brief(points) {
  const out = ['PROJECT BRIEF (draft)'];
  for (const s of SLOTS) {
    const here = points.filter(p => p.slot === s.id);
    const yes = here.filter(p => p.status === 'confirmed').map(p => `- ${p.text}`);
    const open = here.some(p => p.status === 'unclear' || p.status === 'missing');
    const mine = here.filter(p => p.status === 'added').map(p => `- ${p.text} (added by me, not confirmed by client)`);
    out.push('', s.label, ...yes, ...mine, ...(open || !yes.length ? ['- To be confirmed'] : []));
  }
  out.push('', 'Deliverables checklist', ...points.filter(p => p.status === 'confirmed').map(p => `[ ] ${p.text}`), '[ ] Get answers to the open questions');
  return out.join('\n');
}

// Edit guard: any line the user typed themselves gets labelled.
export function guard(generated, edited) {
  const known = new Set(generated.split('\n').map(l => l.trim()));
  return edited.split('\n').map(l => !l.trim() || known.has(l.trim()) || l.includes('not confirmed by client') ? l : `${l} (added by me, not confirmed by client)`).join('\n');
}
