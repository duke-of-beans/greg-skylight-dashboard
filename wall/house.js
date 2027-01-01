// The house: what it is like inside, every TV, and leaving or coming back. The same on every wall.
// The everyday things sit where people look for them (Home, Watch); the House page has all of it.
// Structure from GTIA: Gregore-private docs/ux-graph/wall_house_gtia.py.
(function () {
  var W = window.WALL, ic = W.ic, esc = W.esc, X = W.X, DO = W.DO, PAGES = W.PAGES, WHO = W.WHO, ROOM = window.ROOM;
  var LOW = 64, HIGH = 80, house = ghost(W.load('house', null)), at = 0, asked = false, pick = 'here', want = null, sending = null, held = {};

  // ── What the house says ───────────────────────────────────
  function fresh() { return Date.now() - at < 180000; }
  // The rooms are always there to see. When the house does not answer, its TVs and thermostat say so.
  function ghost(h) {
    var tvs = h && h.tvs && h.tvs.length ? h.tvs : ['dads_room', 'living_room', 'davids_room'].map(function (a) { return { id: 'none.' + a, area: a, name: a, can: [], apps: [] }; });
    return { tvs: tvs.map(function (t) { return Object.assign({}, t, { state: 'away', app: null }); }), climate: null, away: !!(h && h.away) };
  }
  function take(h) {
    // Just after a tap the TV has not caught up; keep showing what was asked for until it has.
    h.tvs.forEach(function (t) { var k = held[t.id]; if (k && Date.now() < k.until) { t.state = k.state; if (k.app !== undefined) t.app = k.app; } });
    house = h; at = Date.now(); asked = true; W.save('house', h); W.draw(); W.redrawSheet();
  }
  function fetchHouse() { return W.ask('devices', 20000).then(take, function () { asked = true; if (!fresh()) house = ghost(house); W.draw(); }); }
  function tv(id) { return house && house.tvs.filter(function (t) { return t.id === id; })[0]; }
  function on(t) { return t.state === 'playing' || t.state === 'paused' || t.state === 'on'; }
  function can(t, a) { return t.can.indexOf(a) > -1 && t.state !== 'away'; }
  function place(t) { return { living_room: 'Living room', davids_room: WHO.david + "'s room", dads_room: WHO.dad + "'s room" }[t.area] || t.name; }
  function doing(t) { return t.state === 'off' ? 'Off' : t.state === 'away' ? (asked ? 'Off or unplugged' : 'Checking') : (t.app || 'On') + { playing: ', playing', paused: ', paused', on: '' }[t.state]; }
  function screen(t, size) {
    var lit = on(t), mark = t.state === 'playing' ? '<path d="m10 9 4.500 2.500L10 14Z"/>' : t.state === 'paused' ? '<path d="M10 9v5M14 9v5"/>' : '';
    return '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" style="width:' + size + 'px;height:' + size + 'px;color:' + (lit ? '#14181D' : 'var(--tx3)') + '"><rect x="3" y="5" width="18" height="13" rx="2"' + (lit ? ' style="fill:#FFD95A"' : '') + '/>' + mark + '<path d="M8 21h8"' + (lit ? ' style="stroke:var(--tx)"' : '') + '/></svg>';
  }

  // ── Asking for a change ───────────────────────────────────
  function device(id, action, params, shown) {
    var t = tv(id);
    if (t && shown) { held[id] = { until: Date.now() + 7000, state: shown.state, app: shown.app }; t.state = shown.state; if (shown.app !== undefined) t.app = shown.app; W.draw(); }
    return W.act('device', { id: id, action: action, params: params || {} }, 20000).then(function () { setTimeout(fetchHouse, 7500); }, function (e) { delete held[id]; fetchHouse(); W.toast(W.why(e)); throw e; });
  }
  function quiet() {}
  X.tv = function (a) {
    var p = a.split('|'), t = tv(p[0]), act = p[1]; if (!t) return;
    var shown = { power_off: { state: 'off', app: null }, power_on: { state: 'on', app: null }, play: { state: 'playing' }, pause: { state: 'paused' } }[act];
    device(t.id, act, null, shown).catch(quiet);
  };
  X.put = function (a) {
    var p = a.split('|'), t = tv(p[0]), app = t && t.apps[+p[1]]; if (!app) return;
    W.toast('Opening ' + app.name + ' on ' + (t.area === 'living_room' ? 'the living room TV' : place(t).replace("'s room", "'s TV")));
    device(t.id, 'launch_app', app.params, { state: 'on', app: app.name }).catch(quiet);
  };
  X.where = function (id) { pick = id; W.draw(); };
  // Leaving, back, or every TV off: Greg does it (Gregore-private cortex/src/house-away.ts), the same as when he is told.
  X.whole = function (what) {
    W.toast({ leave: 'Turning things off', back: 'Welcome back', tvs_off: 'Turning the TVs off' }[what]);
    if (what !== 'back') (house ? house.tvs : []).forEach(function (t) { if (on(t) && can(t, 'power_off')) { held[t.id] = { until: Date.now() + 12000, state: 'off', app: null }; t.state = 'off'; t.app = null; } });
    if (house && what !== 'tvs_off') house.away = what === 'leave';
    W.draw();
    W.act('whole_house', { what: what }, 45000).then(function (r) { if (r.left.length) held = {}; setTimeout(fetchHouse, 3000); W.toast(r.say); }, function (e) { held = {}; fetchHouse(); W.toast(W.why(e)); });
  };

  // ── The temperature ───────────────────────────────────────
  // Taps add up on the screen and are sent once, a moment after the last one.
  function target() { return want !== null ? want : house && house.climate ? house.climate.target : null; }
  X.heat = function (v) {
    var c = house && house.climate; if (!c) return;
    if (c.target === null) { // holding a range: move the whole range
      device('climate.house', +v > 0 ? 'warmer' : 'cooler', { degrees: 1 }).then(function () { return setTimeout(fetchHouse, 1500); }).catch(quiet); return;
    }
    want = Math.min(HIGH, Math.max(LOW, /^[+-]/.test(v) ? target() + +v : +v));
    W.redrawSheet(); W.draw(); clearTimeout(sending);
    sending = setTimeout(function () {
      var n = want; if (n === c.target) { want = null; return; }
      device('climate.house', 'set', { degrees: n }).then(function () { if (house.climate) house.climate.target = n; }, quiet).then(function () { if (want === n) want = null; W.redrawSheet(); W.draw(); });
    }, 1100);
  };
  function verb(c) { return c.mode === 'cool' ? 'Cool to' : c.mode === 'heat_cool' ? 'Kept between' : 'Heat to'; }
  function setTo(c) { return c.mode === 'off' ? 'Off' : c.target === null ? c.low + ' and ' + c.high : target() + '°'; }
  var FLAKE = '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2"/>';
  function cold(size) { return '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" style="width:' + size + 'px;height:' + size + 'px">' + FLAKE + '</svg>'; }
  function step(v, big) {
    var warm = v > 0, end = target() !== null && (warm ? target() >= HIGH : target() <= LOW);
    return '<button class="hstep ' + (warm ? 'warm' : 'cool') + (big ? ' big' : '') + '" data-x="heat:' + (warm ? '+1' : '-1') + '"' + (end ? ' disabled' : '') + '>' + (warm ? ic('sun', big ? 84 : 44) : cold(big ? 84 : 44)) + (warm ? 'Warmer' : 'Cooler') + '</button>';
  }
  DO.heat = function () {
    fetchHouse();
    W.sheet(function () {
      var c = fresh() && house.climate;
      if (!c) return W.sheetHead('Temperature') + '<div class="empty" style="font-size:30px">The thermostat is not answering. The one in the hall still works.</div>';
      var title = c.inside === null ? 'Temperature' : 'It is ' + Math.round(c.inside) + '° inside';
      if (c.mode === 'off') return W.sheetHead(title) + '<p style="font-size:30px">The thermostat is off. Turn it on at the thermostat in the hall.</p>';
      return W.sheetHead(title) + '<div style="display:flex;gap:22px;height:262px">' + step(-1, true)
        + '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center"><div style="font-size:28px;color:var(--tx2)">' + verb(c) + '</div><div style="font-size:' + (c.target === null ? 62 : 168) + 'px;font-weight:600;line-height:1.05;letter-spacing:-.045em">' + setTo(c) + '</div></div>' + step(1, true) + '</div>'
        + (c.target === null ? '' : '<div style="display:flex;gap:14px;margin-top:22px">' + [['Sleep', 68], ['Usual', 72], ['Cozy', 75]].map(function (p) { return '<button class="pill' + (target() === p[1] ? ' go' : '') + '" style="flex:1" data-x="heat:' + p[1] + '">' + p[0] + ', ' + p[1] + '°</button>'; }).join('') + '</div>')
        + '<div style="display:flex;align-items:center;gap:20px;margin-top:20px;font-size:21px;color:var(--tx2)"><span>Each tap is one degree. Greg keeps the house between ' + LOW + '° and ' + HIGH + '°.</span><button class="soft" data-do="wholehouse" style="margin-left:auto">' + ic('house', 24) + 'Whole house</button></div>';
    });
  };
  DO.wholehouse = function () { W.closeSheet(); W.go('hub'); };

  // ── A TV's buttons ────────────────────────────────────────
  var SPK = '<path d="M3 10v4h4l5 4V6L7 10Z"/>', DRAW = {
    down: SPK + '<path d="M16 12h5"/>', up: SPK + '<path d="M16 12h5M18.500 9.500v5"/>', mute: SPK + '<path d="m16 10 5 4M21 10l-5 4"/>', pause: '<path d="M9 6v12M15 6v12"/>', play: '<path d="m8 5 11 7-11 7Z"/>', power: '<path d="M12 3v9M7 6.500a7 7 0 1 0 10 0"/>', arrows: '<path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'
  };
  function draw(n, size, style) { return '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" style="width:' + size + 'px;height:' + size + 'px;' + (style || '') + '">' + DRAW[n] + '</svg>'; }
  function round(t, act, art, label, style) { return can(t, act) ? '<button class="round" style="width:72px;height:72px;flex:none" data-x="tv:' + t.id + '|' + act + '" aria-label="' + label + ', ' + esc(place(t)) + '">' + draw(art, 34, style) + '</button>' : ''; }
  function key(t, act, art, label, cls, size) { return can(t, act) ? '<button class="card' + (cls || '') + '" data-x="tv:' + t.id + '|' + act + '" style="border-width:1px;font-size:24px;font-weight:600;' + (size ? '' : 'flex-direction:row') + '">' + draw(art, size || 34, art === 'power' ? 'color:var(--off)' : '') + label + '</button>' : '<span></span>'; }
  function run(t) { return t.state === 'playing' ? ['pause', 'pause', 'Pause'] : ['play', 'play', 'Play']; }

  // ── The House page: everything in one place ───────────────
  W.TITLES.hub = 'House';
  W.OPEN.hub = fetchHouse;
  function big(what, art, name, line, style) { return '<button class="gn" data-x="whole:' + what + '" style="' + style + '">' + art + '<b>' + name + '</b><span>' + line + '</span></button>'; }
  function leaving(style) { return house.away ? big('back', ic('house', 40), 'We’re back', 'Put the temperature back', style) : big('leave', '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" style="width:40px;height:40px"><path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/></svg>', 'We’re leaving', 'TVs off, save on heating', style); }
  function row(t) {
    var r = run(t), lit = on(t);
    return '<div class="tvrow' + (lit ? ' lit' : '') + '">' + screen(t, 58) + '<div style="flex:1;min-width:0"><h2 class="clip">' + esc(place(t)) + '</h2><div class="clip" style="font-size:22px;color:var(--tx2)">' + esc(doing(t)) + '</div></div>'
      + (lit ? round(t, 'volume_down', 'down', 'Quieter') + round(t, 'volume_up', 'up', 'Louder') + round(t, r[0], r[1], r[2]) + round(t, 'power_off', 'power', 'Turn off', 'color:var(--off)') : can(t, 'power_on') ? '<button class="pill" data-x="tv:' + t.id + '|power_on">Turn on</button>' : '') + '</div>';
  }
  PAGES.hub = function () {
    var c = house.climate;
    return '<div style="position:absolute;left:44px;right:44px;top:108px;bottom:24px;display:flex;gap:26px"><section class="inside">'
      + (c ? '<div><h2>Inside</h2><div style="font-size:136px;font-weight:600;line-height:1.05;letter-spacing:-.05em">' + (c.inside === null ? '' : Math.round(c.inside) + '°') + '</div><div style="font-size:26px">' + (c.mode === 'off' ? 'The thermostat is off' : verb(c) + ' ' + setTo(c)) + '</div></div>' + (c.mode === 'off' ? '' : '<div>' + step(1) + step(-1) + '</div>') : '<h2>Inside</h2><div>The thermostat is not answering.</div>')
      + '</section><section style="flex:1;min-width:0;display:flex;flex-direction:column;gap:14px">' + house.tvs.map(row).join('') + leaving('height:88px') + '</section></div>';
  };

  // ── The map: the same house, by room ─────────────────────
  // From David's floor plan (2026-12-27), squared off as he asked. Numbers are his drawing's: 851 wide, 588 deep.
  // Rooms with something to control are buttons; the rest are there so people can find their way.
  W.TITLES.map = 'House';
  W.OPEN.map = fetchHouse;
  var chosen = ROOM || 'living_room';
  var TVAT = { dads_room: [122, 214], davids_room: [212, 357], living_room: [806, 46] };
  X.room = function (id) { chosen = id; W.draw(); };
  function pc(x, y, w, h) { return 'left:' + (x / 8.51).toFixed(2) + '%;top:' + (y / 5.88).toFixed(2) + '%;' + (w ? 'width:' + (w / 8.51).toFixed(2) + '%;height:' + (h / 5.88).toFixed(2) + '%;' : ''); }
  function tvIn(area) { return house.tvs.filter(function (t) { return t.area === area; })[0]; }
  function room(id, name, x, y, w, h, inner, cls) {
    return '<button class="rm' + (cls || '') + (chosen === id ? ' on' : '') + '" data-x="room:' + id + '" aria-pressed="' + (chosen === id) + '" style="' + pc(x, y, w, h) + '"><b>' + esc(name) + '</b>' + inner + '</button>';
  }
  function tvRoom(id, name, x, y, w, h, here) {
    var t = tvIn(id);
    return room(id, name, x, y, w, h, (t ? '<span>' + esc(doing(t)) + '</span>' : '') + (here ? '<span class="here' + (id === 'dads_room' ? '' : ' low') + '">' + ic('house', 26) + 'You are here</span>' : ''), (t && on(t) ? ' lit' : '') + (id === 'living_room' ? ' porch' : ''))
      + (t ? '<i class="at" style="' + pc(TVAT[id][0], TVAT[id][1]) + '">' + screen(t, 58) + '</i>' : '');
  }
  function plain(name, x, y, w, h, extra) { return '<div class="rm quiet" style="' + pc(x, y, w, h) + '"><b>' + name + '</b>' + (extra || '') + '</div>'; }
  function door(x, y, w) { return '<i class="door ' + (w ? 'flat' : 'tall') + '" style="' + pc(x, y) + (w ? 'width:' + (w / 8.51).toFixed(2) + '%' : 'height:7.8%') + '"></i>'; }
  function side() {
    var c = house.climate, t = tvIn(chosen);
    if (chosen === 'hall') return '<h2>Temperature</h2>' + (!c ? '<div class="grow">The thermostat is not answering.</div>' : c.mode === 'off' ? '<div class="grow">The thermostat is off. Turn it on at the thermostat.</div>' : '<div class="grow"><div style="font-size:' + (c.target === null ? 44 : 112) + 'px;font-weight:600;line-height:1.05;letter-spacing:-.045em">' + setTo(c) + '</div><div style="font-size:24px;color:var(--tx2)">' + { heat: 'Set to heat', cool: 'Set to cool', heat_cool: 'Heat and cooling' }[c.mode] + (c.inside === null ? '' : '. It is ' + Math.round(c.inside) + '° now') + '</div></div><div class="inside" style="width:auto;padding:14px;background:var(--dadbg)">' + step(1) + step(-1) + '</div>');
    if (!t) return '';
    var r = run(t), more = can(t, 'launch_app') && t.apps.length ? '<button class="card" data-x="puton:' + t.id + '">' + ic('tv', 34) + 'Put something on</button>' : '';
    return '<h2 class="clip">' + esc(t.area === 'living_room' ? 'Living room TV' : place(t).replace("'s room", "'s TV")) + '</h2>'
      + (t.state === 'away' ? '<div class="grow">' + (fresh() ? 'It is not answering. It may be unplugged.' : asked ? 'Greg cannot reach the TVs or the thermostat right now. They will come back by themselves.' : 'Checking.') + '</div>'
        : !on(t) && can(t, 'power_on') ? '<button class="card go big" data-x="tv:' + t.id + '|power_on">' + draw('power', 48) + 'Turn on</button>' + more + '<div class="grow"></div>'
        : key(t, r[0], r[1], r[2], ' go big') + '<div class="two">' + key(t, 'volume_down', 'down', 'Quieter') + key(t, 'volume_up', 'up', 'Louder') + '</div>' + more + (can(t, 'power_off') ? key(t, 'power_off', 'power', 'Turn off') : '<div class="grow" style="font-size:21px;color:var(--tx2)">To turn it off from here, this TV has to be paired with Greg once.</div>'));
  }
  X.puton = function (id) { pick = id; W.go('entertainment'); };
  PAGES.map = function () {
    var c = house.climate, floor = Math.round(c && c.inside !== null ? c.inside : 0);
    return '<div class="mapwrap"><div class="map">'
      + room('hall', 'Hall', 243, 249, 344, 339, floor ? '<em>' + floor + '°</em>' : '', ' hall')
      + tvRoom('dads_room', WHO.dad + "'s room", 0, 0, 383, 249, ROOM === 'dads_room') + tvRoom('living_room', 'Living room', 383, 0, 468, 249) + tvRoom('davids_room', WHO.david + "'s room", 0, 249, 243, 339, ROOM === 'davids_room')
      + plain('Bathroom', 243, 473, 212, 115) + plain('Laundry', 339, 331, 116, 142) + plain('Kitchen', 554, 358, 297, 230)
      // The wall hangs on the dining room side of the kitchen wall (David, 2026-12-31). Its id everywhere else is still 'kitchen'.
      + plain('Dining room', 587, 249, 264, 109, '<span class="here">' + (ROOM ? ic('tv', 26) + 'Wall screen' : ic('house', 26) + 'You are here') + '</span>')
      + door(407, 0, 71) + door(260, 249, 91) + door(243, 274) + door(271, 473, 44) + door(339, 397) + door(455, 407) + door(480, 588, 63)
      + '<span class="dn" style="' + pc(407, 12) + '">Porch</span><span class="dn" style="' + pc(459, 550) + '">Front door</span>'
      + '</div><section class="mapside">' + side() + leaving('height:104px;flex-wrap:wrap;align-content:center;padding:0 10px') + '</section></div>';
  };

  // ── Watch: which screen, then what ────────────────────────
  W.TITLES.entertainment = 'Watch';
  W.OPEN.entertainment = fetchHouse;
  var here = PAGES.entertainment;
  function tile(id, art, name, line, lit) { return '<button class="where' + (lit ? ' lit' : '') + (pick === id ? ' on' : '') + '" data-x="where:' + id + '" aria-pressed="' + (pick === id) + '">' + art + '<span class="clip"><b>' + esc(name) + '</b><br>' + esc(line) + '</span></button>'; }
  function remote(t) {
    var r = run(t), live = on(t), name = t.area === 'living_room' ? 'Living room TV' : place(t).replace("'s room", "'s TV"), whole = can(t, 'launch_app') && t.apps.length > 0;
    return '<section style="position:absolute;left:44px;top:254px;width:' + (whole ? 540 : 720) + 'px"><h2 class="clip">' + esc(name) + '</h2>'
      + (t.state === 'away' ? '<div class="empty" style="font-size:28px">It is off or unplugged. Turn it on with its own remote.</div>'
        : !live && can(t, 'power_on') ? '<button class="card go" data-x="tv:' + t.id + '|power_on" style="width:100%;height:150px;margin-top:12px;flex-direction:row;font-size:32px;gap:20px">' + draw('power', 52) + 'Turn on</button>'
        : '<div class="keys">' + key(t, 'volume_down', 'down', 'Quieter', '', 50) + key(t, r[0], r[1], r[2], ' go', 60) + key(t, 'volume_up', 'up', 'Louder', '', 50) + key(t, 'volume_mute', 'mute', 'Mute') + (can(t, 'navigate') ? '<button class="card" data-do="arrows:' + t.id + '" style="border-width:1px;font-size:24px;font-weight:600;flex-direction:row">' + draw('arrows', 34) + 'Arrows</button>' : '<span></span>') + key(t, 'power_off', 'power', 'Turn off') + '</div>')
      + (whole || t.state === 'away' || can(t, 'power_off') ? '' : '<p style="font-size:22px;color:var(--tx2);margin-top:18px">To open apps here and turn it off, this TV has to be paired with Greg once.</p>') + '</section>'
      + (whole ? '<section style="position:absolute;left:616px;right:44px;top:254px"><h2>Put something on</h2><div class="apps">' + t.apps.slice(0, t.id === 'roku.living_room' ? 8 : 9).map(function (a, i) { return '<button class="card" data-x="put:' + t.id + '|' + i + '">' + esc(a.name) + '</button>'; }).join('') + (t.id === 'roku.living_room' ? '<button class="card" data-do="shows" style="background:var(--kidsbg);flex-direction:row">' + ic('star', 30) + 'For kids</button>' : '') + '</div></section>' : '');
  }
  PAGES.entertainment = function (now) {
    var tvs = fresh() ? house.tvs : [], t = tvs.filter(function (x) { return x.id === pick; })[0]; if (!t) pick = 'here';
    // Dad's screen is a photo frame with no apps of its own: his TV is what he puts things on.
    if (ROOM === 'dads_room' && !t && tvs.length) { t = tvs.filter(function (x) { return x.area === ROOM; })[0] || tvs[0]; pick = t.id; }
    if (ROOM === 'dads_room' && !t) return '<div class="empty" style="position:absolute;left:44px;top:120px;font-size:28px">The TVs are not answering right now.</div>';
    return '<div class="wheres">' + (ROOM === 'dads_room' ? '' : tile('here', '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" style="width:42px;height:42px"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M11 17h2"/></svg>', 'This screen', ROOM ? WHO.david + "'s room" : 'Dining room')) + tvs.map(function (x) { return tile(x.id, screen(x, 46), place(x), doing(x), on(x)); }).join('') + '</div>' + (t ? remote(t) : here(now));
  };
  DO.arrows = function (id) {
    W.sheet(function () {
      var t = tv(id); if (!t) return '';
      var K = function (k, s) { return '<button data-x="tv:' + id + '|' + k + '" aria-label="' + k + '">' + s + '</button>'; }, up = function (deg) { return '<svg class="ic" viewBox="0 0 24 24" style="width:40px;height:40px;transform:rotate(' + deg + 'deg)"><path d="m6 14 6-6 6 6"/></svg>'; };
      return W.sheetHead('Arrows, ' + esc(place(t))) + '<div style="display:flex;justify-content:center;padding-bottom:8px"><div class="pad">' + K('back', 'Back') + K('up', up(0)) + K('home', 'Home') + K('left', up(270)) + K('ok', 'OK') + K('right', up(90)) + K('rewind', '&laquo;') + K('down', up(180)) + K('forward', '&raquo;') + '</div></div>';
    });
  };

  // ── On Home ───────────────────────────────────────────────
  W.HOME.inside = function () { var c = fresh() && house.climate; return c && c.inside !== null ? ic('house', 30, 'color:var(--dadtx)') + Math.round(c.inside) + '°<span style="font-size:22px;color:var(--tx2)">inside</span>' : ''; };
  // From eight in the evening, what is still on takes the place of the days ahead.
  W.HOME.low = function (now) {
    var h = now.getHours(), lit = fresh() ? house.tvs.filter(on) : []; if (!lit.length || (h >= 4 && h < 20)) return null;
    var small = lit.length > 2, stay = lit.some(function (t) { return !can(t, 'power_off'); });
    if (stay && lit.length === 1) return null;
    return '<div class="still">' + (lit.length === 1 ? '<h2>One TV is still on</h2>' : '') + lit.map(function (t) {
      return '<div class="srow">' + '<button data-go="hub">' + screen(t, small ? 34 : 44) + '<span class="clip"><b>' + esc(place(t)) + '</b>' + (small ? ' ' : '<br>') + '<span style="font-size:21px;color:var(--tx2)">' + esc(doing(t)) + '</span></span></button>' + (can(t, 'power_off') ? '<button class="pill" data-x="tv:' + t.id + '|power_off">Turn off</button>' : '') + '</div>';
    }).join('') + '</div>' + big('tvs_off', draw('power', 44), 'TVs off', stay ? 'All but the living room' : lit.length > 1 ? 'All of them' : 'Turn it off', 'width:260px;flex-direction:column');
  };

  if (window.__still) { window.wallTest.house = take; return; }
  fetchHouse(); setInterval(fetchHouse, 20000);
})();
