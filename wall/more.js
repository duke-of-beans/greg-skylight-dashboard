// The wall's other rooms: the day, the cookbook, music, the TV, points, Ask Greg,
// and Lilly's songs and stories. Each registers itself with wall.js through WALL.
(function () {
  var W = window.WALL, $ = W.$, ic = W.ic, esc = W.esc, X = W.X, DO = W.DO, PAGES = W.PAGES, TITLES = W.TITLES;
  // Greg's own voice, from Sentinel; the tablet's if that is not there.
  var voice = null;
  function hush() { if (voice) { voice.pause(); voice = null; } }
  function gregSays(text) {
    hush();
    return fetch(W.set.sentinel + '/v1/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: text }) }).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      return new Promise(function (done) { voice = new Audio(URL.createObjectURL(b)); voice.onended = voice.onerror = voice.onpause = function () { done(); }; voice.play().catch(function () { W.say(text); done(); }); });
    }).catch(function () { W.say(text); });
  }

  // ── The day ───────────────────────────────────────────────
  var dayShown = null;
  W.OPEN.day = function () { dayShown = null; W.draw(); };
  X.day = function (d) { dayShown = +d; W.draw(); };
  W.dayShown = function (now) { return dayShown == null ? (now.getHours() >= 17 ? 1 : 0) : dayShown; };
  PAGES.day = function (now) {
    var d = W.dayShown(now), s = W.skyLine(d), notes = W.home().notes || [], counts = Wall.countdowns(W.events(), now, 45).slice(0, 3);
    var dinner = d ? null : W.lists().dinner.filter(function (x) { return Wall.dayKey(new Date(x.created_at)) === Wall.dayKey(now); }).pop();
    TITLES.day = d ? 'Tomorrow' : now.getHours() < 11 ? 'This morning' : 'Today'; $('title').textContent = TITLES.day;
    return '<section style="position:absolute;left:44px;top:112px;width:400px"><div style="display:flex;gap:10px"><button class="soft' + (d ? '' : ' on') + '" data-x="day:0">Today</button><button class="soft' + (d ? ' on' : '') + '" data-x="day:1">Tomorrow</button></div>'
      + '<div class="panel" style="margin-top:18px;padding:22px 26px">' + (s ? '<div style="display:flex;align-items:center;gap:22px">' + ic(s.w.icon, 84, 'color:var(--dadtx)') + '<div><div style="font-size:64px;font-weight:600;line-height:1;letter-spacing:-.03em">' + s.w.hi + '°</div><div style="font-size:24px;color:var(--tx2);margin-top:4px">Low of ' + s.w.lo + '°</div></div></div><p style="font-size:26px;margin-top:14px">' + s.w.word.charAt(0).toUpperCase() + s.w.word.slice(1) + (s.w.rain >= 50 ? '. Take a jacket, rain is likely.' : s.w.rain >= 25 ? '. It might rain.' : s.w.hi < 60 ? '. Cool, so take a jacket.' : s.w.hi > 90 ? '. Hot, so keep water with you.' : '.') + '</p>' : '<p>Waiting for the weather.</p>') + '</div>'
      + (counts.length ? '<h2 style="margin-top:22px">Coming up</h2>' + counts.map(function (c) { return '<div class="lrow" style="font-size:25px">' + ic('star', 26, 'color:var(--gregtx)') + '<span class="clip" style="font-weight:500">' + esc(c.title) + '</span><span class="who">' + (c.days ? c.days === 1 ? 'tomorrow' : 'in ' + c.days + ' days' : 'today!') + '</span></div>'; }).join('') : '') + '</section>'
      + '<section style="position:absolute;left:492px;top:112px;width:744px"><h1 style="font-size:36px;font-weight:600;line-height:52px">' + Wall.DAYS[Wall.addDays(now, d).getDay()] + ', ' + Wall.monthDay(Wall.addDays(now, d)) + '</h1><div style="margin-top:14px" class="roomy">' + W.dayRows(d, now, dinner || notes.length ? 5 : 7) + '</div>'
      + (dinner ? '<div class="lrow" style="border:0;font-size:28px">' + ic('pot', 32, 'color:var(--dadtx)') + 'Dinner tonight is ' + esc(dinner.text) + '</div>' : '')
      + notes.slice(-2).map(function (n) { return '<button class="panel" data-note="' + esc(n.id) + '" style="width:100%;display:flex;gap:16px;align-items:center;margin-top:12px">' + ic('note') + '<span class="clip2" style="font-weight:600">' + esc(n.text) + '</span></button>'; }).join('') + '</section>';
  };

  // ── Cookbook ──────────────────────────────────────────────
  // David's own recipes. Finding one takes a word typed, a kind tapped, or "Greg, show me the brisket recipe".
  TITLES.cookbook = 'Recipes';
  var ideas = null, ideaAsk = { have: '', feel: '' }, busy = '', find = { text: '', kind: '' };
  var KIND = [['Dinner', 'pot'], ['Sides', 'bowl'], ['Sauces and rubs', 'drop'], ['Sweets', 'cookie'], ['Bread and dough', 'loaf'], ['Snacks', 'star'], ['Pickles', 'jar'], ['Breakfast', 'sun']];
  function glyph(k) { var f = KIND.filter(function (x) { return x[0] === k; })[0]; return f ? f[1] : 'pot'; }
  function plainText(s) { s = s.toLowerCase(); return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '') : s; }
  function fits(x) {
    if (find.kind && x.category !== find.kind) return false;
    var hay = plainText(x.name + ' ' + (x.cuisine || '') + ' ' + x.category + ' ' + x.ingredients.join(' '));
    return plainText(find.text).split(/\s+/).every(function (w) { return !w || hay.indexOf(w) > -1; });
  }
  function shown() { return W.recipes().filter(fits).sort(function (a, b) { return (b.times_made || 0) - (a.times_made || 0) || (a.name < b.name ? -1 : 1); }); }
  function cards() {
    var r = shown();
    return r.map(function (x) { return '<button class="card dish" data-x="recipe:' + x.id + '">' + ic(glyph(x.category), 34, 'color:var(--dadtx)') + '<span class="clip2">' + esc(x.name) + '</span>' + (x.cook_time && x.cook_time.length < 16 ? '<small>' + esc(x.cook_time) + '</small>' : '') + '</button>'; }).join('')
      || '<div class="empty" style="grid-column:1/-1">' + (W.recipes().length ? 'Nothing by that name. Ask Greg for ideas instead.' : 'The cookbook is on its way.') + '</div>';
  }
  W.OPEN.cookbook = function () { W.fetchRecipes(); };
  PAGES.cookbook = function () {
    var have = {}; W.recipes().forEach(function (x) { have[x.category] = 1; });
    setTimeout(function () { var b = $('dishes'); if (b) W.put(b, cards()); }, 0);
    return '<section style="position:absolute;left:44px;right:44px;top:104px;bottom:0"><div style="display:flex;gap:14px"><input class="field" id="find" type="search" autocomplete="off" maxlength="40" aria-label="Find a recipe" placeholder="Find a dish or an ingredient" style="flex:1"><button class="pill greg" data-x="ideas" style="flex:none;border-color:var(--greg);background:var(--gregbg)">' + ic('greg', 30, 'color:var(--gregtx)') + 'What could I make?</button></div>'
      + '<div class="kinds">' + KIND.filter(function (k) { return have[k[0]]; }).map(function (k) { return '<button class="soft' + (find.kind === k[0] ? ' on' : '') + '" data-x="kind:' + k[0] + '">' + ic(k[1], 24) + ({ 'Sauces and rubs': 'Sauces', 'Bread and dough': 'Bread' }[k[0]] || k[0]) + '</button>'; }).join('') + '</div><div class="scroll" id="dishes"></div></section>';
  };
  document.addEventListener('input', function (e) { if (e.target.id === 'find') { find.text = e.target.value; W.put($('dishes'), cards()); $('dishes').scrollTop = 0; } });
  X.kind = function (k) { find.kind = find.kind === k ? '' : k; W.draw(); keepText(); };
  function keepText() { var f = $('find'); if (f) f.value = find.text; }
  // What Greg opens by voice: one dish, or the cookbook narrowed to what was asked.
  W.openRecipe = function (c) {
    find = { text: c.find || '', kind: '' };
    W.go('cookbook'); keepText();
    if (c.id) W.fetchRecipes().then(function () { X.recipe(c.id); });
  };
  X.ideas = function () { ideas = null; W.sheet(ideaSheet); };
  function ideaSheet() {
    if (busy === 'ideas') return W.sheetHead('Greg is thinking') + '<div style="display:flex;align-items:center;gap:20px;font-size:30px;padding:40px 0">' + ic('greg', 54, 'color:var(--gregtx)') + 'Three dinners coming up. It takes about ten seconds.</div>';
    if (ideas) return W.sheetHead('How about') + ideas.map(function (r, i) { return '<button class="panel" data-x="idea:' + i + '" style="width:100%;display:flex;align-items:center;gap:20px;margin-bottom:14px">' + ic('pot', 44, 'color:var(--dadtx)') + '<span style="min-width:0"><span style="font-size:32px;font-weight:600">' + esc(r.name) + '</span><br><span style="color:var(--tx2)">' + esc(r.why) + '</span></span><span class="side" style="margin-left:auto;white-space:nowrap">' + esc(r.cook_time) + '</span></button>'; }).join('') + '<button class="soft" data-x="again">' + ic('reload', 22) + 'Other ideas</button>';
    return W.sheetHead('What could I make?') + '<form data-form="ideas"><input class="field" name="have" autocomplete="off" maxlength="300" aria-label="What is in the kitchen" placeholder="What do you have? Chicken, rice, a lemon" value="' + esc(ideaAsk.have) + '"><div class="chips" style="margin-top:18px">' + ['Quick', 'Comforting', 'Light', 'Something new', 'Soup', 'One pan'].map(function (m) { return '<button type="button" class="soft' + (ideaAsk.feel === m ? ' on' : '') + '" data-x="feel:' + m + '">' + m + '</button>'; }).join('') + '</div><button class="pill go" type="submit" style="width:100%;margin-top:22px">Ask Greg</button></form>';
  }
  X.feel = function (m) { ideaAsk.have = $('sheetin').querySelector('[name=have]').value; ideaAsk.feel = ideaAsk.feel === m ? '' : m; W.redrawSheet(); };
  W.FORM.ideas = function (f) { ideaAsk.have = f.querySelector('[name=have]').value.trim(); think(); };
  X.again = function () { think(); };
  function think() {
    if (!ideaAsk.have && !ideaAsk.feel) return W.toast('Say what you have, or pick a mood.');
    busy = 'ideas'; if (document.activeElement) document.activeElement.blur(); W.redrawSheet();
    W.act('ideas', ideaAsk, 60000).then(function (r) { busy = ''; ideas = r; W.redrawSheet(); }, function (e) { busy = ''; W.redrawSheet(); W.toast(W.why(e)); });
  }
  var dish = null, need = {};
  X.idea = function (i) { openDish(ideas[+i]); };
  X.recipe = function (id) { openDish(W.recipes().filter(function (r) { return r.id === id; })[0]); };
  function openDish(r) { if (!r) return; dish = r; need = {}; TITLES.dish = esc(r.name); W.closeSheet(); if (document.activeElement) document.activeElement.blur(); W.go('dish'); }
  W.dish = function (r) { if (r) openDish(r); return dish; }; W.finding = function () { return find.text; };
  function isPart(s) { return /:$/.test(s) && s.length < 60; }
  PAGES.dish = function () {
    if (!dish) return '';
    var n = Object.keys(need).length, k = 0;
    return '<div style="position:absolute;left:44px;right:44px;top:104px;bottom:20px;display:flex;flex-direction:column;gap:16px"><div style="flex:1;min-height:0;display:flex;gap:36px"><div class="scroll" style="width:440px;flex:none">'
      + (dish.notes ? '<p style="font-size:22px;color:var(--tx2);margin-bottom:12px">' + esc(dish.notes) + '</p>' : '')
      + dish.ingredients.map(function (t, i) { return isPart(t) ? '<h2 style="margin:16px 0 4px">' + esc(t.slice(0, -1)) + '</h2>' : '<button class="row ing' + (need[i] ? ' want' : '') + '" data-x="need:' + i + '" aria-pressed="' + !!need[i] + '"><span class="box"' + (need[i] ? ' style="background:var(--greg);border-color:var(--greg);color:#fff"' : '') + '>' + (need[i] ? ic('basket', 22) : '') + '</span><span>' + esc(t) + '</span></button>'; }).join('')
      + '</div><div class="scroll" style="flex:1;min-width:0">' + (dish.cook_time ? '<div style="display:flex;align-items:center;gap:10px;font-size:23px;color:var(--tx2);margin-bottom:8px">' + ic('clock', 26) + esc(dish.cook_time) + '</div>' : '')
      + dish.steps.map(function (t) { return isPart(t) ? '<h2 style="margin:16px 0 4px">' + esc(t.slice(0, -1)) + '</h2>' : '<p class="how"><b>' + (++k) + '</b><span>' + esc(t) + '</span></p>'; }).join('') + '</div></div>'
      + '<div style="display:flex;gap:12px;flex:none">' + (n ? '<button class="pill go" data-x="buy">' + ic('basket') + 'Put ' + n + ' on the list</button>' : '<button class="pill go" data-x="cook">' + ic('pot') + 'Cook this</button>')
      + '<button class="pill" data-x="tonight">Have this tonight</button>' + (dish.id ? '' : '<button class="pill" data-x="keep">' + ic('book') + 'Save it</button>') + (n ? '' : '<span style="align-self:center;font-size:21px;color:var(--tx2)">Tap what you need to buy</span>')
      + '<button class="pill" data-go="cookbook" style="margin-left:auto">All recipes</button>' + (dish.id ? '<button class="pill" data-x="forget">Remove</button>' : '') + '</div></div>';
  };
  X.need = function (i) { if (need[i]) delete need[i]; else need[i] = 1; W.draw(); };
  X.buy = function () { W.addTo('shopping', Object.keys(need).map(function (i) { return thing(dish.ingredients[i]); })); need = {}; W.draw(); };
  // "1/2 cup heavy cream, cold" is "heavy cream" on a shopping list.
  function thing(s) { return s.replace(/\(.*?\)/g, '').replace(/,.*$/, '').replace(/^\s*(about\s+)?[\d\/.\s-]+(to\s+[\d\/.\s]+)?/i, '').replace(/^(cups?|tbsp|tablespoons?|tsp|teaspoons?|oz|ounces?|lbs?|pounds?|g|kg|ml|quarts?|pints?|cans?|cloves?|sprigs?|pinch(es)?|dash|handful|package|bunch(es)?|sticks?)\b\.?\s*(of\s+)?/i, '').trim() || s; }
  X.tonight = function () { W.addTo('dinner', dish.name, true); W.toast(dish.name + ' tonight'); };
  X.keep = function () { W.act('recipe_save', { recipe: dish }).then(function (r) { dish = r[0]; W.draw(); W.fetchRecipes(); W.toast('Saved in your recipes'); }, function (e) { W.toast(W.why(e)); }); };
  X.forget = function () { var r = dish; W.go('cookbook'); W.act('recipe_remove', { id: r.id }).then(function () { W.fetchRecipes(); W.toast(r.name + ' removed', function () { W.act('recipe_save', { recipe: r }).then(W.fetchRecipes); }); }, function (e) { W.toast(W.why(e)); }); };

  // Cooking: one step at a time, readable from the stove.
  var at = 0;
  X.cook = function () { at = 0; window.gregDisplay.show({ kind: 'generated', title: dish.name, html: ' ', timeout_s: 0, stay: 90 }); cookStep(); };
  X.cookto = function (n) { at = +n; if (at >= dish.steps.length) { window.gregDisplay.close(); if (dish.id) W.act('recipe_made', { id: dish.id }).then(W.fetchRecipes, function () {}); W.toast('Enjoy it'); return; } cookStep(); };
  X.readit = function () { gregSays(dish.steps[at]); };
  function cookStep() {
    var t = dish.steps[at], m = Wall.stepMinutes(t), last = at === dish.steps.length - 1;
    $('gregDisplayBody').innerHTML = '<div style="height:100%;display:flex;flex-direction:column"><div style="font-size:26px;color:var(--tx2)">Step ' + (at + 1) + ' of ' + dish.steps.length + '</div><div class="big-step" style="flex:1;display:flex;align-items:center">' + esc(t) + '</div><div style="display:flex;gap:16px">' + (at ? '<button class="pill" data-x="cookto:' + (at - 1) + '" style="height:88px">' + ic('back') + 'Back</button>' : '') + (m ? '<button class="pill" data-x="timer:' + m + '" style="height:88px">' + ic('clock') + 'Start ' + m + ' min</button>' : '') + '<button class="pill" data-x="readit" style="height:88px">' + ic('greg') + 'Read it</button><button class="pill go" data-x="cookto:' + (at + 1) + '" style="height:88px;flex:1;font-size:28px">' + (last ? 'Finished' : 'Next') + '</button></div></div>';
  }
  // Timers, and reminders that have come due: both ring, neither speaks. Tap one to stop it.
  var timers = W.load('timers', []), told = W.load('reminded', []), rang = 0, RING = 120000, KEEP = 600000;
  function dueReminders(now) { return Wall.reminders(W.home().events || [], new Date(now), window.ROOM).filter(function (e) { return told.indexOf(e.id + e.start) < 0; }); }
  function addTimer(secs, name) { timers.push({ end: Date.now() + secs * 1000, name: name || '', secs: +secs }); W.save('timers', timers); tickTimers(); }
  X.timer = function (m) { addTimer(m * 60, dish ? dish.name : ''); };
  X.timeroff = function (i) { timers.splice(+i, 1); W.save('timers', timers); tickTimers(); };
  X.reminded = function (id) { told = told.concat(id).slice(-60); W.save('reminded', told); tickTimers(); };
  // Asked for aloud: CORTEX sends the timer here, and this is where it counts.
  W.timerSaid = function (c) {
    if (c.op === 'set' && c.secs > 0) { addTimer(+c.secs, c.name); return; }
    if (c.op === 'cancel') { timers = timers.filter(function (t) { return t.name.toLowerCase() !== String(c.name || '').toLowerCase() || t.secs !== +c.secs; }); W.save('timers', timers); tickTimers(); }
  };
  function tickTimers() {
    var now = Date.now(), ring = false;
    if (timers.some(function (t) { return now - t.end > KEEP; })) { timers = timers.filter(function (t) { return now - t.end <= KEEP; }); W.save('timers', timers); }
    var due = dueReminders(now);
    W.put($('kitchentimers'), due.map(function (e) {
      if (now - Wall.when(e.start) < RING) ring = true;
      return '<button data-x="reminded:' + esc(e.id + e.start) + '" class="done">' + ic('bell') + '<span class="tname">' + esc(e.title.replace(/^reminder:\s*/i, '')) + '</span>' + '</button>';
    }).join('') + timers.map(function (t, i) {
      var s = Math.max(0, Math.round((t.end - now) / 1000)), h = Math.floor(s / 3600);
      if (!s && now - t.end < RING) ring = true;
      return '<button data-x="timeroff:' + i + '" class="' + (s ? '' : 'done') + '">' + ic(s ? 'clock' : 'check') + (t.name ? '<span class="tname">' + esc(t.name) + '</span>' : '') + (s ? (h ? h + ':' + Wall.two(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + Wall.two(s % 60) : t.name ? 'done' : 'Time is up') + '</button>';
    }).join(''));
    if (ring && now - rang > 4000) { rang = now; [880, 1108, 1318].forEach(function (f, i) { W.tone(f, i * 0.18, 0.6); }); }
  }
  if (!window.__still) setInterval(tickTimers, 1000); else W.tickTimers = tickTimers;

  // ── Music ─────────────────────────────────────────────────
  TITLES.music = 'Music';
  var song = null, songErr = '';
  function fetchMusic() { if (window.__still) return; W.ask('music', 15000).then(function (m) { song = m; songErr = ''; W.draw(); }, function (e) { songErr = W.why(e); W.draw(); }); }
  W.OPEN.music = fetchMusic; if (!window.__still) setInterval(function () { if (W.view() === 'music') fetchMusic(); }, 6000);
  X.music = function (a) {
    var p = a.split('='), b = { what: p[0] };
    if (p[0] === 'pick') { b.query = p[1]; W.toast('Finding ' + p[1].toLowerCase()); }
    if (p[0] === 'volume') b.value = Math.max(0, Math.min(100, (song && song.volume != null ? song.volume : 50) + +p[1]));
    if (song) { if (p[0] === 'pause') song.playing = false; if (p[0] === 'play') song.playing = true; if (p[0] === 'volume') song.volume = b.value; W.draw(); }
    W.act('music_do', b, 40000).then(function () { setTimeout(fetchMusic, 700); }, function (e) { W.toast(W.why(e)); fetchMusic(); });
  };
  function round(size, x, icon, label) { return '<button class="round" data-x="' + x + '" aria-label="' + label + '" style="width:' + size + 'px;height:' + size + 'px">' + icon + '</button>'; }
  var skip = '<svg class="ic" viewBox="0 0 24 24" style="width:36px;height:36px"><path d="m6 6 9 6-9 6ZM18 6v12"/></svg>', back = skip.replace('viewBox', 'transform="scale(-1,1)" viewBox'), playI = '<svg class="ic" viewBox="0 0 24 24" style="width:54px;height:54px"><path d="m8 5 11 7-11 7Z"/></svg>', pauseI = playI.replace('m8 5 11 7-11 7Z', 'M8 5v14M16 5v14');
  PAGES.music = function () {
    var s = song || {}, on = s.title;
    return '<section style="position:absolute;left:44px;top:116px;width:560px"><div class="panel" style="padding:28px;display:flex;flex-direction:column;align-items:center;gap:16px;height:536px"><div style="width:236px;height:236px;border-radius:16px;background:var(--sub) center/cover;' + (s.art ? 'background-image:url(\'' + esc(s.art) + '\')' : '') + ';display:flex;align-items:center;justify-content:center">' + (s.art ? '' : ic('music', 90, 'color:var(--tx3)')) + '</div><div style="text-align:center;max-width:100%"><div class="clip" style="font-size:30px;font-weight:600">' + (on ? esc(s.title) : 'Nothing playing') + '</div><div class="clip" style="color:var(--tx2)">' + (on ? esc(s.artist) + (s.on ? ', on ' + esc(s.on) : '') : esc(songErr || 'Pick something to hear.')) + '</div></div>'
      + '<div style="display:flex;align-items:center;gap:20px">' + round(80, 'music:previous', back, 'Previous') + round(112, 'music:' + (s.playing ? 'pause' : 'play'), s.playing ? pauseI : playI, s.playing ? 'Pause' : 'Play') + round(80, 'music:next', skip, 'Next') + '</div><div style="display:flex;gap:14px"><button class="soft" data-x="music:volume=-10">Quieter</button><button class="soft" data-x="music:volume=10">Louder</button></div></div></section>'
      + '<section style="position:absolute;left:644px;top:116px;width:592px"><h2>Put something on</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:12px">' + [['Oldies', '#FBBF77'], ['Jazz', '#9CC9FB'], ['Classical', '#C4B5FD'], ['70s rock', '#FDA4AF'], ['Country', '#F9D66B'], ['Dinner music', '#7DD3C8'], ['Relaxing', '#86EFAC'], ['Kids songs', '#E9B8F0']].map(function (g) { return '<button class="toy" data-x="music:pick=' + g[0] + '" style="height:92px;background:' + g[1] + '">' + g[0] + '</button>'; }).join('') + '</div><button class="pill" data-app="com.spotify.music" style="margin-top:22px;width:100%">Open Spotify</button></section>';
  };

  // ── Shows for the kids, on the one TV they can be opened on by name ──
  X.tvopen = function (a) { var p = a.split('='); W.closeSheet(); W.act('tv_open', { app: p[0], content: p[1] || '' }, 14000).then(function () { W.toast('Putting it on ' + W.WHO.david + '\'s TV'); }, function (e) { W.toast(W.why(e)); }); };
  DO.shows = function () { W.sheet(function () { return W.sheetHead('Pick a show') + '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">' + W.shows().map(function (s) { return '<button class="card" data-x="tvopen:' + s.roku_app_id + '=' + (s.content_id || '') + '" style="height:120px;font-size:27px;font-weight:600">' + esc(s.name) + '<span style="font-size:20px;color:var(--tx2);font-weight:400">' + esc(s.app_name) + '</span></button>'; }).join('') + '</div>'; }); };

  // ── Dwight's points ───────────────────────────────────────
  DO.extras = function () { W.sheet(function () {
    var k = W.kid(), bank = k.bank || 0, today = k.day === Wall.dayKey(W.T());
    return W.sheetHead(bank + (bank === 1 ? ' point' : ' points') + ' to spend') + '<div style="display:flex;gap:30px"><div style="flex:1"><h2>Earn</h2>' + k.extras.map(function (x) { var d = today && k.earned.indexOf(x.id) > -1; return '<button class="row' + (d ? ' off' : '') + '" data-extra="' + x.id + '"><span class="box">' + (d ? ic('check', 26) : '') + '</span><span class="nm">' + esc(x.title) + '</span><span class="side kidsc" style="font-size:23px;font-weight:600">+' + (x.points || 1) + '</span></button>'; }).join('') + '</div><div style="flex:1"><h2>Spend</h2>' + (k.rewards || []).map(function (r) { var ok = bank >= r.cost; return '<button class="row" data-x="spend:' + r.id + '" style="' + (ok ? '' : 'opacity:.6') + '">' + ic('star', 28, 'color:' + (ok ? 'var(--dadtx)' : 'var(--tx3)')) + '<span>' + esc(r.title) + '</span><span class="side" style="font-size:23px;font-weight:600">' + (ok ? r.cost : r.cost - bank + ' more') + '</span></button>'; }).join('') + '</div></div>';
  }); };
  X.spend = function (id) { W.act('reward', { id: id }).then(function (r) { [523, 659, 784, 1046].forEach(function (f, i) { W.tone(f, i * 0.1, 0.5); }); W.fetchHouse(); W.toast(r.title + '!', function () { W.act('reward_undo', { key: r.key }).then(W.fetchHouse); }); if (id === 'show') DO.shows(); }, function (e) { W.toast(W.why(e)); }); };

  // ── Ask Greg ──────────────────────────────────────────────
  TITLES.askgreg = 'Ask Greg';
  var talk = [], thread = null, waiting = false;
  PAGES.askgreg = function () {
    return '<section style="position:absolute;left:44px;right:44px;top:104px;bottom:24px;display:flex;flex-direction:column;gap:16px"><div class="scroll" id="talk" style="flex:1;display:flex;flex-direction:column;gap:12px">' + '<div class="said">Hi Dwight! What do you want to talk about?</div>' + talk.map(function (m) { return '<div class="said' + (m.me ? ' me' : '') + '">' + esc(m.t) + '</div>'; }).join('') + (waiting ? '<div class="said" style="color:var(--tx2)">Greg is thinking...</div>' : '') + '</div>'
      + (talk.length ? '' : '<div class="chips">' + ['Why is the sky blue?', 'Tell me a joke', 'Ask me a riddle', 'Quiz me on animals', 'What should I build with Lego?'].map(function (q) { return '<button class="soft" data-x="askq:' + q + '">' + q + '</button>'; }).join('') + '</div>') + '</section>';
  };
  // The text box lives outside the redrawn page, so typing is never interrupted.
  var bar = document.createElement('form'); bar.setAttribute('data-form', 'ask'); bar.id = 'askbar'; bar.innerHTML = '<input class="field" autocomplete="off" maxlength="480" aria-label="Your question" placeholder="Type your question"><button class="pill go" type="submit">Ask</button>'; $('page').appendChild(bar);
  function question(q) {
    if (!q || waiting) return; talk.push({ me: 1, t: q }); waiting = true; W.draw(); down();
    W.act('ask', { question: q, thread: thread }, 60000).then(function (r) { waiting = false; thread = r.thread; talk.push({ t: r.answer }); W.draw(); down(); gregSays(r.answer); }, function (e) { waiting = false; talk.push({ t: W.why(e) }); W.draw(); down(); });
  }
  function down() { var t = $('talk'); if (t) t.scrollTop = t.scrollHeight; }
  X.askq = question; W.FORM.ask = function (f) { var i = f.querySelector('input'), q = i.value.trim(); i.value = ''; i.blur(); question(q); };
  W.OPEN.askgreg = function () { if (Date.now() - (talk.at || 0) > 600000) { talk = []; thread = null; } talk.at = Date.now(); W.draw(); };

  // ── Whose voices Greg knows. He never speaks unless spoken to, so there is nothing else to set ──
  var voices = null;
  DO.speaking = function () { W.ask('voices', 6000).then(function (v) { voices = v.names; W.redrawSheet(); }, function () { voices = []; }); W.sheet(speakSheet); };
  function speakSheet() {
    function who(id) { return voices && voices.indexOf(id) > -1; }
    return W.sheetHead('Voices Greg knows') + ['david', 'dad'].map(function (id) { return '<div class="set">' + W.dot(id) + '<span>' + W.WHO[id] + '</span><span class="r">' + (who(id) ? '<span style="color:var(--tx2)">Knows it</span>' : '') + '<button class="soft" data-x="teach:' + id + '">' + (who(id) ? 'Teach again' : 'Teach him') + '</button></span></div>'; }).join('')
      + '<p style="color:var(--tx2);font-size:22px;margin-top:16px">Greg only talks when someone talks to him.</p>';
  }
  X.teach = function (id) { W.changeHome({ teach: id }).then(function () { W.closeSheet(); W.toast('Stand in front of Greg. He will ask ' + W.WHO[id] + ' to talk.'); }, function (e) { W.toast(W.why(e)); }); };

  // ── Lilly: stickers ───────────────────────────────────────
  var stuck = W.load('stickers', { have: 0, put: [] });
  W.sticker = function () { stuck.have++; W.save('stickers', stuck); [659, 784, 988].forEach(function (f, i) { W.tone(f, i * 0.12, 0.5); }); W.toast('A new sticker!'); };
  function openPlay(title) { window.gregDisplay.show({ kind: 'generated', title: title, html: ' ', timeout_s: 0 }); return $('gregDisplayBody'); }
  var KINDS = Object.keys(W.BEASTS);
  W.PLAY.stickers = function () { openPlay('Stickers'); drawStickers(); };
  function drawStickers() {
    $('gregDisplayBody').innerHTML = '<div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;height:56px">' + (stuck.have ? ic('star', 40, 'color:#F5B92E;fill:#F5B92E') + '<b style="font-size:34px;font-weight:600">' + stuck.have + '</b><span style="color:var(--tx2)">Tap the picture to stick one on</span>' : '<span style="color:var(--tx2)">Play a song, a story or a game to win stickers</span>') + (stuck.put.length ? '<button class="soft" data-x="peel" style="margin-left:auto">Take them off</button>' : '') + '</div><div id="board" class="scene" style="height:500px;background:linear-gradient(#BFE3F7 0 62%,#A8DBA0 62%)">' + stuck.put.map(function (s) { return '<div style="position:absolute;left:' + (s.x - 65) + 'px;top:' + (s.y - 65) + 'px;transform:scale(.68) rotate(' + s.r + 'deg);transform-origin:65px 65px">' + W.beast(KINDS[s.k]) + '</div>'; }).join('') + '</div>';
    $('board').onclick = function (e) { if (!stuck.have) return; var b = $('board').getBoundingClientRect(); stuck.have--; stuck.put.push({ x: Math.round(e.clientX - b.left), y: Math.round(e.clientY - b.top), k: Math.floor(Math.random() * KINDS.length), r: Math.round(Math.random() * 30 - 15) }); W.save('stickers', stuck); W.tone(784, 0, 0.3); drawStickers(); };
  }
  X.peel = function () { stuck.have += stuck.put.length; stuck.put = []; W.save('stickers', stuck); drawStickers(); };

  // ── Lilly: matching ───────────────────────────────────────
  var deck = [], up = [], got = [];
  W.PLAY.match = function () { openPlay('Match'); deck = KINDS.slice(0, 4).concat(KINDS.slice(0, 4)).sort(function () { return Math.random() - 0.5; }); up = []; got = []; drawMatch(); };
  function drawMatch() { $('gregDisplayBody').innerHTML = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:18px">' + deck.map(function (n, i) { var open = up.indexOf(i) > -1 || got.indexOf(i) > -1; return '<button class="card" data-x="flip:' + i + '" aria-label="Card" style="height:272px;border:0;background:' + (open ? '#FDE7C7' : '#7DD3C8') + (got.indexOf(i) > -1 ? ';opacity:.55' : '') + '">' + (open ? W.beast(n) : ic('star', 80, 'color:#fff')) + '</button>'; }).join('') + '</div>'; }
  X.flip = function (i) {
    i = +i; if (up.length === 2 || up.indexOf(i) > -1 || got.indexOf(i) > -1) return; up.push(i); drawMatch(); W.tone(440, 0, 0.2); if (up.length < 2) return;
    var same = deck[up[0]] === deck[up[1]]; if (same) W.say(deck[i] + '!');
    setTimeout(function () { if (same) { got = got.concat(up); W.tone(784, 0, 0.5); } up = []; drawMatch(); if (got.length === deck.length) { W.sticker(); setTimeout(function () { if (got.length === deck.length && $('gregDisplay').classList.contains('open')) W.PLAY.match(); }, 2600); } }, same ? 700 : 1300);
  };

  // ── Lilly: songs ──────────────────────────────────────────
  // Old nursery tunes. Numbers are steps of the scale, then how many beats.
  var SONGS = [
    { name: 'Twinkle Twinkle', beast: 'Sheep', bg: '#2B3A67', tune: '1 1 5 5 6 6 5:2 4 4 3 3 2 2 1:2 5 5 4 4 3 3 2:2 5 5 4 4 3 3 2:2 1 1 5 5 6 6 5:2 4 4 3 3 2 2 1:2', words: ['Twinkle, twinkle, little star', 'how I wonder what you are', 'Up above the world so high', 'like a diamond in the sky', 'Twinkle, twinkle, little star', 'how I wonder what you are'] },
    { name: 'Row Your Boat', beast: 'Duck', bg: '#9CC9FB', tune: '1:1.5 1:1.5 1 2:.5 3:1.5 3 2:.5 3 4:.5 5:3 8:.5 8:.5 8:.5 5:.5 5:.5 5:.5 3:.5 3:.5 3:.5 1:.5 1:.5 1:.5 5 4:.5 3 2:.5 1:3', words: ['Row, row, row your boat', 'gently down the stream', 'Merrily, merrily, merrily, merrily', 'life is but a dream'] },
    { name: 'Old MacDonald', beast: 'Cow', bg: '#CDE8B5', tune: '1 1 1 -5 -6 -6 -5:2 3 3 2 2 1:3 -5 1 1 1 -5 -6 -6 -5:2 3 3 2 2 1:3', words: ['Old MacDonald had a farm', 'E-I-E-I-O', 'and on that farm he had a cow', 'E-I-E-I-O'] },
    { name: 'Mary’s Lamb', beast: 'Sheep', bg: '#F9D66B', tune: '3 2 1 2 3 3 3:2 2 2 2:2 3 5 5:2 3 2 1 2 3 3 3 3 2 2 3 2 1:3', words: ['Mary had a little lamb', 'little lamb, little lamb', 'Mary had a little lamb', 'its fleece was white as snow'] }
  ];
  var STEP = { '-5': 196, '-6': 220, 1: 261.6, 2: 293.7, 3: 329.6, 4: 349.2, 5: 392, 6: 440, 7: 493.9, 8: 523.3 }, playing = 0;
  W.PLAY.songs = function () { playing++; openPlay('Songs').innerHTML = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px">' + SONGS.map(function (s, i) { return '<button class="card" data-x="sing:' + i + '" style="height:276px;border:0;background:' + s.bg + ';color:' + (i ? '#14181D' : '#fff') + ';font-size:32px;font-weight:600">' + W.beast(s.beast) + s.name + '</button>'; }).join('') + '</div>'; };
  X.sing = function (i) {
    var s = SONGS[i], me = ++playing, notes = s.tune.split(' ').map(function (n) { var p = n.split(':'); return [STEP[p[0]], +(p[1] || 1)]; }), total = notes.reduce(function (a, n) { return a + n[1]; }, 0), t = 0, beat = 430;
    $('gregDisplayBody').innerHTML = '<div class="scene" style="height:470px;background:' + s.bg + '"><div id="singer" style="position:absolute;left:50%;bottom:60px;margin-left:-160px;transform-origin:50% 100%"><div style="transform:scale(1.68);transform-origin:0 100%">' + W.beast(s.beast) + '</div></div></div><div id="words" style="text-align:center;font-size:38px;font-weight:600;margin-top:16px;min-height:50px"></div>';
    notes.forEach(function (n) {
      var when = t; t += n[1];
      setTimeout(function () {
        if (me !== playing || !$('singer')) return;
        W.tone(n[0], 0, n[1] * beat / 1000 * 0.95); var el = $('singer'); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
        $('words').textContent = s.words[Math.min(s.words.length - 1, Math.floor(when / total * s.words.length + 0.001))];
      }, 300 + when * beat);
    });
    setTimeout(function () { if (me === playing && $('singer')) { W.sticker(); setTimeout(function () { if (me === playing && $('singer')) W.PLAY.songs(); }, 1800); } }, 700 + total * beat);
  };

  // ── Lilly: stories ────────────────────────────────────────
  // Short ones written for this wall. Greg reads; every animal answers a tap.
  var SKY = { day: 'linear-gradient(#BFE3F7 0 60%,#A8DBA0 60%)', night: 'linear-gradient(#26335C 0 62%,#3F6B57 62%)', rain: 'linear-gradient(#A9BAC8 0 60%,#8DB68A 60%)', pond: 'linear-gradient(#BFE3F7 0 52%,#6FB3DC 52%)', barn: 'linear-gradient(#C96A5B 0 64%,#E2C48A 64%)' };
  var STORIES = [
    { name: 'Duck’s Big Splash', cover: 'Duck', pages: [['pond', 'Duck', 'Duck found a pond. It was very, very quiet.'], ['pond', 'Duck Pig', 'Pig came to look. Is it cold, Duck?'], ['pond', 'Duck Pig Cow', 'Cow came too. Is it deep, Duck?'], ['pond', 'Duck', 'Duck took a big breath. One, two, three.'], ['pond', 'Duck Pig Cow', 'Splash! Now everybody is wet, and everybody is laughing.']] },
    { name: 'Goodnight, Farm', cover: 'Sheep', pages: [['night', 'Sheep', 'The moon came up. Sheep was not sleepy.'], ['night', 'Sheep Cow', 'Cow said, close your eyes, little Sheep.'], ['barn', 'Sheep Dog', 'Dog made some room in the warm straw.'], ['barn', 'Sheep Dog Cat', 'Cat curled up in the middle and purred.'], ['night', 'Sheep', 'Sheep gave one big yawn. Goodnight, farm.']] },
    { name: 'Who Has the Hat?', cover: 'Dog', pages: [['day', 'Dog', 'Dog lost his red hat. Where did it go?'], ['day', 'Dog Cat', 'Cat, do you have my hat? No, said Cat.'], ['day', 'Dog Pig', 'Pig, do you have my hat? No, said Pig.'], ['rain', 'Dog Duck', 'Down came the rain. Duck was nice and dry.'], ['rain', 'Dog Duck', 'Duck had the hat! They shared it all the way home.']] }
  ], tale = 0, page = 0;
  W.PLAY.stories = function () { hush(); openPlay('Stories').innerHTML = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px">' + STORIES.map(function (s, i) { return '<button class="card" data-x="story:' + i + '" style="height:420px;border:0;color:#14181D;background:' + ['#BFE3F7', '#C4B5FD', '#FDE7C7'][i] + ';font-size:32px;font-weight:600">' + W.beast(s.cover) + s.name + '</button>'; }).join('') + '</div>'; };
  X.story = function (i) { tale = +i; page = 0; turn(); };
  X.page = function (n) { page = +n; if (page >= STORIES[tale].pages.length) { hush(); W.sticker(); return W.PLAY.stories(); } turn(); };
  X.poke = function (n, el) { W.tone(n === 'Cow' ? 130 : n === 'Duck' ? 440 : 330, 0, 0.35); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); };
  function turn() {
    var p = STORIES[tale].pages[page], who = p[1].split(' ');
    $('gregDisplayBody').innerHTML = '<div class="scene" style="background:' + SKY[p[0]] + '">' + (p[0] === 'night' ? '<svg viewBox="0 0 100 100" style="right:70px;top:34px;width:110px;height:110px"><circle cx="50" cy="50" r="40" fill="#F9EDBE"/></svg>' : p[0] === 'rain' ? '<svg viewBox="0 0 1192 260" style="left:0;top:0;width:100%" stroke="#E6F1F8" stroke-width="5" stroke-linecap="round">' + [80, 220, 390, 540, 700, 860, 1010, 1130].map(function (x, i) { return '<path d="M' + x + ' ' + (30 + i % 3 * 50) + 'l-12 40"/>'; }).join('') + '</svg>' : p[0] === 'day' ? '<svg viewBox="0 0 100 100" style="right:70px;top:30px;width:120px;height:120px"><circle cx="50" cy="50" r="36" fill="#FFD64D"/></svg>' : '') + who.map(function (n, i) { return '<button data-x="poke:' + n + '" aria-label="' + n + '" style="bottom:34px;left:' + Math.round((i + 1) * 1192 / (who.length + 1) - 95) + 'px">' + W.beast(n) + '</button>'; }).join('') + '</div><div style="display:flex;align-items:center;gap:20px;margin-top:18px"><div style="flex:1;font-size:36px;font-weight:600;line-height:1.2">' + p[2] + '</div>' + (page ? '<button class="pill" data-x="page:' + (page - 1) + '" style="height:84px" aria-label="Page back">' + ic('back', 36) + '</button>' : '') + '<button class="pill go" data-x="page:' + (page + 1) + '" style="height:84px;font-size:28px;min-width:190px">' + (page === STORIES[tale].pages.length - 1 ? 'The end' : 'Next') + '</button></div>';
    if (!window.__still) gregSays(p[2]);
  }
  if (window.__still) W.test = { song: function (m) { song = m; W.draw(); }, ideas: function (l) { ideas = l; W.sheet(ideaSheet); }, talk: function (l) { talk = l; W.draw(); } };
  // Closing any of these stops the music and the voice.
  $('gregDisplayDismiss').addEventListener('click', function () { playing++; hush(); });
})();
