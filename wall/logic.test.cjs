process.env.TZ = 'America/Los_Angeles';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const W = require('./logic.js');
const at = (s) => new Date(s);
const ev = (title, start, who = 'david', more = {}) => ({ id: title, title, start, end: start, allDay: start.length === 10, who, ...more });
const now = at('2026-12-29T14:10:00-08:00');
const eye = ev('Eye doctor', '2026-12-29T15:00:00-08:00', 'dad');
const kids = ev('Kids arrive', '2026-12-29T17:30:00-08:00', 'kids');
const bday = ev('Birthday', '2026-12-29', 'david', { end: '2026-12-30' });
const release = ev('Release number', '2026-12-30T09:00:00-08:00');

test('home shows the big next event, and the list within the hour or on tap', () => {
  assert.equal(W.homeMode([kids], now, false), 'next');
  assert.equal(W.homeMode([kids], now, true), 'list');
  assert.equal(W.homeMode([eye, kids], now, false), 'list');
  assert.equal(W.homeMode([eye], at('2026-12-29T14:00:00-08:00'), false), 'list');
  assert.equal(W.homeMode([eye], at('2026-12-29T13:59:00-08:00'), false), 'next');
  assert.equal(W.homeMode([], now, false), 'next');
});
test('next event', () => {
  assert.equal(W.nextEvent([kids, eye], now).title, 'Eye doctor');
  assert.equal(W.nextEvent([eye], at('2026-12-29T15:09:00-08:00')).title, 'Eye doctor');
  assert.equal(W.nextEvent([eye], at('2026-12-29T15:11:00-08:00')), null);
  assert.equal(W.nextEvent([bday], now), null);
  const call = ev('Call', '2026-12-29T14:45:00-08:00');
  assert.equal(W.nextEvent([call, eye], now).title, 'Eye doctor', 'Dad first when close');
  assert.equal(W.nextEvent([ev('Call', '2026-12-29T14:20:00-08:00'), eye], now).title, 'Call');
  assert.equal(W.nextEvent([ev('Far', '2027-01-20T09:00:00-08:00')], now), null);
});
test('how long until', () => {
  assert.equal(W.until(eye, now), 'in 50 minutes');
  assert.equal(W.until(kids, now), 'in 3 and a half hours');
  assert.equal(W.until(eye, at('2026-12-29T14:00:00-08:00')), 'in an hour');
  assert.equal(W.until(eye, at('2026-12-29T14:59:00-08:00')), 'in 1 minute');
  assert.equal(W.until(eye, at('2026-12-29T15:03:00-08:00')), 'now');
  assert.equal(W.until(release, now), 'tomorrow');
});
test('what follows', () => {
  const f = W.following([release, bday, kids, eye], now, eye, 3);
  assert.deepEqual(f.map((x) => W.label(x.event, x.day, now)), ['All day', '5:30 PM', 'Tomorrow, 9:00 AM']);
  const trip = ev('Trip', '2026-12-29', 'david', { end: '2027-01-02' });
  assert.equal(W.following([trip], now, null, 3).length, 1, 'a long event is listed once');
});
test('days are this house\'s days', () => {
  const late = at('2026-12-29T23:30:00-08:00');
  assert.equal(W.dayKey(late), '2026-12-29');
  assert.equal(W.eventsOn([bday], late).length, 1);
  assert.equal(W.eventsOn([bday], at('2026-12-30T08:00:00-08:00')).length, 0);
  assert.equal(W.dayKey(W.addDays(at('2026-11-01T00:30:00-07:00'), 1)), '2026-11-02', 'clock change');
  assert.equal(W.dayPhrase(now), 'Tuesday afternoon');
  assert.equal(W.dayPhrase(at('2026-12-29T03:10:00-08:00')), 'Tuesday, middle of the night');
});
test('photos: this week in other years comes round often', () => {
  const day = (s) => +at(s + 'T12:00:00-08:00');
  assert.equal(W.yearsAgo(day('2023-12-31'), now), 3);
  assert.equal(W.yearsAgo(day('2025-12-27'), now), 1);
  assert.equal(W.yearsAgo(day('2026-12-25'), now), 0, 'this year is not a memory yet');
  assert.equal(W.yearsAgo(day('2025-07-04'), now), 0);
  assert.equal(W.yearsAgo(day('2025-12-30'), at('2027-01-01T10:00:00-08:00')), 1, 'across New Year');
  assert.equal(W.yearsAgo(null, now), 0);
  const album = [...Array(20)].map((_, i) => ({ id: 'p' + i, taken: day(i < 2 ? '2024-12-29' : '2025-06-01') }));
  const order = W.albumOrder(album, now, () => 0.5, []);
  assert.equal(order.length, 20); assert.equal(new Set(order).size, 20);
  assert.deepEqual([order[0], order[8]].map((p) => p.taken === day('2024-12-29')), [true, true], 'a memory now and then');
  // Asked again every hour after showing five: nothing comes back until all twenty have had their turn.
  const seen = [];
  for (let hour = 0; hour < 4; hour++) W.albumOrder(album, now, Math.random, seen).slice(0, 5).forEach((p) => seen.push(p.id));
  assert.equal(new Set(seen).size, 20);
  assert.deepEqual(W.albumOrder(album, now, Math.random, seen).map((p) => p.id), seen, 'then the longest ago first');
});
test('countdowns', () => {
  const c = W.countdowns([ev('Dad\'s birthday', '2027-01-03'), bday, kids, ev('Christmas', '2026-12-25'), ev('Dad\'s birthday', '2027-01-03')], now, 45);
  assert.deepEqual(c.map((x) => [x.title, x.days]), [['Birthday', 0], ["Dad's birthday", 5]]);
});
test('cooking times are read from the step, the longer one', () => {
  assert.equal(W.stepMinutes('Cook on griddle 2-3 min per side'), 3);
  assert.equal(W.stepMinutes('Simmer 25 to 30 minutes, stirring.'), 30);
  assert.equal(W.stepMinutes('Bake 1 hour'), 60);
  assert.equal(W.stepMinutes('Add 2 cups of stock'), 0);
});
test('looks', () => {
  const s = { look: 'pine', auto: false, day: 'daylight', night: 'slate' };
  const sun = { rise: '06:58', set: '16:52' };
  assert.equal(W.look(s, now, sun), 'pine');
  assert.equal(W.look({ ...s, auto: true }, now, sun), 'daylight');
  assert.equal(W.look({ ...s, auto: true }, at('2026-12-29T17:00:00-08:00'), sun), 'slate');
  assert.equal(W.look({ ...s, auto: true }, at('2026-12-29T03:00:00-08:00'), null), 'slate');
  assert.ok(W.inWindow(at('2026-12-29T00:30:00-08:00'), '23:00', '05:30'));
  assert.ok(!W.inWindow(now, '23:00', '05:30'));
  assert.ok(!W.inWindow(now, '00:00', '00:00'), 'same start and end means never');
});
test('a birthday is everyone\u2019s and shows once', () => {
  const b = (title, who, more) => ev(title, '2026-12-29', who, more);
  const got = W.shareBirthdays([b('Ashley\u2019s birthday', 'david'), b("Ashley's Birthday!", 'dad'), b('Ray bday', 'dad'), eye, b('Trash day', 'dad'), ev('Birthday dinner', '2026-12-29T18:00:00-08:00', 'dad')]);
  assert.deepEqual(got.map((e) => [e.title, e.who]), [['Ashley\u2019s birthday', 'birthday'], ['Ray bday', 'birthday'], ['Eye doctor', 'dad'], ['Trash day', 'dad'], ['Birthday dinner', 'dad']]);
});

