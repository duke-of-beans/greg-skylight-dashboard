// Wall logic with no screen in it: dates, what comes next, which look, which home.
// Plain functions, tested in wall/logic.test.mjs. Runs in the tablet's WebView 95.
var Wall = (function () {
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MIN = 60000, HOUR = 60 * MIN;
  function two(n) { return ('0' + n).slice(-2); }
  function dayKey(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); }
  // A bare date means that day here, not midnight in London.
  function when(v) { return new Date(v.length === 10 ? v + 'T00:00:00' : v); }
  function clock(d) { return (d.getHours() % 12 || 12) + ':' + two(d.getMinutes()); }
  function clockAp(d) { return clock(d) + (d.getHours() < 12 ? ' AM' : ' PM'); }
  function partOfDay(d) {
    var h = d.getHours();
    return h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
  }
  // "Tuesday afternoon"; before dawn it says so plainly, because 3:10 on its own does not.
  function dayPhrase(d) { return d.getHours() < 5 ? DAYS[d.getDay()] + ', middle of the night' : DAYS[d.getDay()] + ' ' + partOfDay(d); }
  function monthDay(d) { return MONTHS[d.getMonth()] + ' ' + d.getDate(); }

  function onDay(e, key) {
    if (!e.allDay) return dayKey(when(e.start)) === key;
    var last = e.end && e.end > e.start ? e.end : null; // all-day ends are exclusive
    return e.start <= key && (last ? key < last : key === e.start);
  }
  // "All day", or "Until Jan 3" for one that runs on. All-day ends are exclusive.
  function allDayWords(e) {
    var last = e.end > e.start ? addDays(when(e.end), -1) : when(e.start);
    return dayKey(last) > e.start ? 'Until ' + MONTHS[last.getMonth()].slice(0, 3) + ' ' + last.getDate() : 'All day';
  }
  function eventsOn(events, d) {
    var key = dayKey(d);
    return events.filter(function (e) { return onDay(e, key); })
      .sort(function (a, b) { return (a.allDay ? 0 : 1) - (b.allDay ? 0 : 1) || when(a.start) - when(b.start); });
  }
  // Still worth showing as "next": not started, or started in the last ten minutes.
  function isAhead(e, now) { return !e.allDay && when(e.start) - now > -10 * MIN; }
  // The next thing: Dad's first when two are close, since this is his kitchen.
  function nextEvent(events, now) {
    var limit = addDays(now, 2).setHours(0, 0, 0, 0); // today and tomorrow, to the minute
    var ahead = events.filter(function (e) { return isAhead(e, now) && when(e.start) < limit; })
      .sort(function (a, b) { return when(a.start) - when(b.start); });
    if (!ahead.length) return null;
    var first = ahead[0];
    for (var i = 0; i < ahead.length; i++) {
      if (ahead[i].who === 'dad' && when(ahead[i].start) - when(first.start) <= 30 * MIN) return ahead[i];
    }
    return first;
  }
  // Reminders whose moment has come, for ten minutes. Dad's do not ring in David's room.
  function reminders(events, now, room) {
    return events.filter(function (e) { var late = now - when(e.start); return !e.allDay && /^reminder:/i.test(e.title) && late >= 0 && late < 10 * MIN && !(room && e.who === (room === 'dads_room' ? 'david' : 'dad')); });
  }
  function until(e, now) {
    var ms = when(e.start) - now, mins = Math.round(ms / MIN);
    if (mins <= 0) return 'now';
    if (mins < 60) return 'in ' + mins + (mins === 1 ? ' minute' : ' minutes');
    if (dayKey(when(e.start)) !== dayKey(now)) return dayKey(when(e.start)) === dayKey(addDays(now, 1)) ? 'tomorrow' : 'on ' + DAYS[when(e.start).getDay()];
    var half = Math.round(mins / 30) / 2, h = Math.floor(half);
    if (h === 1 && half === 1) return 'in an hour';
    return 'in ' + (half === h ? h : h + ' and a half') + ' hours';
  }
  // David's rule: the big next event by default; the day's list when the calendar
  // is opened, or when anything is within the hour.
  function homeMode(events, now, calendarOpen) {
    if (calendarOpen) return 'list';
    var n = nextEvent(events, now);
    return n && when(n.start) - now <= HOUR ? 'list' : 'next';
  }
  // What to put beside the big one: later today, then tomorrow, all-day things included.
  function following(events, now, main, count) {
    var out = [], day = addDays(now, 0);
    for (var i = 0; i < 7 && out.length < count; i++, day = addDays(day, 1)) {
      eventsOn(events, day).forEach(function (e) {
        if (out.length >= count || (main && e.id === main.id && e.start === main.start)) return;
        if (i === 0 && !e.allDay && !isAhead(e, now)) return;
        if (out.some(function (o) { return o.event === e; })) return;
        out.push({ event: e, day: i });
      });
    }
    return out;
  }
  function label(e, dayOffset, now) {
    var t = e.allDay ? 'All day' : clockAp(when(e.start));
    if (!dayOffset) return t;
    var name = dayOffset === 1 ? 'Tomorrow' : DAYS[addDays(now, dayOffset).getDay()];
    return e.allDay ? name : name + ', ' + t;
  }

  // Minutes from midnight; "17:30" -> 1050
  function mins(hhmm) { var p = hhmm.split(':'); return +p[0] * 60 + +p[1]; }
  function inWindow(now, from, to) {
    var m = now.getHours() * 60 + now.getMinutes(), a = mins(from), b = mins(to);
    return a === b ? false : a < b ? m >= a && m < b : m >= a || m < b;
  }
  function look(settings, now, sun) {
    if (!settings.auto) return settings.look;
    var rise = (sun && sun.rise) || '06:45', set = (sun && sun.set) || '17:30';
    return inWindow(now, rise, set) ? settings.day : settings.night;
  }
  function routineNow(now) { var h = now.getHours(); return h < 12 ? 'morning' : h < 18 ? 'after_school' : 'bedtime'; }

  // Was this taken around today's date, in an earlier year? Returns how many years ago.
  function yearsAgo(taken, now) {
    if (!taken) return 0;
    var d = new Date(taken), years = now.getFullYear() - d.getFullYear();
    for (var y = years; y >= years - 1 && y > 0; y--) if (Math.abs(new Date(now.getFullYear() - y, now.getMonth(), now.getDate(), 12) - d) < 3.5 * 24 * HOUR) return y;
    return 0;
  }
  // Shuffled, with this week in other years coming round about every fifth picture.
  // Never the same photo again until every other one has had its turn. What has not been shown comes first, shuffled,
  // with one from this week in another year every eighth; then what has, the longest ago first. seen: ids, oldest first.
  function photoId(p) { return p.id || p.url.slice(-12); }
  function albumOrder(photos, now, random, seen) {
    var last = {}, rest, old, then, out = [];
    (seen || []).forEach(function (id, n) { last[id] = n + 1; });
    rest = photos.filter(function (p) { return !last[photoId(p)]; });
    old = photos.filter(function (p) { return last[photoId(p)]; }).sort(function (a, b) { return last[photoId(a)] - last[photoId(b)]; });
    for (var i = rest.length - 1; i > 0; i--) { var j = Math.floor(random() * (i + 1)), t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
    then = rest.filter(function (p) { return yearsAgo(p.taken, now); });
    rest.filter(function (p) { return !yearsAgo(p.taken, now); }).forEach(function (p, n) { if (n % 7 === 0 && then.length) out.push(then.shift()); out.push(p); });
    return out.concat(then, old);
  }
  // A birthday is everyone's: it does not say whose calendar it came from, and
  // the same one on two calendars shows once.
  function shareBirthdays(events) {
    var seen = {};
    return events.map(function (e) { return e.allDay && /birthday|\bb-?day\b/i.test(e.title) ? Object.assign({}, e, { who: 'birthday' }) : e; }).filter(function (e) {
      if (e.who !== 'birthday') return true;
      var k = e.start + e.title.toLowerCase().replace(/happy|birthday|\bb-?day\b|['\u2019]s\b|[^a-z0-9]/g, '');
      return seen[k] ? false : seen[k] = true;
    });
  }
  // Days worth counting down to: birthdays and holidays on the calendar.
  function countdowns(events, now, days) {
    var from = addDays(now, 0), seen = {};
    return events.filter(function (e) { return e.allDay && /birthday|anniversary|christmas|thanksgiving|easter|halloween|new year|mother.s day|father.s day|vacation|trip/i.test(e.title); })
      .map(function (e) { return { event: e, title: e.title, days: Math.round((addDays(when(e.start), 0) - from) / (24 * HOUR)) }; })
      .filter(function (c) { var k = c.title.toLowerCase(); if (c.days < 0 || c.days > days || seen[k]) return false; return seen[k] = true; })
      .sort(function (a, b) { return a.days - b.days; });
  }
  // "Simmer 25 to 30 minutes" -> 30. The longer time, so nothing is called done early.
  function stepMinutes(step) {
    var m = /(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*(hours?|hrs?|minutes?|mins?)\b/i.exec(step); if (!m) return 0;
    return +(m[2] || m[1]) * (/^h/i.test(m[3]) ? 60 : 1);
  }

  return { shareBirthdays: shareBirthdays, yearsAgo: yearsAgo, albumOrder: albumOrder, photoId: photoId, countdowns: countdowns, stepMinutes: stepMinutes, DAYS: DAYS, MONTHS: MONTHS, dayKey: dayKey, addDays: addDays, when: when, clock: clock, clockAp: clockAp, dayPhrase: dayPhrase,
    monthDay: monthDay, allDayWords: allDayWords, onDay: onDay, eventsOn: eventsOn, isAhead: isAhead, nextEvent: nextEvent, until: until, reminders: reminders, homeMode: homeMode,
    following: following, label: label, inWindow: inWindow, look: look, routineNow: routineNow, two: two };
})();
if (typeof module !== 'undefined') module.exports = Wall;
