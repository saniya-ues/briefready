import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, questions, mergeReply, brief, guard, locate, mask } from '../core.js';

const req = 'Need a modern website for my bakery ASAP. It should show our menu and have a contact form. I’ll send the photos.';
test('made-up quote is never Confirmed', () => {
  const p = analyze(req, [{ text: 'Online payments', quote: 'accept card payments', status: 'confirmed' }]);
  assert.ok(!p.some(x => x.status === 'confirmed'));
});
test('quote must match whole words', () => assert.equal(locate('a platform', 'form'), null));
test('vague words are flagged', () => {
  const u = analyze(req).filter(p => p.status === 'unclear').map(p => p.quote).join(' ');
  assert.match(u, /modern/i); assert.match(u, /ASAP/i);
});
test('gaps are reported, at most 7 questions', () => {
  const p = analyze(req);
  assert.ok(p.some(x => x.status === 'missing' && x.slot === 'budget'));
  assert.ok(questions(p).length <= 7);
});
test('reply closes the deadline', () => {
  const out = mergeReply(analyze(req), 'It must go live by 20 March.');
  assert.ok(out.points.some(p => p.slot === 'deadline' && p.status === 'confirmed' && p.from === 'reply'));
});
test('vague reply changes nothing', () => assert.equal(mergeReply(analyze(req), 'As soon as possible, maybe.').changes.length, 0));
test('typed lines are labelled', () => {
  const b = brief(analyze(req));
  assert.match(guard(b, b + '\n5 pages'), /5 pages \(added by me/);
  assert.equal(guard(b, b), b);
});
test('contacts are hidden', () => assert.doesNotMatch(mask('a@b.com +91 98765 43210'), /a@b|98765/));
test('unrelated text still gives a safe result', () => assert.ok(analyze('asdf qwer zxcv').every(p => p.status === 'missing')));
test('ASAP makes the deadline Unclear, not Missing', () => {
  const d = analyze(req).filter(p => p.slot === 'deadline').map(p => p.status);
  assert.deepEqual(d, ['unclear']);
});
