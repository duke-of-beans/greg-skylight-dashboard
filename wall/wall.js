var CFG = {
  CORTEX_URL: 'https://cortex-production-d0d7.up.railway.app',
  CORTEX_KEY: '',
  LAT: 34.27, LON: -118.78 // Simi Valley
};
var LOOKS = [['daylight', 'Daylight', '#F4F6F8', '#14181D', '#A9C4DE'], ['slate', 'Slate', '#14181D', '#E6EAF0', '#3F5878'], ['pine', 'Pine', '#131A17', '#E8EEE9', '#5F8F74'], ['charcoal', 'Charcoal', '#161616', '#EDEDED', '#5F656C'], ['walnut', 'Walnut', '#1E1A16', '#F0EBE4', '#A06B50']];
// Father and son are both named David, so the wall never says just "David".
var NAMES = { srjr: ['David Sr.', 'David Jr.'], initials: ['David S.', 'David E.'], dad: ['Dad', 'David E.'] };
var WHO = { dad: 'David Sr.', david: 'David Jr.', kids: 'Kids', family: 'Family', birthday: '' };

(function () {
  // ── Small helpers ─────────────────────────────────────────
  function $(id) { return document.getElementById(id); }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function put(el, html) { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem('wall.' + k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('wall.' + k, JSON.stringify(v)); } catch (e) {} }
  // ?room is a second screen in someone's bedroom: the same wall, but black at night, silent,
  // and it stays asleep when somebody talks to Greg in the kitchen.
  // ?room alone is David's; ?room=dads_room says whose. Everywhere else ROOM is false.
  var ROOM = window.ROOM = /[?&]room\b/.test(location.search) && (/[?&]room=(dads_room)\b/.exec(location.search) || [0, 'davids_room'])[1];
  function bridge(name) { return typeof Greg !== 'undefined' && Greg && typeof Greg[name] === 'function'; }
  function get(url, ms, opts) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms || 12000);
    return fetch(url, Object.assign({ signal: c.signal, cache: 'no-store' }, opts || {})).then(function (r) {
      return r.text().then(function (x) { var j = null; try { j = x ? JSON.parse(x) : null; } catch (e) {} if (!r.ok) throw new Error((j && j.error) || 'HTTP ' + r.status); return j; });
    }).then(function (v) { clearTimeout(t); return v; }, function (e) { clearTimeout(t); throw e; });
  }
  // The wall holds no keys. Everything private is asked of Sentinel, which answers
  // only this house's own screens (Gregore-private surface/wall_home.py, wall_house.py).
  function ask(path, ms, body) { return get(set.sentinel + '/v1/wall/' + path, ms || 15000, body ? { method: 'POST', body: JSON.stringify(body) } : null); }
  function act(op, body, ms) { return ask('do', ms, Object.assign({ op: op }, body || {})).then(function (r) { return r.made; }); }
  // Sentinel's own words are written for people; anything else becomes one plain line.
  function why(e, unheard) { return /fetch|abort|HTTP|network/i.test(e.message) ? unheard || 'That did not save. The wall cannot reach its computer.' : e.message; }
  var P = {
    cookie: '<circle cx="12" cy="12" r="8.500"/><path d="M9 9.500h.01M14.500 9h.01M10 14.500h.01M15 14h.01"/>', bowl: '<path d="M3 11h18a9 9 0 0 1-18 0ZM8 21h8M12 7c0-2 2-2 2-4"/>', drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z"/>', loaf: '<path d="M5 19V11a4 4 0 0 1 2-7h10a4 4 0 0 1 2 7v8ZM9 9v3M13 9v3"/>', jar: '<path d="M7 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM7 3h10v4H7ZM5 13h14"/>',
    house: '<path d="M4 11 12 4l8 7v9H4ZM10 20v-6h4v6"/>',
    send: '<path d="M4 12 20 4l-5 16-3.500-6.500ZM11.500 13.500 20 4"/>', shop: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6ZM10 20v-6h4v6"/>', printer: '<path d="M7 9V4h10v5M7 17H4v-8h16v8h-3M7 14h10v6H7Z"/>', camera: '<path d="M4 8h4l2-3h4l2 3h4v11H4Z"/><circle cx="12" cy="13" r="3.500"/>', alert: '<path d="M12 4 2.500 20h19ZM12 10v5M12 17.500v.1"/>',
    milk: '<path d="M8 3h8v4l2 4v10H6V11l2-4ZM8 7h8M6 14h12"/>', meat: '<path d="M14 4a6 6 0 0 1 4 10l-5 2-4 4a2 2 0 1 1-3-1 2 2 0 1 1-1-3l4-4 1-4a6 6 0 0 1 4-4Z"/>', egg: '<path d="M12 3c4 0 6.500 6 6.500 10.500a6.500 6.500 0 0 1-13 0C5.500 9 8 3 12 3Z"/>', snow: '<path d="M12 3v18M4 7.500l16 9M20 7.500l-16 9"/>',
    pill: '<path d="M9 4h6v4H9ZM7 8h10v12H7ZM10 14h4M12 12v4"/>', bed: '<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3H9v6"/><circle cx="6.500" cy="12" r="1.500"/>', cup: '<path d="M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4ZM16 10h2a2.500 2.500 0 0 1 0 5h-2M9 5V3M12 5V3"/>', roll: '<ellipse cx="12" cy="8" rx="7" ry="3.500"/><path d="M5 8v9c0 2 3 3.500 7 3.500s7-1.500 7-3.500V8"/>',
    cake: '<path d="M4 20v-7h16v7M3 20h18M4 16c2 1.500 3.500 1.500 5.300 0s3.500-1.500 5.400 0 3.300 1.500 5.300 0M8 13v-3M12 13v-3M16 13v-3M8 6.500v.5M12 6.500v.5M16 6.500v.5"/>',
    back: '<path d="m14 6-6 6 6 6"/>', basket: '<path d="M4 10h16l-1.600 9H5.600ZM8 10l3-6M16 10l-3-6"/>', star: '<path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8Z"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', tv: '<rect x="3" y="5" width="18" height="13" rx="2"/><path d="m10 9 4.500 2.500L10 14ZM8 21h8"/>', greg: '<path d="M4 5h16v11H10l-5 4v-4H4Z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>', check: '<path d="m5 12 5 5L20 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>', moon: '<path d="M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500Z"/>', cloud: '<path d="M7 19a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 11.500a3.800 3.800 0 0 1-.5 7.500Z"/>',
    rain: '<path d="M7 15a4.500 4.500 0 0 1-.5-9A6 6 0 0 1 18 7.500a3.800 3.800 0 0 1-.5 7.500M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>', fog: '<path d="M4 9h16M6 13h12M4 17h16"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>', frame: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.500" cy="10" r="1.600"/><path d="m5 17 5-4 3 2 3-4 3 4"/>', pot: '<path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3ZM3 10h18M9 6V4M15 6V4"/>', note: '<path d="M5 4h14v11l-5 5H5ZM14 20v-5h5"/>', pin: '<path d="M12 21s7-6.500 7-11.500A7 7 0 0 0 5 9.500C5 14.500 12 21 12 21Z"/><circle cx="12" cy="9.500" r="2.500"/>',
    wifi: '<path d="M3 9a13 13 0 0 1 18 0M6 12.500a9 9 0 0 1 12 0M9 16a4.500 4.500 0 0 1 6 0"/><circle cx="12" cy="19" r=".6"/>', reload: '<path d="M20 11a8 8 0 1 0-2.300 6M20 5v6h-6"/>', music: '<circle cx="7" cy="17" r="3"/><circle cx="17" cy="15" r="3"/><path d="M10 17V6l10-2v11"/>', pencil: '<path d="m4 20 1-4L16 5l3 3L8 19Z"/>', paw: '<circle cx="7" cy="10" r="1.800"/><circle cx="12" cy="7" r="1.800"/><circle cx="17" cy="10" r="1.800"/><path d="M12 12c-3 0-5 3-5 5s2 2.500 5 2.500 5-.5 5-2.500-2-5-5-5Z"/>', shapes: '<circle cx="8" cy="8" r="4"/><path d="M13 20h8l-4-8ZM4 15h6v6H4Z"/>',
    shirt: '<path d="m8 4-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0Z"/>', brush: '<path d="M4 20 15 9M14 5l5 5M16 3l5 5-3 3-5-5Z"/>', bowl: '<path d="M3 11h18a9 9 0 0 1-6 8.500H9A9 9 0 0 1 3 11ZM9 7V4M14 7V4"/>', bag: '<rect x="6" y="8" width="12" height="12" rx="3"/><path d="M9 8V6a3 3 0 0 1 6 0v2M9 14h6"/>', book: '<path d="M12 6c-2-2-5-2-8-1v13c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1ZM12 6v13"/>', apple: '<path d="M12 8c-3-2-7 0-7 4.500S9 21 12 20c3 1 7-3 7-7.500S15 6 12 8ZM12 8c0-2 1-4 3-5"/>'
  };
  function ic(n, size, style) { return '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" style="' + (size ? 'width:' + size + 'px;height:' + size + 'px;' : '') + (style || '') + '">' + P[n] + '</svg>'; }
  function dot(who) { return who === 'birthday' ? ic('cake', 22, 'color:var(--gregtx);margin:0 -4px') : '<span class="dot ' + esc(who) + '"></span>'; }
  function detail(e) { return [e.place, e.note].filter(Boolean).join('. ').replace(/\.\. /g, '. '); }

  // ── State ─────────────────────────────────────────────────
  var set = Object.assign({ look: 'daylight', auto: false, day: 'daylight', night: 'slate', bright: 100, offFrom: '00:00', offTo: '05:30', overnight: 'photos', frameAfter: 3, names: 'srjr', greg: false, sentinel: 'https://192.168.1.207:9443' }, load('settings', {}));
  var home = load('home', { events: [], notes: [], calendars: [] }), wx = load('weather', null);
  var lists = load('lists', { shopping: [], house: [], dinner: [] }), kid = load('kid', { day: '', routines: [], done: [], extras: [], earned: [] }), recipes = load('recipes', []), shows = load('shows', []);
  var touched = Date.now(), view = 'home', calendarOpen = false, monthOpen = false, idle = null, wokenUntil = 0, online = { home: null };
  function events() { return Wall.shareBirthdays(home.events || []); }
  function T() { return window.__now ? new Date(window.__now) : new Date(); }

  // ── Data ──────────────────────────────────────────────────
  function fetchHome() {
    return ask('home', 40000).then(function (h) { home = h; online.home = true; save('home', h); draw(); }, function () {
      // Sentinel may only be restarting: look again soon, not in two minutes.
      online.home = false; clearTimeout(retry); if (!window.__still) retry = setTimeout(fetchHome, 15000); draw();
    });
  }
  var retry = null;
  function changeHome(body) { return ask('home', 20000, body).then(function (r) { fetchHome(); return r; }); }
  var WMO = [[0, 'clear', 'sun'], [2, 'mostly clear', 'sun'], [3, 'cloudy', 'cloud'], [48, 'foggy', 'fog'], [67, 'rainy', 'rain'], [77, 'snowy', 'cloud'], [82, 'showers', 'rain'], [86, 'snowy', 'cloud'], [99, 'stormy', 'rain']];
  function sky(code) { return WMO.filter(function (w) { return code <= w[0]; })[0] || WMO[0]; }
  function fetchWeather() {
    // A bedroom tablet can be too old to trust the weather site, so Sentinel asks for it.
    (ROOM ? ask('weather') : get('https://api.open-meteo.com/v1/forecast?latitude=' + CFG.LAT + '&longitude=' + CFG.LON + '&current=temperature_2m,weather_code&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&temperature_unit=fahrenheit&timezone=America%2FLos_Angeles&forecast_days=2')).then(function (d) {
      var k = sky(d.current.weather_code), y = d.daily;
      wx = { t: Math.round(d.current.temperature_2m), word: k[1], icon: k[2], rise: y.sunrise[0].slice(11, 16), set: y.sunset[0].slice(11, 16), at: Date.now(),
        days: [0, 1].map(function (i) { var w = sky(y.weather_code[i]); return { hi: Math.round(y.temperature_2m_max[i]), lo: Math.round(y.temperature_2m_min[i]), rain: y.precipitation_probability_max[i] || 0, word: w[1], icon: w[2] }; }) };
      save('weather', wx); draw();
    }).catch(function () {});
  }
  function fetchHouse() {
    return ask('house', 20000).then(function (h) {
      lists = h.lists; kid = h.kid; shows = h.shows;
      save('lists', lists); save('kid', kid); save('shows', shows); draw(); redrawSheet();
    }).catch(function () {});
  }
  function fetchRecipes() { return ask('recipes', 20000).then(function (r) { recipes = r; save('recipes', r); draw(); }).catch(function () {}); }
  function addTo(name, text, quiet) {
    var texts = (Array.isArray(text) ? text : [text]).map(function (t) { return String(t || '').replace(/\s+/g, ' ').trim(); }).filter(Boolean); if (!texts.length) return;
    return act('list_add', { list: name, text: texts[0], texts: texts }).then(function (rows) {
      fetchHouse(); if (quiet) return;
      toast(texts.length > 1 ? texts.length + ' things added' : texts[0] + ' added', function () { change1(name, rows.map(function (r) { return r.id; }), { removed: true }); });
    }, function (e) { toast(why(e)); });
  }
  function change1(name, ids, body) { return act('list_set', Object.assign({ list: name, ids: [].concat(ids) }, body)).then(fetchHouse, function (e) { toast(why(e)); fetchHouse(); }); }
  function toggleKid(op, list, id) {
    var i = list.indexOf(id); if (i < 0) list.push(id); else list.splice(i, 1);
    draw(); redrawSheet(); act(op, { id: id, on: i < 0 }).then(fetchHouse, function (e) { toast(why(e)); fetchHouse(); });
    return i < 0;
  }

  // ── Photos ────────────────────────────────────────────────
  var shots = [], shot = -1; // each { id, url, w, h, taken }
  // What this screen has shown, oldest first, so a restart or the hourly look at the albums does not start over.
  var seen = load('seen', []), unsaved = 0;
  function shown(p) {
    var id = Wall.photoId(p), at = seen.lastIndexOf(id); if (at >= 0) seen.splice(at, 1);
    seen.push(id); if (seen.length > 5000) seen.splice(0, seen.length - 5000);
    if (++unsaved >= 4) { unsaved = 0; save('seen', seen); }
  }
  var photoWait = 15000, photoTimer = null;
  // The wall can start before its Wi-Fi does. Until the albums answer it shows the pictures it remembers and keeps asking.
  function fetchPhotos() {
    clearTimeout(photoTimer);
    ask('photos', 70000).then(function (d) {
      if (!d.photos.length) throw new Error('no photos yet');
      photoWait = 15000;
      var first = shot < 0 || !onHome; shots = Wall.albumOrder(d.photos, T(), Math.random, seen); shot = -1; if (first) nextShot();
      save('album', shots.slice(0, 150));
    }).catch(function () { photoTimer = setTimeout(fetchPhotos, photoWait); photoWait = Math.min(photoWait * 2, 300000); });
  }
  var framing = false;
  // Every picture put up, in order, so a finger can go back: each entry is one photo, or two tall ones side by side.
  var trail = [], where = -1, swiped = 0;
  function fresh(pairs) {
    var one = shots[shot = (shot + 1) % shots.length], two = shots[(shot + 1) % shots.length];
    if (!pairs || shots.length < 2 || one.w >= one.h || two.w >= two.h) return [one];
    shot = (shot + 1) % shots.length; return [one, two];
  }
  // What was up before this page last started, from the same list that keeps photos from repeating.
  function before() {
    var id = trail.length ? seen.lastIndexOf(Wall.photoId(trail[0][0])) : seen.length, p = null;
    while (!p && --id >= 0) p = shots.filter(function (x) { return Wall.photoId(x) === seen[id]; })[0] || null;
    return p;
  }
  // The pictures either side of the one that is up: 1 is the next, -1 the one before it.
  function beside(dir) {
    if (dir > 0) {
      if (where === trail.length - 1) { if (!shots.length) return null; trail.push(fresh(framing)); if (trail.length > 200) { trail.shift(); where--; } }
      return trail[where + 1];
    }
    if (where < 0) return null;
    if (!where) { var p = before(); if (!p) return null; trail.unshift([p]); trail[0].up = true; where = 1; }
    return trail[where - 1];
  }
  function moveTo(e) { where = trail.indexOf(e); if (!e.up) { e.up = true; e.forEach(shown); } }
  function drop(e) { var i = trail.indexOf(e); if (i >= 0) { trail.splice(i, 1); if (i < where) where--; } } // it would not load

  // Two places show them, the home page and the photo frame. Each has three layers: the one that is up and one for each side.
  function deck(sel, hang) { return { els: all(sel), at: 0, turn: 0, hang: hang }; }
  var onHome = null, resting = null; // the photo on the home page; and { at, busy } once somebody taps it
  var FRAME = deck('#frame .pic', function (el, e, ims) {
    var row = el.querySelector('.row'), c = el.querySelector('canvas').getContext('2d'), shape = e[0].w / e[0].h;
    row.textContent = ''; ims.forEach(function (im) { row.appendChild(im); });
    el.classList.toggle('fill', ims.length < 2 && shape > 1.45 && shape < 2.2);
    c.filter = 'blur(5px)'; ims.forEach(function (im, i) { var w = 112 / ims.length; c.drawImage(im, -8 + i * w, -8, w, 70); });
  });
  var HOMEPIC = deck('#photo .shot', function (el, e) { el.style.backgroundImage = 'url("' + sized(e[0]).replace(/"/g, '%22') + '")'; });
  HOMEPIC.one = true;
  function now3() { return framing ? FRAME : HOMEPIC; }
  // As many dots as this screen has, and no play button on a film's still.
  function sized(p) { var k = Math.min(1920 / innerWidth, window.devicePixelRatio || 1); return /^file:/.test(p.url) ? p.url : p.url + '=w' + Math.round(innerWidth * k) + '-h' + Math.round(innerHeight * k) + '-no'; }
  function picture(p, done) { var im = new Image(); im.alt = ''; im.onload = function () { done(im); }; im.onerror = function () { done(null); }; im.src = sized(p); }
  function put3(D, el, e, done) {
    done = done || function () {};
    if (el._e === e) { if (el._ok) done(true); else el._then = done; return; }
    el._e = e; el._ok = false; el._then = done;
    var ims = [], left = 0, list = D.one ? e.slice(0, 1) : e;
    list.forEach(function (p, i) {
      left++; picture(p, function (im) {
        ims[i] = im; if (--left || el._e !== e) return;
        ims = ims.filter(Boolean); if (ims.length) { D.hang(el, e, ims); el._ok = true; } else el._e = null;
        var then = el._then; el._then = null; if (then) then(ims.length > 0);
      });
    });
  }
  function layer(D, dir) { return D.els[(D.at + (dir > 0 ? 1 : 2)) % 3]; }
  function face(D, el, e) {
    D.at = D.els.indexOf(el); D.els.forEach(function (x) { x.classList.toggle('on', x === el); });
    moveTo(e); if (D === HOMEPIC) onHome = e[0];
  }
  // Nobody asked: the next one fades in, and the one after it is fetched so it is ready for a finger.
  function turnTo() {
    var D = now3(), e, turn = ++D.turn; if (drag || !shots.length || !(e = beside(1))) return;
    put3(D, layer(D, 1), e, function (ok) {
      if (!ok) return drop(e);
      if (turn !== D.turn || drag) return;
      face(D, layer(D, 1), e); var n = beside(1); if (n) n.forEach(function (p) { new Image().src = sized(p); });
    });
  }
  function nextShot() {
    if (Date.now() - swiped < 20000) return; // just picked by hand: let it be looked at
    if (framing || view === 'home') turnTo();
  }
  // A tap on the home page's photo opens that very photo and leaves the wall as a photo frame until it is touched.
  function rest() {
    var e = trail[where], turn = ++FRAME.turn; if (!e || !onHome) return;
    put3(FRAME, layer(FRAME, 1), e, function (ok) {
      if (!ok || turn !== FRAME.turn || view !== 'home') return;
      resting = { at: Date.now(), busy: Wall.homeMode(events(), T(), false) === 'list' }; calendarOpen = false; framing = true;
      face(FRAME, layer(FRAME, 1), e); swiped = Date.now(); draw();
    });
  }
  // Something is on within the hour: a tap still shows the photo, but only for five minutes.
  function atRest() { if (resting && resting.busy && Date.now() - resting.at > 300000) resting = null; return resting; }
  function showFrame(on, dim) {
    on = on && shots.length > 0;
    $('frame').classList.toggle('on', on); $('frame').classList.toggle('dim', dim);
    if (on === framing) return;
    if (drag) endDrag(0); framing = on; if (on) return turnTo();
    var e = trail[where], el = layer(HOMEPIC, 1); if (e) put3(HOMEPIC, el, e, function (ok) { if (ok && !framing && trail[where] === e) face(HOMEPIC, el, e); }); // home keeps the one just looked at
  }

  // ── A finger on the photos ────────────────────────────────
  // The picture goes where the finger goes and stays there while it is held, with its neighbour coming in beside it.
  // Let go past a quarter of the way, or with a flick, and it turns; otherwise it slides back.
  // Touch events, because the oldest tablet here has nothing newer that survives a drag.
  var drag = null, from = null, dragged = 0;
  function lay(el, x, ms) { el.style.transition = ms ? 'transform ' + ms + 'ms cubic-bezier(.2,.8,.3,1)' : 'none'; el.style.opacity = 1; el.style.transform = 'translate3d(' + x + 'px,0,0)'; }
  function plain3(D) {
    D.els.forEach(function (el) { el.style.transition = 'none'; el.style.opacity = el.style.transform = el.style.visibility = ''; });
    D.els[0].getBoundingClientRect(); D.els.forEach(function (el) { el.style.transition = ''; });
  }
  function offer(D) { [1, -1].forEach(function (dir) { var e = beside(dir); if (e) put3(D, layer(D, dir), e); }); }
  function startDrag(x) {
    var D = now3(); D.turn++; offer(D);
    drag = { D: D, x: x, w: D.els[0].parentNode.clientWidth, dx: 0, last: [], cur: D.els[D.at], sides: { '1': layer(D, 1), '-1': layer(D, -1) } };
  }
  function ready(dir) { var e = trail[where + dir], el = drag.sides[dir]; return e && el._e === e && el._ok ? e : null; }
  function dragTo(x, t) {
    var d = drag, raw = x - d.x, dir = raw < 0 ? 1 : -1;
    d.dx = ready(dir) ? raw : raw * 0.3; // nothing there, or not here yet: it gives a little and no more
    d.last.push([t, x]); while (d.last.length > 2 && t - d.last[0][0] > 120) d.last.shift();
    lay(d.cur, d.dx);
    [1, -1].forEach(function (k) { var el = d.sides[k], show = k === dir && ready(k); lay(el, d.dx + k * d.w); el.style.visibility = show ? '' : 'hidden'; });
  }
  function endDrag(dir) {
    var d = drag, e = dir && ready(dir); if (!d) return;
    clearTimeout(d.timer); drag = null; swiped = Date.now(); if (!framing) touched = Date.now();
    if (e) face(d.D, d.sides[dir], e);
    plain3(d.D);
  }
  function letGo(t) {
    var d = drag, a = d.last[0], z = d.last[d.last.length - 1], v = a && z[0] > a[0] ? (z[1] - a[1]) / (z[0] - a[0]) : 0, dir = d.dx < 0 ? 1 : -1;
    if (z && t - z[0] > 120) v = 0; // held still before letting go
    if (!ready(dir) || !(Math.abs(d.dx) > d.w / 4 && v * dir < 0.3 || -v * dir > 0.35)) dir = 0;
    var side = d.dx < 0 ? 1 : -1, end = -dir * d.w, ms = Math.max(140, Math.min(300, Math.abs(end - d.dx) / d.w * 400));
    lay(d.cur, end, ms); lay(d.sides[side], end + side * d.w, ms); d.timer = setTimeout(function () { if (drag === d) endDrag(dir); }, ms + 20);
    d.going = dir;
  }
  function onPhoto(x, y) {
    if ($('frame').classList.contains('on')) return true;
    if (view !== 'home' || sheetFn) return false;
    var b = $('photo').getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
  }
  document.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    if (e.touches.length > 1) { if (drag && drag.going === undefined) letGo(e.timeStamp); from = null; return; }
    if (drag) endDrag(drag.going || 0); // still sliding from the last one: finish it, and follow the finger again
    from = shots.length && onPhoto(t.clientX, t.clientY) ? { x: t.clientX, y: t.clientY } : null; if (from) offer(now3());
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    var t = e.touches[0]; if (!from) return;
    if (!from.on) {
      var dx = Math.abs(t.clientX - from.x), dy = Math.abs(t.clientY - from.y); if (dx < 8 && dy < 8) return;
      if (dy > dx) { from = null; return; }
      from.on = true; startDrag(t.clientX);
    }
    if (e.cancelable) e.preventDefault(); if (drag) dragTo(t.clientX, e.timeStamp);
  }, { passive: false });
  function lift(e) { if (from && from.on) { dragged = Date.now(); if (drag && drag.going === undefined) { if (drag.last.length) letGo(e.timeStamp); else endDrag(0); } } from = null; }
  document.addEventListener('touchend', lift, { passive: true });
  document.addEventListener('touchcancel', lift, { passive: true });
  // A drag is not also a tap.
  document.addEventListener('click', function (e) { if (Date.now() - dragged < 500) { e.stopPropagation(); e.preventDefault(); } }, true);

  // One day at a glance, for its own page.
  function dayName(d, now) { return d ? 'Tomorrow, ' + Wall.DAYS[Wall.addDays(now, 1).getDay()] : 'Today, ' + Wall.DAYS[now.getDay()]; }
  function skyLine(d) { var w = wx && wx.days && Date.now() - wx.at < 6 * 3600000 && wx.days[d]; return w ? { w: w, text: w.hi + '° and ' + w.word + (w.rain >= 50 ? ', rain likely' : w.rain >= 25 ? ', maybe rain' : '') } : null; }
  function dayRows(d, now, n) {
    var l = Wall.eventsOn(events(), Wall.addDays(now, d)); if (!d) l = l.filter(function (e) { return e.allDay || Wall.isAhead(e, now); });
    return l.slice(0, n).map(function (e) { return '<div class="lrow">' + dot(e.who) + '<span class="tm">' + (e.allDay ? 'All day' : Wall.clockAp(Wall.when(e.start))) + '</span><span class="clip" style="font-weight:600">' + esc(e.title) + '</span><span class="who">' + WHO[e.who] + '</span></div>'; }).join('') + (l.length > n ? '<div style="padding-top:8px">and ' + (l.length - n) + ' more</div>' : '') || '<div class="lrow" style="border:0">' + ic('check') + (d ? 'Nothing scheduled' : 'Nothing more today') + '</div>';
  }

  // ── Drawing: home ─────────────────────────────────────────
  function draw() {
    var now = T(), names = NAMES[set.names] || NAMES.srjr;
    WHO.dad = names[0]; WHO.david = names[1];
    all('[data-clock]').forEach(function (e) { put(e, Wall.clock(now)); });
    all('[data-dayname]').forEach(function (e) { put(e, Wall.dayPhrase(now)); });
    // Before dawn "middle of the night" is the headline, and the day moves down a line.
    var small = now.getHours() < 5;
    all('[data-headname]').forEach(function (e) { put(e, small ? 'Middle of the night' : Wall.dayPhrase(now)); });
    all('[data-headdate]').forEach(function (e) { put(e, (small ? Wall.DAYS[now.getDay()] + ', ' : '') + Wall.monthDay(now)); });
    all('[data-date]').forEach(function (e) { put(e, Wall.monthDay(now)); });
    var fresh = wx && Date.now() - wx.at < 3 * 3600000;
    all('[data-weather]').forEach(function (e) { put(e, fresh ? ic(wx.icon === 'sun' && !Wall.inWindow(now, wx.rise, wx.set) ? 'moon' : wx.icon) + wx.t + '°' : ''); });
    all('[data-inside]').forEach(function (e) { put(e, HOME.inside ? HOME.inside() : ''); });
    var look = Wall.look(set, now, wx); if (document.body.getAttribute('data-look') !== look) document.body.setAttribute('data-look', look);
    $('shade').style.opacity = (100 - set.bright) / 100;
    if (view === 'home') drawHome(now); else drawPage(now);
    put($('nav'), [['household', 'basket', 'Household']].concat(ROOM ? [] : [['cookbook', 'pot', 'Recipes']], [['kids', 'star', 'Kids'], ['plan', 'cal', ROOM ? 'Plan &amp; Remember' : 'Plan'], ['entertainment', 'tv', 'Watch']]).map(function (n) { return '<button class="pill" data-go="' + n[0] + '">' + ic(n[1]) + n[2] + '</button>'; }).join('') + (set.greg ? '<button class="pill greg" data-do="greg">' + ic('greg') + 'Greg</button>' : ''));
    // Left alone, the wall is only photos, day and night: no clock, no words. Anything within the hour
    // keeps the day's list up instead, so an appointment is never behind a photo.
    var late = Wall.inWindow(now, set.offFrom, set.offTo) && Date.now() > wokenUntil, dark = late && (set.overnight === 'clock' || set.overnight === 'black');
    $('night').classList.toggle('on', dark); $('night').classList.toggle('blank', set.overnight === 'black'); if (bridge('screenLight')) Greg.screenLight(dark ? 1 : late ? 10 : 100);
    if (window.gregDisplay.leftOpen && window.gregDisplay.leftOpen(touched)) window.gregDisplay.close();
    var left = view === 'home' && !calendarOpen && !sheetFn && !$('gregDisplay').classList.contains('open') && (atRest() || set.frameAfter > 0 && Date.now() - touched > set.frameAfter * 60000);
    showFrame(!dark && !!left && (!!resting && resting.busy || Wall.homeMode(events(), now, false) !== 'list'), late);
  }
  function drawHome(now) {
    var ev = events(), next = Wall.nextEvent(ev, now);
    $('home').classList.toggle('list', Wall.homeMode(ev, now, calendarOpen) === 'list');
    var sameDay = next && Wall.dayKey(Wall.when(next.start)) === Wall.dayKey(now);
    var h;
    if (next) {
      var start = Wall.when(next.start), lead = sameDay ? 'Next for ' + WHO[next.who] + ', ' + Wall.until(next, now) : 'Nothing more today. Tomorrow for ' + WHO[next.who];
      if (next.who === 'family') lead = sameDay ? 'Next, ' + Wall.until(next, now) : 'Nothing more today. Tomorrow';
      h = '<span class="' + next.who + 'c" style="font-size:30px;font-weight:600">' + lead + '</span><span class="t' + (next.title.length > 34 ? ' long' : next.title.length > 13 ? ' mid' : '') + '">' + esc(next.title) + '</span><span class="d">' + ic('cal', 34) + '<span class="clip2">' + Wall.clockAp(start) + (detail(next) ? '. ' + esc(detail(next)) : '') + '</span></span>';
    } else {
      h = '<span style="font-size:30px;font-weight:600;color:var(--tx2)">' + (now.getHours() >= 17 ? 'This evening' : 'Today') + '</span><span class="t">Nothing scheduled</span><span class="d">' + ic('check', 34) + 'The day is open.</span>';
      if (online.home === false && !(home.events || []).length) h = '<span style="font-size:30px;font-weight:600;color:var(--tx2)">Calendar</span><span class="t long">Waiting for the calendar</span><span class="d">' + ic('wifi', 34) + 'It will appear here by itself.</span>';
    }
    put($('headline'), h);
    var low = HOME.low && HOME.low(now); $('coming').classList.toggle('tvs', !!low);
    put($('coming'), low || Wall.following(ev, now, next, 3).map(function (f) {
      var e = f.event;
      return '<button data-do="calendar"><span style="display:flex;align-items:center;gap:10px;font-size:22px;color:var(--tx2)">' + dot(e.who) + Wall.label(e, f.day, now) + '</span><span class="clip2" style="font-size:26px;font-weight:500;line-height:1.2">' + esc(e.title) + '</span><span class="' + e.who + 'c" style="font-size:20px">' + WHO[e.who] + '</span></button>';
    }).join(''));
    // The day as a list
    var today = Wall.eventsOn(ev, now), past = today.filter(function (e) { return !e.allDay && !Wall.isAhead(e, now); }), rest = today.filter(function (e) { return past.indexOf(e) < 0 && !(next && e.id === next.id && e.start === next.start); });
    h = '<div style="display:flex;align-items:center"><h1 style="font-size:30px;font-weight:600">Today</h1>' + (calendarOpen ? '<button class="soft" data-do="closecal" style="margin-left:auto">' + ic('x', 22) + 'Close</button>' : '') + '</div>';
    past.slice(-1).forEach(function (e) { h += '<div class="lrow done">' + ic('check') + '<span class="tm">' + Wall.clockAp(Wall.when(e.start)) + '</span><span class="clip">' + esc(e.title) + '</span><span class="who">Done</span></div>'; });
    if (next && sameDay) h += '<button class="focus ' + next.who + '" data-day="' + Wall.dayKey(now) + '"><span style="display:flex;align-items:baseline;gap:16px;font-size:26px"><b style="font-weight:600">' + Wall.clockAp(Wall.when(next.start)) + '</b><span class="' + next.who + 'c">' + Wall.until(next, now) + '</span><b class="' + next.who + 'c" style="margin-left:auto;font-size:22px;font-weight:600">' + WHO[next.who] + '</b></span><span class="clip2" style="font-size:' + (next.title.length > 22 ? 40 : 52) + 'px;font-weight:600;line-height:1.12;letter-spacing:-.02em;margin-top:6px">' + esc(next.title) + '</span>' + (detail(next) ? '<span class="clip2" style="font-size:26px;color:var(--tx2);margin-top:6px">' + esc(detail(next)) + '</span>' : '') + '</button>';
    else if (!rest.length) h += '<div class="empty" style="font-size:34px;font-weight:600;color:var(--tx)">Nothing more today</div>';
    function rows(list, n) { return list.slice(0, n).map(function (e) { return '<div class="lrow">' + dot(e.who) + '<span class="tm">' + (e.allDay ? 'All day' : Wall.clockAp(Wall.when(e.start))) + '</span><span class="clip" style="font-weight:500">' + esc(e.title) + '</span><span class="who ' + e.who + 'c">' + WHO[e.who] + '</span></div>'; }).join(''); }
    h += rows(rest, 4); if (rest.length > 4) h += '<div style="font-size:22px;color:var(--tx2)">and ' + (rest.length - 4) + ' more today</div>';
    var tm = Wall.addDays(now, 1), t = Wall.eventsOn(ev, tm);
    if (rest.length < 4) h += '<div style="font-size:22px;font-weight:600;color:var(--tx2);padding-top:8px">Tomorrow, ' + Wall.DAYS[tm.getDay()] + '</div>' + (t.length ? rows(t, Math.max(1, 3 - rest.length)) : '<div style="color:var(--tx2)">Nothing scheduled</div>');
    put($('today'), h);
  }

  // ── Drawing: pages ────────────────────────────────────────
  var TITLES = { day: 'The day', household: 'Household', kids: 'Kids', plan: 'Plan &amp; Remember', entertainment: 'Entertainment', settings: 'Settings' };
  function drawPage(now) {
    put($('title'), TITLES[view]); put($('tools'), HOME.tools ? HOME.tools(view) : ''); $('title').className = view === 'dish' && TITLES.dish.length > 22 ? 'long' : '';
    var n = Wall.nextEvent(events(), now);
    put($('barnow'), (n && !$('title').className && view !== 'plan' ? dot(n.who) + '<b class="clip" style="font-weight:600;max-width:330px">' + esc(n.title) + '</b><span class="' + n.who + 'c" style="white-space:nowrap">' + Wall.until(n, now) + '</span>' : '') + '<b style="margin-left:20px;font-size:32px;font-weight:600">' + Wall.clock(now) + '</b>');
    put($('body'), PAGES[view](now));
  }
  function items(name, side) {
    return lists[name].map(function (i) { return '<button class="row' + (i.checked ? ' off' : '') + '" data-item="' + name + ':' + i.id + '"><span class="box">' + (i.checked ? ic('check', 26) : '') + '</span><span class="nm clip">' + esc(i.text) + (i.quantity && i.quantity !== '1' ? ' ×' + esc(i.quantity) : '') + '</span>' + (i.checked ? '<span class="side">' + side + '</span>' : '') + '</button>'; }).join('');
  }
  var APPS = [['com.google.android.youtube', 'YouTube'], ['com.netflix.mediaclient', 'Netflix'], ['com.disney.disneyplus', 'Disney+'], ['com.amazon.avod.thirdpartyclient', 'Prime Video'], ['com.cbs.app', 'Paramount+'], ['com.peacocktv.peacockandroid', 'Peacock'], ['com.tubitv', 'Tubi'], ['tv.pluto.android', 'Pluto TV'], ['com.tribtv.ktla2', 'KTLA'], ['com.google.android.apps.youtube.kids', 'YouTube Kids']];
  // Only what runs on each screen (David, 2026-12-28). The Skylight has no Google Play, which Peacock and YouTube Kids need;
  // and Paramount+ stops at an update it cannot get; the bedroom tablet's Appstore no longer connects, so it keeps what it came with.
  APPS = APPS.filter(function (a) { return ROOM ? /youtube$|avod/.test(a[0]) : !/peacock|youtube\.kids|cbs/.test(a[0]); });
  var LISTEN = [['com.amazon.kindle', 'Kindle'], ['com.google.android.apps.maps', 'Maps']], icons = {};
  // The bedroom tablet is Amazon's: some apps go by another name there, and some are only a web page.
  var HERE = { 'com.amazon.avod.thirdpartyclient': 'com.amazon.avod', 'com.google.android.youtube': 'https://m.youtube.com', 'com.google.android.apps.maps': 'https://www.google.com/maps' };
  function onThis(pkg) { return ROOM && HERE[pkg] && !(bridge('hasApp') && Greg.hasApp(pkg)) ? HERE[pkg] : pkg; }
  function appIcon(pkg) { pkg = onThis(pkg); if (/^https/.test(pkg)) pkg = 'com.amazon.cloud9'; if (icons[pkg] === undefined) { icons[pkg] = ''; if (bridge('getAppIcon')) try { icons[pkg] = Greg.getAppIcon(pkg) || ''; } catch (e) {} } return icons[pkg] ? '<img alt="" src="data:image/png;base64,' + icons[pkg] + '" style="width:52px;height:52px;border-radius:12px">' : ''; }
  function app(a) { return '<button class="card" data-app="' + a[0] + '" style="flex:1;height:104px;border-width:1px;flex-direction:row;font-size:' + (a[1].length > 10 ? 23 : 26) + 'px;font-weight:600;text-align:left">' + appIcon(a[0]) + a[1] + '</button>'; }
  function kidIcon(t) { t = t.toLowerCase(); return /dress|pj|shirt/.test(t) ? 'shirt' : /teeth|brush/.test(t) ? 'brush' : /breakfast|eat/.test(t) ? 'bowl' : /backpack|bag/.test(t) ? 'bag' : /homework|book|story|read/.test(t) ? 'book' : /snack/.test(t) ? 'apple' : 'star'; }

  var HOME = {}; // what house.js puts on the home page
  var PAGES = {
    household: function (now) {
      var dinner = lists.dinner.filter(function (d) { return Wall.dayKey(new Date(d.created_at)) === Wall.dayKey(now); }).pop();
      var did = lists.house.filter(function (i) { return i.checked; }).length;
      return '<section style="position:absolute;left:44px;top:104px;width:640px"><div style="display:flex;align-items:center;justify-content:space-between"><h2>Shopping</h2><button class="soft" data-go="map">' + ic('house', 24) + 'The house</button></div>' + (HOME.shopping ? HOME.shopping() : '') + '</section>'
        + '<section style="position:absolute;left:740px;top:116px;width:496px"><div style="display:flex;align-items:center;justify-content:space-between"><h2>Dinner tonight</h2><button class="soft" data-go="cookbook">' + ic('book', 24) + 'Cookbook</button></div><button class="panel" data-do="add:dinner" style="display:flex;align-items:center;gap:22px;width:100%;margin-top:12px">' + ic('pot', 54, 'color:var(--dadtx)') + '<span class="clip2" style="font-size:' + (dinner ? 34 : 28) + 'px;font-weight:600;line-height:1.15">' + (dinner ? esc(dinner.text) : 'Tap to say what it is') + '</span></button>'
        + '<h2 style="margin-top:22px">Around the house</h2><div class="scroll" style="height:236px;margin-top:4px">' + (items('house', 'Done') || '<div class="empty">All done.</div>') + '</div><div style="display:flex;gap:14px;margin-top:18px"><button class="pill" style="flex:1" data-do="add:house">' + ic('plus') + 'Add a job</button>' + (did ? '<button class="pill" data-do="clear:house">Clear done</button>' : '') + '</div></section>';
    },
    kids: function (now) {
      var type = Wall.routineNow(now), steps = kid.routines.filter(function (r) { return r.routine_type === type; }), today = kid.day === Wall.dayKey(now), isDone = function (r) { return today && kid.done.indexOf(r.id) > -1; };
      var n = steps.filter(isDone).length, all = steps.length && n === steps.length, bank = kid.bank || 0;
      var next = events().filter(function (e) { return e.who === 'kids' && Wall.when(e.start) > now; }).sort(function (a, b) { return Wall.when(a.start) - Wall.when(b.start); })[0];
      return '<section style="position:absolute;left:44px;right:44px;top:104px"><div style="display:flex;align-items:center;gap:14px"><h2>Dwight, ' + { morning: 'this morning', after_school: 'after school', bedtime: 'bedtime' }[type] + '</h2>' + (steps.length ? '<span class="kidsc" style="font-size:22px">' + (all ? 'All done' : n + ' of ' + steps.length + ' done') + '</span>' : '')
        + '<span style="margin-left:auto;display:flex;gap:12px">' + (all && type !== 'bedtime' ? '<button class="soft" data-do="shows">' + ic('tv', 24) + 'Pick a show</button>' : '') + '<button class="soft" data-do="extras">' + ic('star', 24) + (bank ? bank + (bank === 1 ? ' point' : ' points') : 'Earn points') + '</button><button class="soft" data-go="askgreg">' + ic('greg', 24) + 'Ask Greg</button></span></div>'
        + '<div style="display:grid;grid-template-columns:repeat(' + Math.max(3, steps.length) + ',minmax(0,1fr));gap:16px;margin-top:12px">' + (steps.map(function (r) { var d = isDone(r); return '<button class="card' + (d ? ' done' : '') + '" data-step="' + r.id + '" style="height:174px;font-size:26px;gap:8px">' + ic(d ? 'check' : kidIcon(r.title), 56) + esc(r.title) + '<span style="font-size:20px;color:var(' + (d ? '--kidstx' : '--tx3') + ')">' + (d ? 'Done' : 'Tap when done') + '</span></button>'; }).join('') || '<div class="empty">Nothing on the list right now.</div>') + '</div></section>'
        + '<section style="position:absolute;left:44px;right:44px;top:358px"><h2>Lilly, play</h2><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:10px">' + [['draw', 'pencil', 'Draw', '#C4B5FD'], ['animals', 'paw', 'Animals', '#FBBF77'], ['songs', 'music', 'Songs', '#FDA4AF'], ['stories', 'book', 'Stories', '#F9D66B'], ['music', 'music', 'Piano', '#9CC9FB'], ['shapes', 'shapes', 'Shapes', '#86EFAC'], ['match', 'frame', 'Match', '#7DD3C8'], ['stickers', 'star', 'Stickers', '#E9B8F0']].map(function (t) { return '<button class="toy card" data-play="' + t[0] + '" style="height:110px;background:' + t[3] + ';border:0;flex-direction:row">' + ic(t[1], 42) + t[2] + '</button>'; }).join('') + '</div></section>'
        + (next ? '<div class="clip" style="position:absolute;left:44px;right:44px;top:660px;display:flex;align-items:center;gap:12px;color:var(--tx2)">' + ic('cal') + esc(next.title) + ', ' + (Wall.dayKey(Wall.when(next.start)) === Wall.dayKey(now) ? 'today' : Wall.DAYS[Wall.when(next.start).getDay()] + ', ' + Wall.monthDay(Wall.when(next.start))) + (next.allDay ? '' : ' at ' + Wall.clockAp(Wall.when(next.start))) + '</div>' : '');
    },
    plan: function (now) {
      var ev = events(), h = '';
      if (monthOpen) {
        var first = new Date(now.getFullYear(), now.getMonth(), 1, 12), d = Wall.addDays(first, -first.getDay()), last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        h = '<div class="month" style="position:absolute;left:44px;right:44px;top:104px">' + Wall.DAYS.map(function (n) { return '<div class="h">' + n.slice(0, 3) + '</div>'; }).join('');
        for (var i = 0; i < Math.ceil((first.getDay() + last) / 7) * 7; i++, d = Wall.addDays(d, 1)) {
          var seen = {}; Wall.eventsOn(ev, d).forEach(function (e) { seen[e.who] = 1; });
          h += '<button class="c' + (d.getMonth() !== now.getMonth() ? ' out' : '') + (Wall.dayKey(d) === Wall.dayKey(now) ? ' today' : '') + '" data-day="' + Wall.dayKey(d) + '">' + d.getDate() + '<span style="margin-left:auto;display:flex;gap:5px">' + Object.keys(seen).map(dot).join('') + '</span></button>';
        }
        h += '</div>';
      } else {
        h = '<div class="week" style="position:absolute;left:44px;right:44px;top:108px;height:356px">';
        for (var k = 0; k < 7; k++) {
          var day = Wall.addDays(now, k), list = Wall.eventsOn(ev, day);
          // A full today drops what is already over, so the rest of the day shows.
          if (!k && list.length > 3) list = list.filter(function (e) { return e.allDay || Wall.isAhead(e, now); });
          h += '<button class="daycol' + (k ? '' : ' today') + '" data-day="' + Wall.dayKey(day) + '"><b style="font-size:23px;font-weight:600">' + (k ? Wall.DAYS[day.getDay()].slice(0, 3) + ' ' + day.getDate() : 'Today') + '</b>' + list.slice(0, 3).map(function (e) { return '<span class="chip ' + e.who + '">' + (e.allDay ? '' : '<small>' + Wall.clockAp(Wall.when(e.start)) + '</small>') + '<span class="clip2">' + esc(e.title) + '</span></span>'; }).join('') + (list.length > 3 ? '<span style="font-size:19px;color:var(--tx2)">and ' + (list.length - 3) + ' more</span>' : '') + '</button>';
        }
        h += '</div>';
      }
      h += '<div style="position:absolute;left:44px;right:44px;top:486px;display:flex;align-items:center;gap:28px;font-size:22px">' + ['dad', 'david', 'kids'].map(function (w) { return '<span style="display:flex;align-items:center;gap:10px">' + dot(w) + WHO[w] + '</span>'; }).join('') + '<button class="pill" data-do="month" style="margin-left:auto">' + (monthOpen ? 'This week' : 'Month') + '</button><button class="pill" data-do="event">' + ic('plus') + 'Add an event</button></div>';
      var notes = (home.notes || []).slice(-2), past = Wall.eventsOn(ev, now).filter(function (e) { return !e.allDay && !Wall.isAhead(e, now); }).pop();
      h += '<section style="position:absolute;left:44px;right:44px;top:576px;display:flex;gap:16px;height:112px">' + notes.map(function (n) { return '<button class="panel" data-note="' + esc(n.id) + '" style="flex:1;min-width:0;display:flex;gap:18px;align-items:center">' + ic('note', 34, 'color:var(--davidtx)') + '<span class="clip3" style="font-size:' + (n.text.length > 34 ? 22 : 26) + 'px;line-height:1.2;font-weight:500">' + esc(n.text) + '</span></button>'; }).join('')
        + (past && notes.length < 2 ? '<div class="panel" style="flex:1;min-width:0;display:flex;gap:18px;align-items:center">' + ic('check', 34, 'color:var(--kidstx)') + '<div style="min-width:0"><div style="font-size:21px;color:var(--tx2)">Earlier today</div><div class="clip" style="font-size:26px;font-weight:500">' + esc(past.title) + ' at ' + Wall.clockAp(Wall.when(past.start)) + '</div></div></div>' : '')
        + '<button class="panel" data-do="note" style="flex:' + (notes.length > 1 ? 'none' : '1') + ';display:flex;gap:14px;align-items:center;color:var(--tx2);font-weight:500">' + ic('plus') + 'Leave a note</button></section>';
      return h;
    },
    entertainment: function () {
      // The Music page plays in the kitchen, so in the bedroom Music is this tablet's own.
      return '<section style="position:absolute;left:44px;right:44px;top:254px"><h2>Open here<span style="font-size:21px;font-weight:400;color:var(--tx2);margin-left:18px">The round button on the screen brings you back.</span></h2><div style="display:grid;grid-template-columns:repeat(' + (ROOM ? 2 : 4) + ',minmax(0,1fr));gap:14px;margin-top:12px">' + APPS.map(app).join('') + '</div>'
        + '<div style="display:flex;gap:14px;margin-top:20px"><button class="card" ' + (ROOM ? 'data-app="com.amazon.mp3"' : 'data-go="music"') + ' style="flex:1;height:104px;border-width:1px;flex-direction:row;font-size:26px;font-weight:600">' + ic('music', 44, 'color:var(--gregtx)') + 'Music</button>' + LISTEN.map(app).join('') + '</div></section>';
    },
    settings: function (now) {
      function pick(key, v) { return '<button class="soft" data-do="pick:' + key + '">' + esc(v) + '</button>'; }
      function name(id) { return LOOKS.filter(function (l) { return l[0] === id; })[0][1]; }
      function hour(v) { var p = v.split(':'); return Wall.clockAp(new Date(2000, 0, 1, +p[0], +p[1])); }
      var cur = Wall.look(set, now, wx), cals = (home.calendars || []).filter(function (c) { return c.owner !== 'family'; });
      return '<section style="position:absolute;left:44px;top:116px;width:650px"><h2 style="margin-bottom:14px">Look</h2><div style="display:flex;gap:16px">' + LOOKS.map(function (l) { return '<button class="sw' + (l[0] === cur ? ' on' : '') + '" data-look-pick="' + l[0] + '" aria-pressed="' + (l[0] === cur) + '"><i style="background:' + l[2] + ';--a:' + l[4] + ';color:' + l[3] + '"><u>' + Wall.clock(now) + '</u></i>' + l[1] + '</button>'; }).join('') + '</div>'
        + '<h2 style="margin:26px 0 10px">Day and night</h2><div class="panel" style="padding:8px 24px"><div class="set">Change the look at sunrise and sunset<span class="r"><button class="soft' + (set.auto ? ' on' : '') + '" data-do="auto">' + (set.auto ? ic('check', 22) + 'On' : 'Off') + '</button></span></div><div class="set" style="border:0;' + (set.auto ? '' : 'opacity:.5') + '">' + ic('sun') + 'By day ' + pick('day', name(set.day)) + '<span class="r">' + ic('moon') + 'At night ' + pick('night', name(set.night)) + '</span></div></div>'
        + '<div class="set" style="border:0;margin-top:14px">' + ic('greg', 30, 'color:var(--gregtx)') + '<span>Greg above the wall</span><span class="r"><button class="soft' + (set.greg ? ' on' : '') + '" data-do="gregon">' + (set.greg ? ic('check', 22) + 'On' : 'Off') + '</button><button class="soft" data-do="speaking">Voices he knows</button></span></div><div style="font-size:20px;color:var(--tx2)">Adds the Greg button. Everything else works the same without him.</div><div class="set" style="border:0;min-height:60px">' + dot('dad') + dot('david') + '<span>Names</span><span class="r">' + pick('names', NAMES[set.names].join(' and ')) + '</span></div></section>'
        + '<section style="position:absolute;left:740px;top:116px;width:496px"><h2>This wall</h2>'
        + '<div class="set">' + ic('wifi') + '<span>Wi-Fi<br><span style="font-size:20px;color:var(--tx2)">' + (navigator.onLine ? 'Connected' : 'Not connected') + '</span></span><span class="r"><button class="soft" data-do="wifi">Change</button></span></div>'
        + '<div class="set">' + ic('sun') + '<span>Brightness</span><span class="r"><input type="range" min="25" max="100" step="5" value="' + set.bright + '" aria-label="Brightness" id="bright"></span></div>'
        + '<div class="set">' + ic('moon') + '<span>Overnight</span><span class="r">' + pick('overnight', { photos: 'Dim photos', clock: 'Dim clock', black: 'Screen off' }[set.overnight]) + '</span></div>'
        + '<div class="set"><span style="width:28px"></span><span>From</span>' + pick('offFrom', hour(set.offFrom)) + '<span>to</span>' + pick('offTo', hour(set.offTo)) + '</div>'
        + '<div class="set">' + ic('frame') + '<span>Photo frame</span><span class="r">' + pick('frameAfter', set.frameAfter ? 'After ' + set.frameAfter + ' min' : 'Never') + '</span></div>'
        + '<div class="set">' + ic('cal') + '<span>Calendars<br><span style="font-size:20px;color:var(--tx2)">' + (home.saves_to_google ? '' : 'New events stay on this wall<br>') + (cals.map(function (c) { return esc(WHO[c.owner] || c.name) + (c.state === 'ok' ? ', connected' : c.state === 'not_shared' ? ', waiting to be shared' : ', reconnecting'); }).join('<br>') || 'Not connected yet') + '</span></span><span class="r"><button class="soft" data-do="recheck">Check now</button></span></div>'
        + '<div class="set" style="border:0">' + ic('reload') + '<span>Reload the wall</span><span class="r"><button class="soft" data-do="reload">Reload</button></span></div></section>';
    }
  };

  // ── Sheets ────────────────────────────────────────────────
  var sheetFn = null;
  function sheet(fn) { sheetFn = fn; $('sheetin')._h = null; put($('sheetin'), fn()); $('sheetin').scrollTop = 0; $('sheet').classList.add('on'); var f = $('sheetin').querySelector('input.field'); if (f) f.focus(); }
  function redrawSheet() { if (sheetFn) put($('sheetin'), sheetFn()); }
  function closeSheet() { sheetFn = null; $('sheet').classList.remove('on'); if (document.activeElement) document.activeElement.blur(); }
  function sheetHead(t) { return '<div style="display:flex;align-items:center;margin-bottom:18px"><h1 style="font-size:34px;font-weight:600">' + t + '</h1><button class="soft" data-do="close" style="margin-left:auto">' + ic('x', 22) + 'Close</button></div>'; }
  var USUAL = { house: ['Bins out to the curb', 'Water the plants', 'Run the dishwasher', 'Laundry', 'Sweep the kitchen'], dinner: ['Spaghetti', 'Chicken', 'Tacos', 'Burgers', 'Soup and sandwiches', 'Pizza', 'Leftovers', 'Eating out'] };
  function addSheet(name) {
    sheet(function () {
      var have = lists[name].map(function (i) { return i.text.toLowerCase(); });
      return sheetHead({ house: 'Add a job', dinner: 'Dinner tonight' }[name]) + '<form data-form="' + name + '" style="display:flex;gap:14px"><input class="field" autocomplete="off" maxlength="80" aria-label="What to add" placeholder="' + { house: 'What needs doing?', dinner: 'What is for dinner?' }[name] + '"><button class="pill go" type="submit">Add</button></form><div class="chips" style="margin-top:20px">' + USUAL[name].filter(function (u) { return have.indexOf(u.toLowerCase()) < 0; }).map(function (u) { return '<button class="soft" data-quick="' + name + ':' + esc(u) + '">' + esc(u) + '</button>'; }).join('') + '</div>';
    });
  }
  var draft = null;
  function eventSheet(day) {
    draft = { title: '', who: 'dad', date: day || Wall.dayKey(T()), end: '', h: null, m: 0 };
    sheet(function () {
      var done = '<button class="pill go" data-do="saveevent" style="width:100%;margin-top:18px">Put it on the wall</button>';
      var now = T(), h = sheetHead('Add an event') + '<input class="field" id="evtitle" autocomplete="off" maxlength="80" aria-label="What is it" placeholder="What is it?" value="' + esc(draft.title) + '">';
      h += '<div class="chips" style="margin-top:16px">' + ['dad', 'david', 'kids', 'family'].map(function (w) { return '<button class="soft' + (draft.who === w ? ' on' : '') + '" data-ev="who:' + w + '">' + dot(w) + WHO[w] + '</button>'; }).join('') + '</div><div class="chips" style="margin-top:16px">';
      function days(key, from) { var c = ''; for (var i = 0; i < 7; i++) { var d = Wall.addDays(from, i), k = Wall.dayKey(d); c += '<button class="soft' + (draft[key] === k ? ' on' : '') + '" data-ev="' + key + ':' + k + '">' + (k === Wall.dayKey(now) ? 'Today' : Wall.DAYS[d.getDay()].slice(0, 3) + ' ' + d.getDate()) + '</button>'; } return c; }
      var first = Wall.when(draft.date), last = draft.end && Wall.when(draft.end);
      h += days('date', now) + '<input type="date" class="soft" id="evdate" aria-label="Another day" value="' + draft.date + '"><button class="soft' + (last ? ' on' : '') + '" aria-pressed="' + !!last + '" data-ev="end:' + (last ? '' : Wall.dayKey(Wall.addDays(first, 1))) + '">' + ic('cal', 24) + 'Several days</button></div>';
      if (last) return h + '<h2 style="margin-top:14px">Until ' + Wall.DAYS[last.getDay()] + ', ' + Wall.monthDay(last) + '</h2><div class="chips" style="margin-top:8px">' + days('end', Wall.addDays(first, 1)) + '<input type="date" class="soft" id="evend" aria-label="Another last day" min="' + Wall.dayKey(Wall.addDays(first, 1)) + '" value="' + draft.end + '"></div>' + done;
      h += '<div class="chips" style="margin-top:16px"><button class="soft' + (draft.h == null ? ' on' : '') + '" data-ev="h:">All day</button>';
      for (var q = 7; q < 21; q++) h += '<button class="soft' + (draft.h === q ? ' on' : '') + '" data-ev="h:' + q + '">' + (q % 12 || 12) + (q < 12 ? ' AM' : ' PM') + '</button>';
      if (draft.h != null) h += '</div><div class="chips" style="margin-top:16px">' + [0, 15, 30, 45].map(function (m) { return '<button class="soft' + (draft.m === m ? ' on' : '') + '" data-ev="m:' + m + '">' + (draft.h % 12 || 12) + ':' + Wall.two(m) + '</button>'; }).join('');
      return h + '</div>' + done;
    });
  }
  // Who, the first day or the last day. An event over several days is all day and ends after it starts.
  function pickDate(key, v) { draft[key] = v; if (draft.end) { draft.h = null; if (draft.end <= draft.date) draft.end = Wall.dayKey(Wall.addDays(Wall.when(draft.date), 1)); } }
  function daySheet(key) {
    var d = Wall.when(key);
    sheet(function () {
      var l = Wall.eventsOn(events(), d);
      return sheetHead(Wall.DAYS[d.getDay()] + ', ' + Wall.monthDay(d)) + (l.map(function (e) { return '<div class="row" style="padding:12px 0;align-items:flex-start">' + '<span style="padding-top:11px">' + dot(e.who) + '</span><span style="width:130px;flex:none;color:var(--tx2);padding-top:2px">' + (e.allDay ? Wall.allDayWords(e) : Wall.clockAp(Wall.when(e.start))) + '</span><span style="min-width:0"><span style="font-size:30px;font-weight:600">' + esc(e.title) + '</span>' + (detail(e) ? '<br><span style="color:var(--tx2)">' + esc(detail(e)) + '</span>' : '') + '</span>' + (/^(wall|voice)-/.test(e.id) ? '<button class="soft side" data-do="dropevent:' + esc(e.id) + '">Remove</button>' : '<span class="side ' + e.who + 'c">' + WHO[e.who] + '</span>') + '</div>'; }).join('') || '<div class="empty" style="font-size:28px">Nothing scheduled.</div>') + '<button class="pill" data-do="eventon:' + key + '" style="margin-top:20px">' + ic('plus') + 'Add an event</button>';
    });
  }
  function pickSheet(key) {
    var opts, title;
    if (key === 'day' || key === 'night') { title = key === 'day' ? 'Look by day' : 'Look at night'; opts = LOOKS.map(function (l) { return [l[0], l[1]]; }); }
    else if (key === 'overnight') { title = 'Overnight'; opts = [['photos', 'Dim photos'], ['clock', 'Dim clock'], ['black', 'Screen off']]; }
    else if (key === 'frameAfter') { title = 'Photo frame when nobody touches the wall'; opts = [[1, 'After 1 minute'], [3, 'After 3 minutes'], [10, 'After 10 minutes'], [30, 'After 30 minutes'], [0, 'Never']]; }
    else if (key === 'names') { title = 'Names on the calendar'; opts = Object.keys(NAMES).map(function (k) { return [k, NAMES[k].join(' and ')]; }); }
    else { title = key === 'offFrom' ? 'Overnight starts' : 'Overnight ends'; opts = []; for (var i = 0; i < 24; i++) { var h = (key === 'offFrom' ? 20 : 4) * 60 + i * 30, v = Wall.two(Math.floor(h / 60) % 24) + ':' + Wall.two(h % 60); opts.push([v, Wall.clockAp(new Date(2000, 0, 1, +v.slice(0, 2), +v.slice(3)))]); } }
    sheet(function () { return sheetHead(title) + '<div class="chips">' + opts.map(function (o) { return '<button class="soft' + (set[key] === o[0] ? ' on' : '') + '" data-set="' + key + '=' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>'; });
  }
  // ── Lilly's play ──────────────────────────────────────────
  var audio = null;
  function tone(f, at, len, type) {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + (at || 0); o.type = type || 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 0.7)); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + (len || 0.7) + 0.05); } catch (e) {}
  }
  function say(t) { if (bridge('speak')) try { Greg.speak(t); } catch (e) {} }
  var BEASTS = {
    Cat: ['Meow!', '#F6A54A', '<path d="M22 44 26 12l20 16ZM78 44 74 12 54 28Z" fill="C"/><circle cx="50" cy="54" r="32" fill="C"/>@eyes<path d="m46 60 4 4 4-4Z" fill="#7A3B2E"/><path d="M50 64v4M34 60H16M34 66l-17 5M66 60h18M66 66l17 5" stroke="#14181D" stroke-width="2"/>'],
    Dog: ['Woof!', '#B98052', '<circle cx="50" cy="50" r="31" fill="C"/><ellipse cx="20" cy="48" rx="11" ry="24" fill="#7C5233"/><ellipse cx="80" cy="48" rx="11" ry="24" fill="#7C5233"/><ellipse cx="50" cy="64" rx="17" ry="13" fill="#F3E3CF"/>@eyes<ellipse cx="50" cy="58" rx="6" ry="4.500" fill="#14181D"/><path d="M50 63v5q-5 5-9 1M50 68q5 5 9 1" stroke="#14181D" stroke-width="2.500" fill="none"/>'],
    Cow: ['Moo!', '#FFFFFF', '<path d="M26 26 16 10M74 26l10-16" stroke="#C9A36A" stroke-width="7" stroke-linecap="round"/><ellipse cx="16" cy="38" rx="13" ry="8" fill="#3A3A3A"/><ellipse cx="84" cy="38" rx="13" ry="8" fill="#3A3A3A"/><ellipse cx="50" cy="48" rx="29" ry="32" fill="C"/><path d="M58 18c14 2 22 14 21 32-10 2-20-8-21-32Z" fill="#3A3A3A"/>@eyes<ellipse cx="50" cy="70" rx="24" ry="15" fill="#F5B5B5"/><circle cx="42" cy="70" r="3.500" fill="#7A3B2E"/><circle cx="58" cy="70" r="3.500" fill="#7A3B2E"/>'],
    Pig: ['Oink!', '#F7A8B8', '<path d="M24 32 22 12l20 10ZM76 32l2-20-20 10Z" fill="#E88A9E"/><circle cx="50" cy="52" r="33" fill="C"/>@eyes<ellipse cx="50" cy="62" rx="14" ry="10" fill="#E88A9E"/><circle cx="45" cy="62" r="2.800" fill="#7A3B2E"/><circle cx="55" cy="62" r="2.800" fill="#7A3B2E"/>'],
    Duck: ['Quack!', '#FFD64D', '<path d="M50 18q-2-12 8-12" stroke="C" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="50" cy="50" r="33" fill="C"/>@eyes<path d="M32 62q18-12 36 0-18 18-36 0Z" fill="#F28C28"/>'],
    Sheep: ['Baa!', '#4A4A4A', '<circle cx="30" cy="34" r="17" fill="#fff"/><circle cx="50" cy="25" r="18" fill="#fff"/><circle cx="70" cy="34" r="17" fill="#fff"/><circle cx="24" cy="56" r="17" fill="#fff"/><circle cx="76" cy="56" r="17" fill="#fff"/><circle cx="50" cy="66" r="22" fill="#fff"/><ellipse cx="50" cy="54" rx="21" ry="25" fill="C"/>@lite<path d="M44 68q6 5 12 0" stroke="#fff" stroke-width="2.500" fill="none"/>']
  };
  function beast(n) { var b = BEASTS[n]; return '<svg viewBox="0 0 100 100" style="width:190px;height:190px" stroke-linecap="round">' + b[2].replace(/"C"/g, '"' + b[1] + '"').replace('@eyes', '<circle cx="38" cy="48" r="4.500" fill="#14181D"/><circle cx="62" cy="48" r="4.500" fill="#14181D"/><circle cx="39.500" cy="46.500" r="1.500" fill="#fff"/><circle cx="63.500" cy="46.500" r="1.500" fill="#fff"/>').replace('@lite', '<circle cx="42" cy="50" r="5" fill="#fff"/><circle cx="58" cy="50" r="5" fill="#fff"/><circle cx="42" cy="51" r="2.500" fill="#14181D"/><circle cx="58" cy="51" r="2.500" fill="#14181D"/>') + '</svg>'; }
  var SHAPES = { circle: '<circle cx="50" cy="50" r="40"/>', square: '<rect x="12" y="12" width="76" height="76" rx="8"/>', triangle: '<path d="M50 10 92 86H8Z"/>', star: '<path d="m50 6 13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4Z"/>', heart: '<path d="M50 88C10 58 8 38 14 26c8-15 27-15 36 2 9-17 28-17 36-2 6 12 4 32-36 62Z"/>' }, SHADE = { circle: '#EF6A6A', square: '#4C9BE8', triangle: '#3FBF7F', star: '#F5B92E', heart: '#E27BC0' }, want = null, row = [], right = 0;
  function shape(n, size, fill) { return '<svg viewBox="0 0 100 100" style="width:' + size + 'px;height:' + size + 'px;fill:' + (fill || SHADE[n]) + '">' + SHAPES[n] + '</svg>'; }
  function newShapes() { row = Object.keys(SHAPES).sort(function () { return Math.random() - 0.5; }).slice(0, 3); want = row[Math.floor(Math.random() * 3)]; }
  var PLAY = {}; // more.js adds songs, stories, matching and stickers
  function play(what) {
    var body = $('gregDisplayBody');
    if (PLAY[what]) return PLAY[what]();
    if (what === 'draw') { window.gregDisplay.show({ kind: 'interactive', view: 'chalkboard', title: 'Draw', timeout_s: 0 }); return; }
    window.gregDisplay.show({ kind: 'generated', title: { animals: 'Animals', music: 'Piano', shapes: 'Shapes' }[what], html: ' ', timeout_s: 0 });
    if (what === 'animals') body.innerHTML = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">' + Object.keys(BEASTS).map(function (n, i) { return '<button class="card" data-beast="' + n + '" style="height:284px;border:0;color:#14181D;font-size:30px;background:' + ['#FDE7C7', '#D6E8FB', '#D8F5E3', '#FDE0E6', '#E3DBFB', '#DDEBD0'][i] + '">' + beast(n) + n + '</button>'; }).join('') + '</div>';
    if (what === 'music') body.innerHTML = '<div style="display:flex;gap:12px;height:100%;align-items:center">' + [261.6, 293.7, 329.6, 349.2, 392, 440, 493.9, 523.3].map(function (f, i) { return '<div data-key="' + f + '" style="flex:1;height:' + (100 - i * 6) + '%;border-radius:22px;touch-action:none;background:' + ['#EF6A6A', '#F59B4B', '#F5C93E', '#7CCB5C', '#3FBFA6', '#4C9BE8', '#7F7BE8', '#D77BD0'][i] + '"></div>'; }).join('') + '</div>';
    if (what === 'shapes') { newShapes(); drawShapes(); }
  }
  function drawShapes() { $('gregDisplayBody').innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;gap:44px"><div class="panel" style="padding:26px 60px">' + shape(want, 190, 'none;stroke:var(--tx);stroke-width:5;stroke-dasharray:9 7') + '</div><div style="display:flex;gap:40px">' + row.map(function (n) { return '<button class="card" data-shape="' + n + '" style="width:240px;height:240px">' + shape(n, 170) + '</button>'; }).join('') + '</div></div>'; say('Find the ' + want + '.'); }

  // ── Moving around ─────────────────────────────────────────
  function go(v, alone) {
    if (v !== view) closeSheet();
    view = v; if (!alone) resting = null; if (v !== 'home') calendarOpen = false; if (v !== 'plan') monthOpen = false;
    $('home').classList.toggle('on', v === 'home'); $('page').classList.toggle('on', v !== 'home'); $('page').classList.toggle('asking', v === 'askgreg');
    $('body')._h = null; if (!alone) stir(); draw();
    if (window.__still) return;
    if (v === 'household' || v === 'kids') fetchHouse(); if (OPEN[v]) OPEN[v](); if (v === 'plan' || v === 'settings') fetchHome();
  }
  var OPEN = {}; // what a page fetches when it is opened (more.js adds its own)
  // Only a person counts as a touch. The wall putting itself back to its home page
  // must not, or the photos never get their turn.
  var staying = 0;
  function stir(min) {
    touched = Date.now(); staying = min ? touched : 0;
    clearTimeout(idle); idle = setTimeout(function () { closeSheet(); calendarOpen = false; go('home', true); }, min ? min * 60000 : /household|shopping|adding|cookbook|dish|askgreg|music|entertainment|hub|map/.test(view) ? 300000 : 150000);
    if (bridge('resetDim')) Greg.resetDim();
  }
  // What another screen sent stays up until it is touched. A bedroom that has gone dark for the night stays dark.
  function stay(min) { stir(min); if (!ROOM || !Wall.inWindow(T(), set.offFrom, set.offTo)) wokenUntil = Date.now() + min * 60000; draw(); }
  function busy() { return !!sheetFn || $('gregDisplay').classList.contains('open') || view !== 'home' && !staying || !staying && Date.now() - touched < 20000; }
  var toastT = null, undo = null;
  function toast(text, fn, label) { undo = fn || null; $('toast').innerHTML = '<span>' + esc(text) + '</span>' + (fn ? '<button data-do="undo">' + (label || 'Undo') + '</button>' : ''); $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { $('toast').classList.remove('on'); }, 6000); }
  function change(k, v) { set[k] = v; save('settings', set); draw(); if (k === 'names') changeHome({ settings: { names: v } }).catch(function () {}); }
  function openApp(pkg) {
    pkg = onThis(pkg);
    // The Skylight has no Google Play, and YouTube's own app closes itself without it; the website plays.
    if (!ROOM && pkg === 'com.google.android.youtube') pkg = HERE[pkg];
    if (!bridge('launchApp')) return toast(ROOM ? 'This tablet needs its update before it can open apps.' : 'Apps open on the wall itself.');
    if (/^https/.test(pkg)) Greg.launchUrl(pkg); else Greg.launchApp(pkg);
  }
  function find(name, id) { return lists[name].filter(function (i) { return i.id === id; })[0]; }

  var DO = {
    calendar: function () { calendarOpen = true; draw(); }, closecal: function () { calendarOpen = false; draw(); }, close: closeSheet, month: function () { monthOpen = !monthOpen; draw(); },
    add: addSheet, event: function () { eventSheet(); }, eventon: eventSheet, pick: pickSheet, auto: function () { change('auto', !set.auto); }, gregon: function () { change('greg', !set.greg); },
    undo: function () { $('toast').classList.remove('on'); if (undo) undo(); undo = null; },
    clear: function (name) { var ids = lists[name].filter(function (i) { return i.checked; }).map(function (i) { return i.id; }); if (!ids.length) return; lists[name] = lists[name].filter(function (i) { return !i.checked; }); draw(); change1(name, ids, { bought: true }); toast('Cleared', function () { change1(name, ids, { bought: false }); }); },
    note: function () { sheet(function () { return sheetHead('Leave a note') + '<form data-form="note" style="display:flex;gap:14px"><input class="field" autocomplete="off" maxlength="160" aria-label="The note" placeholder="Bring your insurance card"><button class="pill go" type="submit">Leave it</button></form>'; }); },
    saveevent: function () { draft.title = $('evtitle').value; changeHome({ add_event: { title: draft.title, who: draft.who, date: draft.date, end_date: draft.end || null, time: draft.h == null ? null : Wall.two(draft.h) + ':' + Wall.two(draft.m) } }).then(function (r) { closeSheet(); toast(/^wall-g:/.test(r.made.id) ? 'It is on the wall and in Google Calendar' : 'It is on the wall', function () { DO.dropevent(r.made.id); }); }, function (e) { toast(why(e)); }); },
    dropevent: function (id) { changeHome({ remove_event: id }).then(function () { closeSheet(); toast('Removed'); }, function () { toast('That did not save.'); }); },
    wifi: function () { openApp('com.android.settings'); }, recheck: function () { toast('Checking the calendars'); fetchHome().then(function () { toast(online.home ? 'Calendars checked' : 'The wall cannot reach its computer'); }); }, 
    // The kiosk app opens this page from memory, where a plain reload comes back blank.
    reload: function () { if (window.Greg && location.protocol === 'file:') location.replace('file:///sdcard/dashboard.html'); else location.reload(); },
    greg: function () { try { if (window.gregWake) window.gregWake(view); } catch (e) {} toast('Go ahead. Greg is listening.'); }
  };
  var X = {}; // more.js adds its own buttons
  document.addEventListener('click', function (e) {
    stir();
    if (e.target.id === 'sheet') return closeSheet();
    var t = e.target.closest('[data-go],[data-do],[data-item],[data-step],[data-extra],[data-day],[data-app],[data-play],[data-look-pick],[data-set],[data-quick],[data-ev],[data-note],[data-beast],[data-shape],[data-x]');
    if (!t) { var b = view === 'home' && !sheetFn && $('photo').getBoundingClientRect(); if (b && e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) rest(); return; }
    var d = t.dataset, a;
    if (d.x) { a = d.x.split(':'); X[a[0]](a.slice(1).join(':'), t); }
    else if (d.go) go(d.go);
    else if (d.do) { a = d.do.split(':'); DO[a[0]](a.slice(1).join(':')); }
    else if (d.item) { a = d.item.split(':'); var it = find(a[0], a[1]); if (it) { it.checked = !it.checked; draw(); change1(a[0], it.id, { checked: it.checked }); } }
    else if (d.step) { if (toggleKid('step', kid.done, d.step)) { tone(660, 0, 0.3); tone(880, 0.12, 0.5); } }
    else if (d.extra) { if (toggleKid('job', kid.earned, d.extra)) tone(880, 0, 0.5); }
    else if (d.day && t.tagName === 'BUTTON') daySheet(d.day);
    else if (d.app) openApp(d.app);
    else if (d.play) play(d.play);
    else if (d.lookPick) { set.auto = false; change('look', d.lookPick); }
    else if (d.set) { a = d.set.split('='); change(a[0], a[0] === 'frameAfter' ? +a[1] : a[1]); closeSheet(); }
    else if (d.quick) { a = d.quick.split(':'); addTo(a[0], a[1], a[0] === 'dinner'); if (a[0] === 'dinner') closeSheet(); else t.remove(); }
    else if (d.ev) { a = d.ev.split(':'); draft.title = $('evtitle').value; if (a[0] === 'h') draft.h = a[1] === '' ? null : +a[1]; else if (a[0] === 'm') draft.m = +a[1]; else pickDate(a[0], a[1]); redrawSheet(); }
    else if (d.note) { var n = (home.notes || []).filter(function (x) { return x.id === d.note; })[0]; if (n) sheet(function () { return sheetHead('Note') + '<p style="font-size:38px;font-weight:600;line-height:1.25">' + esc(n.text) + '</p><button class="pill" data-do="dropnote:' + esc(n.id) + '" style="margin-top:24px">Take it down</button>'; }); }
    else if (d.beast) { say(d.beast + '. ' + BEASTS[d.beast][0]); tone(d.beast === 'Cow' ? 130 : d.beast === 'Duck' ? 440 : 330, 0, 0.35); t.style.transform = 'scale(1.06)'; setTimeout(function () { t.style.transform = ''; }, 220); }
    else if (d.shape) { if (d.shape === want) { [523, 659, 784].forEach(function (f, i) { tone(f, i * 0.1, 0.5); }); say('Yes!'); if (++right % 5 === 0 && WALL.sticker) WALL.sticker(); newShapes(); setTimeout(drawShapes, 900); } else { tone(196, 0, 0.3); } }
  });
  var FORM = {}; // more.js adds its own
  DO.dropnote = function (id) { changeHome({ remove_note: id }).then(closeSheet, function () { toast('That did not save.'); }); };
  document.addEventListener('submit', function (e) {
    e.preventDefault(); var name = e.target.getAttribute('data-form'), f = e.target.querySelector('input'), v = f.value.trim(); if (!v && !FORM[name]) return;
    if (name === 'note') { changeHome({ add_note: { text: v } }).then(function () { closeSheet(); toast('The note is up'); }, function () { toast('That did not save. The wall cannot reach its computer.'); }); return; }
    if (FORM[name]) return FORM[name](e.target);
    addTo(name, v); f.value = ''; if (name === 'dinner') closeSheet();
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'bright') { set.bright = +e.target.value; save('settings', set); $('shade').style.opacity = (100 - set.bright) / 100; } });
  document.addEventListener('change', function (e) { if (/^ev(date|end)$/.test(e.target.id) && e.target.value) { draft.title = $('evtitle').value; pickDate(e.target.id.slice(2), e.target.value); redrawSheet(); } });
  document.addEventListener('pointerdown', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-key'); if (k) { tone(+k, 0, 1.1); e.target.style.filter = 'brightness(1.25)'; setTimeout(function () { e.target.style.filter = ''; }, 180); } }, { passive: true });
  // A touch on the photos, or talking to Greg, brings the wall up. The touch never
  // presses what is underneath.
  // A page that comes from Sentinel takes a new version by itself, once nobody is touching the screen.
  function freshen() {
    var mine = null;
    setInterval(function () {
      fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
        var now = r.ok && r.headers.get('Last-Modified'); if (!now) return;
        if (mine && now !== mine && Date.now() - touched > 60000 && !sheetFn) location.reload(); else mine = mine || now;
      }).catch(function () {});
    }, 60000);
  }
  function wake() {
    wokenUntil = Date.now() + 180000; resting = null; FRAME.turn++; stir(); draw();
  }
  ['night', 'frame'].forEach(function (id) { $(id).addEventListener('click', function (e) { e.stopPropagation(); wake(); }); });
  // Sentinel holds this open until someone talks to Greg, then answers at once.
  var spokenAt = -1;
  function listen() {
    ask('heard?since=' + spokenAt, 40000).then(function (r) { var fresh = spokenAt >= 0 && r.at > spokenAt; spokenAt = Math.max(spokenAt, r.at); if (fresh) wake(); listen(); }, function () { setTimeout(listen, 15000); });
  }

  // ── For the kiosk app and for Greg ────────────────────────
  window.gregBack = function () { if ($('gregDisplay').classList.contains('open')) window.gregDisplay.close(); else if (sheetFn) closeSheet(); else { calendarOpen = false; go('home'); } };
  window.gregHome = function () { if (window.gregDisplay) window.gregDisplay.close(); closeSheet(); calendarOpen = false; go('home'); };
  window.showCard = function (id) { if (!id) window.gregHome(); };
  window.gregOpenView = function (d) {
    if (d.view === 'timer') { window.WALL.timerSaid(d.content || {}); return; }
    if (d.view === 'recipe') { wokenUntil = Date.now() + 600000; stir(); window.WALL.openRecipe(d.content || {}); return; }
    if (d.view === 'grocery' && window.WALL.showList) { wokenUntil = Date.now() + 120000; window.WALL.showList(d.content || {}); return; }
    var v = { grocery: 'household', calendar: 'plan', media: 'entertainment', spotify: 'entertainment', suggestion: 'home', weather: 'home', commute: 'home' }[d.view] || 'home';
    go(v); wokenUntil = Date.now() + 120000;
    if (d.view === 'calendar') fetchHome();
  };
  if (window.__still) window.__nextPic = turnTo;
  window.wallTest = { wake: wake, idle: function (min) { touched = Date.now() - min * 60000; draw(); }, photos: function (list) { shots = list; shot = -1; trail = []; where = -1; draw(); }, showing: function () { return trail[where]; }, next: turnTo, set: function (o) { if (o.home) home = o.home; if (o.lists) lists = o.lists; if (o.kid) kid = o.kid; if (o.wx) wx = o.wx; if (o.settings) Object.assign(set, o.settings); if (o.recipes) recipes = o.recipes; if (o.shows) shows = o.shows; draw(); }, go: go };
  // What more.js builds on.
  window.WALL = { fetchRecipes: fetchRecipes, HOME: HOME, $: $, all: all, esc: esc, put: put, ic: ic, dot: dot, load: load, save: save, get: get, ask: ask, act: act, why: why, T: T, set: set, WHO: WHO, PAGES: PAGES, TITLES: TITLES, DO: DO, X: X, FORM: FORM, OPEN: OPEN, PLAY: PLAY, BEASTS: BEASTS, beast: beast,
    sheet: sheet, sheetHead: sheetHead, redrawSheet: redrawSheet, closeSheet: closeSheet, toast: toast, draw: draw, go: go, addTo: addTo, tone: tone, say: say, bridge: bridge, openApp: openApp, changeHome: changeHome, fetchHouse: fetchHouse,
    stay: stay, busy: busy, month: function (on) { if (on !== undefined) { monthOpen = on; draw(); } return monthOpen; }, skyLine: skyLine, dayRows: dayRows, events: events, home: function () { return home; }, kid: function () { return kid; }, recipes: function () { return recipes; }, shows: function () { return shows; }, lists: function () { return lists; }, view: function () { return view; } };

  put($('gear'), ic('gear', 34)); put($('back'), ic('back') + 'Home');
  if (window.__still) draw(); else setTimeout(draw, 0); // more.js is in by then
  stir();
  if (!window.__still) {
    fetchHome().then(function () { if (home.settings && ROOM) { set.names = home.settings.names || set.names; draw(); } else if (home.settings && home.settings.names !== set.names) changeHome({ settings: { names: set.names } }).catch(function () {}); }); fetchWeather(); fetchPhotos(); fetchHouse();
    // The bedroom screen loads this page from Sentinel, so a nightly reload is how it gets updates.
    if (ROOM) freshen(); if (ROOM) setTimeout(function () { location.reload(); }, new Date(Date.now() + 86400000).setHours(4, 0, 0, 0) - Date.now()); else listen(); setInterval(draw, 5000); setInterval(fetchHome, 120000); setInterval(fetchHouse, 300000); fetchRecipes(); setInterval(fetchRecipes, 1800000); setTimeout(function () { fetchHome(); fetchHouse(); fetchRecipes(); fetchWeather(); }, 45000); setInterval(fetchWeather, 1200000); shots = load('album', []); nextShot(); setInterval(fetchPhotos, 3600000); setInterval(nextShot, 25000);
    setInterval(function () { if (view === 'household') fetchHouse(); if (bridge('resetDim')) Greg.resetDim(); }, 30000);
    window.addEventListener('online', function () { fetchHome(); fetchHouse(); fetchWeather(); fetchPhotos(); });
  }
})();
