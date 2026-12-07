const test = require('node:test');
const assert = require('node:assert/strict');
const deadlines = require('../electron/deadlines');

const day = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

test('"due this Sunday" counts from the post date, not today (DANC Movement Activity)', () => {
  const r = deadlines.analyze([{
    ou: '1', src: 'announcement', where: 'Week 7',
    posted: new Date(2026, 8, 29, 10, 0).toISOString(),     // Tue Sep 29 2026
    text: 'Week 7.\nYour first Movement Activity is due this Sunday.'
  }]);
  const hit = r.find((x) => x.kind === 'due' && /Movement Activity/.test(x.name));
  assert.ok(hit, 'found the Movement Activity');
  assert.deepEqual(day(new Date(hit.d)), [2026, 10, 4]);
  assert.equal(hit.ordinal, 1);
});

test('"Tuesday 13th" with no month gets the next 13th that is a Tuesday', () => {
  const ref = new Date(2026, 9, 1, 9, 0);                    // Thu Oct 1 2026
  const ds = deadlines.datesIn('The midterm is on Tuesday 13th in class.', ref);
  assert.equal(ds.length, 1);
  assert.deepEqual(day(ds[0].d), [2026, 10, 13]);
});

test('a date with no time means the end of that day', () => {
  const ds = deadlines.datesIn('Lab 6 is due Oct 4', new Date(2026, 8, 20));
  assert.equal(ds[0].d.getHours(), 23);
  assert.equal(ds[0].d.getMinutes(), 59);
});

test('"before you take the Test 1" makes a do-first task', () => {
  const r = deadlines.analyze([{
    ou: '1', src: 'announcement', where: 'x', posted: new Date(2026, 9, 1).toISOString(),
    text: 'Take the Respondus set up quiz before you take the Test 1.'
  }]);
  const b = r.find((x) => x.kind === 'before');
  assert.ok(b);
  assert.match(b.before, /Test 1/);
});

test('a length is not a date', () => {
  assert.equal(deadlines.datesIn('The video is 10 minutes and 39 seconds long', new Date(2026, 8, 1)).length, 0);
});

test('a date on its own line before "Final exam will open…" is the exam\'s date (CSE 1321 final)', () => {
  const r = deadlines.analyze([{
    ou: '1', src: 'announcement', where: 'x',
    posted: new Date(2026, 10, 29, 14, 13).toISOString(),   // Sun Nov 29 2026
    text: 'Nov 30 - Dec 7, 2026, final exams begin Dec 8.\nModule 7 Review. Quiz 9 due Dec 6, Quiz 10 due Dec 7.\n' +
          'Tuesday Dec 08, 01:00 PM – 03:00 PM. Final exam will open at 12:30 PM and close at 3:30 PM Eastern Standard Time.\n' +
          'Your lab final is this week. Good Luck'
  }]);
  const f = r.filter((x) => /final/i.test(x.name));
  assert.equal(f.length, 1, 'one final exam, not the exam period in the title');
  const d = new Date(f[0].d);
  assert.deepEqual(day(d), [2026, 12, 8]);
  assert.equal(d.getHours(), 13);
  assert.ok(r.some((x) => x.name === 'Quiz 10'));
});

test('"Final Exam is Open (Mon. 12/7- Fri. 12/11)" is one window, due Friday (DANC final)', () => {
  const r = deadlines.analyze([{
    ou: '1', src: 'announcement', where: 'Final Exam is Open (Mon. 12/7- Fri. 12/11)',
    posted: new Date(2026, 11, 6, 9, 0).toISOString(),       // Sun Dec 6 2026
    text: 'Final Exam is Open (Mon. 12/7- Fri. 12/11).\nThe Final Exam is open from Monday 12/7 through Friday 12/11 at 11:59 PM.'
  }]);
  assert.ok(r.length >= 1);
  for (const x of r) {
    assert.equal(x.kind, 'due');
    assert.deepEqual(day(new Date(x.d)), [2026, 12, 11], 'closes Friday, not Monday');
    assert.deepEqual(day(new Date(x.opens)), [2026, 12, 7], 'opens Monday');
  }
});

test('"opens Monday … and closes Friday" joins into one window', () => {
  const r = deadlines.analyze([{
    ou: '1', src: 'announcement', where: 'x', posted: new Date(2026, 11, 6).toISOString(),
    text: 'The final exam opens Monday, December 7 and closes Friday, December 11 at 11:59 PM.'
  }]);
  assert.equal(r.length, 1);
  assert.deepEqual(day(new Date(r[0].opens)), [2026, 12, 7]);
  assert.deepEqual(day(new Date(r[0].d)), [2026, 12, 11]);
});

test('"Quiz 5 opens Monday 12/7" says when it opens, not that it is due', () => {
  const r = deadlines.analyze([{
    ou: '1', src: 'announcement', where: 'x', posted: new Date(2026, 11, 6).toISOString(),
    text: 'Quiz 5 opens Monday 12/7.'
  }]);
  assert.equal(r.length, 1);
  assert.equal(r[0].kind, 'opens');
  assert.equal(r[0].d, undefined);
  assert.equal(new Date(r[0].opens).getHours(), 0);
});

test('a "Mon." in the middle of a line does not end the sentence', () => {
  assert.deepEqual(deadlines.sentences('Final Exam is Open (Mon. 12/7- Fri. 12/11). Good luck everyone.'),
    ['Final Exam is Open (Mon 12/7- Fri 12/11).', 'Good luck everyone.']);
});
