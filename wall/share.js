// Print and Send, at the top of every page that has something worth taking along (David, 2026-12-30:
// print "from a lot of the screens", and "send this to another greg ... so its there when i get there").
// Sentinel's halves are surface/wall_paper.py and surface/wall_send.py.
(function () {
  var W = window.WALL, ic = W.ic, esc = W.esc, X = W.X, WHO = W.WHO, ROOM = window.ROOM, ME = ROOM || 'kitchen';
  var printing = false;

  // ── What each page is on paper ────────────────────────────
  // {title, note, parts: [{head, style: check|number|plain, columns, from, rows}]} or {title, month}.
  function split(lines, head, more) {
    var parts = [], now = null, n = 1;
    lines.forEach(function (t) {
      if (/:$/.test(t) && t.length < 60) { now = Object.assign({ head: t.slice(0, -1), rows: [], from: n }, more); parts.push(now); return; }
      if (!now) { now = Object.assign({ head: head, rows: [], from: n }, more); parts.push(now); }
      now.rows.push(t); n++;
    });
    return parts;
  }
  function recipe(d) {
    var short = d.ingredients.every(function (t) { return t.length < 90; });
    return { title: d.name, note: [d.cook_time, d.notes].filter(Boolean).join('. ').replace(/\.\. /g, '. '), parts: split(d.ingredients, 'Ingredients', { style: 'check', columns: short ? 2 : 1 }).concat(split(d.steps, 'Steps', { style: 'number' })) };
  }
  function happens(e) { return [e.allDay ? 'All day' : Wall.clockAp(Wall.when(e.start)), e.title + (e.location ? ', ' + e.location : '') + (e.who === 'family' ? '' : ' (' + WHO[e.who] + ')')]; }
  function dateOf(d) { return Wall.DAYS[d.getDay()] + ', ' + Wall.monthDay(d); }
  function dinner(now) { return W.lists().dinner.filter(function (x) { return Wall.dayKey(new Date(x.created_at)) === Wall.dayKey(now); }).pop(); }
  function week(now) {
    var parts = [];
    for (var i = 0; i < 7; i++) { var d = Wall.addDays(now, i), list = Wall.eventsOn(W.events(), d); parts.push({ head: dateOf(d), rows: list.length ? list.map(happens) : ['Nothing scheduled'] }); }
    var notes = (W.home().notes || []).map(function (n) { return n.text; });
    return { title: 'The week of ' + Wall.monthDay(now), parts: parts.concat(notes.length ? [{ head: 'Notes', rows: notes }] : []) };
  }
  function month(now) {
    var first = new Date(now.getFullYear(), now.getMonth(), 1, 12), d = Wall.addDays(first, -first.getDay()), last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), weeks = [];
    for (var w = 0; w < Math.ceil((first.getDay() + last) / 7); w++) {
      var row = [];
      for (var i = 0; i < 7; i++, d = Wall.addDays(d, 1)) row.push({ day: d.getDate(), out: d.getMonth() !== now.getMonth(), rows: Wall.eventsOn(W.events(), d).map(function (e) { return (e.allDay ? '' : Wall.clockAp(Wall.when(e.start)) + ' ') + e.title; }) });
      weeks.push(row);
    }
    return { title: Wall.monthDay(first).split(' ')[0] + ' ' + now.getFullYear(), month: weeks };
  }
  function oneDay(now) {
    var n = W.dayShown(now), d = Wall.addDays(now, n), s = W.skyLine(n), list = Wall.eventsOn(W.events(), d), food = n ? null : dinner(now), notes = (W.home().notes || []).map(function (x) { return x.text; });
    return { title: dateOf(d), note: s ? s.w.word.charAt(0).toUpperCase() + s.w.word.slice(1) + '. High of ' + s.w.hi + '°, low of ' + s.w.lo + '°.' : '',
      parts: [{ head: 'The day', rows: list.length ? list.map(happens) : ['Nothing scheduled'] }].concat(food ? [{ head: 'Dinner', rows: [food.text] }] : [], notes.length ? [{ head: 'Notes', rows: notes }] : []) };
  }
  function jobs() { return W.lists().house.filter(function (i) { return !i.checked; }).map(function (i) { return i.text; }); }
  function kids() {
    var kid = W.kid(), names = { morning: 'Morning', after_school: 'After school', bedtime: 'Bedtime' };
    return { title: 'Dwight\'s list', parts: Object.keys(names).map(function (t) { return { head: names[t], style: 'check', rows: kid.routines.filter(function (r) { return r.routine_type === t; }).map(function (r) { return r.title; }) }; })
      .concat([{ head: 'Extra jobs', style: 'check', rows: kid.extras.map(function (j) { return j.title + (j.points ? ', ' + j.points + (j.points === 1 ? ' point' : ' points') : ''); }) }]) };
  }

  // print: the sheet, or 'pick' when a page holds several. keep: what another screen needs to open the same thing.
  // Shopping prints from its own button, a sheet per store.
  var PAGE = {
    dish: { print: function () { return recipe(W.dish()); }, name: function () { return W.dish().name; }, keep: function () { return { dish: W.dish() }; }, open: function (s) { W.dish(s.dish); } },
    cookbook: { name: function () { return 'The cookbook'; }, keep: function () { return { find: W.finding() }; }, open: function (s) { W.openRecipe({ find: s.find }); } },
    shopping: { name: function () { return 'The ' + (W.store() === 'Any Store' ? 'shopping' : W.store()) + ' list'; }, keep: function () { return { store: W.store() }; }, open: function (s) { W.store(s.store); W.go('shopping'); } },
    household: { print: 'pick', name: function () { return 'Household'; } },
    day: { print: oneDay, name: function (now) { return dateOf(Wall.addDays(now, W.dayShown(now))); }, keep: function (now) { return { day: W.dayShown(now) }; }, open: function (s) { X.day(s.day); W.go('day'); } },
    plan: { print: function (now) { return W.month() ? month(now) : week(now); }, name: function () { return W.month() ? 'The month' : 'The week'; }, keep: function () { return { month: W.month() }; }, open: function (s) { W.go('plan'); W.month(!!s.month); } },
    kids: { print: kids, name: function () { return 'Kids'; } },
    hub: { name: function () { return 'House'; } }, map: { name: function () { return 'House'; } },
    entertainment: { name: function () { return 'Watch'; } }
  };
  W.HOME.tools = function (view) {
    var p = PAGE[view]; if (!p) return '';
    return (p.print ? '<button class="pill" data-x="print">' + ic('printer') + (printing ? 'Printing' : 'Print') + '</button>' : '') + '<button class="pill" data-x="sendto">' + ic('send') + 'Send</button>';
  };

  // ── Paper ─────────────────────────────────────────────────
  // What went wrong stays up until it is read; a toast is gone in six seconds.
  function tell(head, text) { W.sheet(function () { return W.sheetHead(head) + '<p style="font-size:32px;line-height:1.35;display:flex;gap:18px">' + ic('alert', 44, 'flex:none;color:var(--dadtx)') + '<span>' + esc(text) + '</span></p>'; }); }
  function paper(sheet) {
    if (printing) return; printing = true; W.draw();
    W.act('paper', { sheet: sheet }, 60000).then(function (r) { printing = false; W.draw(); if (r.trouble) tell('Printer', r.trouble); else W.toast(sheet.title + ' is printing'); }, function (e) { printing = false; W.draw(); tell('That did not print', W.why(e, 'The wall cannot reach its computer. Try again in a minute.')); });
  }
  X.print = function () { var p = PAGE[W.view()].print; if (p === 'pick') return W.sheet(pick); paper(p(W.T())); };
  function pick() {
    var n = jobs().length, rows = W.stores().map(function (s, i) { return [s.left, 'printstore:' + s.at, s.name === 'Any Store' ? 'basket' : 'shop', s.name === 'Any Store' ? 'Shopping, any store' : s.name]; }).concat([[n, 'printjobs', 'house', 'Around the house']]).filter(function (r) { return r[0]; });
    return W.sheetHead('Print which one?') + (rows.map(function (r) { return '<button class="panel" data-x="' + r[1] + '" style="width:100%;display:flex;align-items:center;gap:20px;margin-bottom:12px;padding:18px 26px">' + ic(r[2], 38, 'color:var(--gregtx)') + '<span style="font-size:28px;font-weight:600">' + esc(r[3]) + '</span><span class="side" style="margin-left:auto;font-size:24px">' + r[0] + (r[0] === 1 ? ' thing' : ' things') + '</span></button>'; }).join('') || '<div class="empty">Every list is empty.</div>');
  }
  X.printstore = function (i) { W.closeSheet(); X.store(i); X.shopprint(); };
  X.printjobs = function () { W.closeSheet(); paper({ title: 'Around the house', parts: [{ style: 'check', rows: jobs() }] }); };

  // ── To another screen ─────────────────────────────────────
  function place(id) { return id === 'kitchen' ? 'Kitchen' : WHO[id === 'dads_room' ? 'dad' : 'david'] + '\'s room'; }
  X.sendto = function () {
    W.sheet(function () {
      return W.sheetHead('Send this to') + '<div style="display:flex;gap:16px">' + ['kitchen', 'dads_room', 'davids_room'].filter(function (p) { return p !== ME; }).map(function (p) { return '<button class="card" data-x="send:' + p + '" style="flex:1;height:180px;font-size:30px;font-weight:600">' + ic(p === 'kitchen' ? 'pot' : 'bed', 60, 'color:var(--gregtx)') + esc(place(p)) + '</button>'; }).join('') + '</div><p style="margin-top:20px;font-size:24px;color:var(--tx2)">It opens there by itself and stays up for you.</p>';
    });
  };
  X.send = function (to) {
    var view = W.view(), p = PAGE[view], now = W.T(), name = p.name(now), where = to === 'kitchen' ? 'the kitchen' : place(to); W.closeSheet();
    W.act('send', { to: to, from: ME, view: view, name: name, state: p.keep ? p.keep(now) : {} }).then(function (r) {
      if (r.there) W.toast(name + ' is on its way to ' + where); else tell('Sent', 'The screen in ' + where + ' is off right now. This opens when it comes back on, within three hours.');
    }, function (e) { tell('That did not send', W.why(e, 'The wall cannot reach its computer. Try again in a minute.')); });
  };

  // This screen's own mail. Somebody reading here is not interrupted: they are told, and it opens once they are done.
  var since = 0, opened = 0, mail = null, told = 0;
  function open() {
    var m = mail; if (!m || !PAGE[m.view]) { mail = null; return; }
    mail = null; opened = m.id; W.closeSheet(); if (window.gregDisplay) window.gregDisplay.close();
    if (PAGE[m.view].open) PAGE[m.view].open(m.state); else W.go(m.view);
    W.stay(120); W.toast(m.from ? 'From ' + (m.from === 'kitchen' ? 'the kitchen' : place(m.from)) : m.name);
  }
  function arrived() {
    if (!mail) return;
    if (!W.busy()) return open();
    if (told !== mail.id) { told = mail.id; W.toast((mail.from ? place(mail.from) : 'Another screen') + ' sent ' + mail.name, open, 'Open'); }
  }
  function ears() {
    W.ask('sent?me=' + ME + '&since=' + since + '&opened=' + opened, 40000).then(function (m) { if (m.id) { since = m.id; mail = m; arrived(); } ears(); }, function () { setTimeout(ears, 15000); });
  }
  if (!window.__still) { ears(); setInterval(arrived, 5000); }
  W.shareTest = { sheet: function (v) { return PAGE[v].print(W.T()); }, arrive: function (m) { mail = m; arrived(); } };
})();