test('a reminder rings from its moment for ten minutes, and Dad\'s stay out of David\'s room', () => {
  const r = ev('Reminder: Call the dentist', '2026-12-29T14:05:00-08:00'), dad = ev('reminder: pills', '2026-12-29T14:08:00-08:00', 'dad');
  const all = [r, dad, eye, ev('Reminder: Trash day', '2026-12-29'), ev('Reminder: later', '2026-12-29T14:30:00-08:00'), ev('Reminder: long ago', '2026-12-29T13:00:00-08:00')];
  assert.deepEqual(W.reminders(all, now, false).map((e) => e.title), [r.title, dad.title]);
  assert.deepEqual(W.reminders(all, now, 'davids_room').map((e) => e.title), [r.title]);
  assert.deepEqual(W.reminders(all, now, 'dads_room').map((e) => e.title), [dad.title], 'and David\'s out of Dad\'s');
});

test('an event over several days says how long it runs, and shows on each of them', () => {
  const trip = { ...ev('Trip', '2026-12-30'), end: '2027-01-04' }, one = { ...ev('Trash day', '2026-12-30'), end: '2026-12-31' };
  assert.equal(W.allDayWords(trip), 'Until Jan 3');
  assert.equal(W.allDayWords(one), 'All day');
  assert.equal(W.allDayWords(ev('Old', '2026-12-30')), 'All day');
  assert.deepEqual(['2026-12-29', '2026-12-30', '2027-01-03', '2027-01-04'].map((k) => W.onDay(trip, k)), [false, true, true, false]);
});

test('tomorrow is tomorrow, not the morning after', () => {
  const at = (id, start) => ({ ...ev(id, start), allDay: false, end: start });
  const night = new Date('2026-12-28T22:24:00-08:00');
  assert.equal(W.nextEvent([at('Twilio', '2026-12-30T09:00:00-08:00')], night), null);
  assert.equal(W.nextEvent([at('Dentist', '2026-12-29T23:30:00-08:00')], night).title, 'Dentist');
});
