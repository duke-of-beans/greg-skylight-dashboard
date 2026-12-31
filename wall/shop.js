// Shopping: one list per store, what each thing looks like, and adding (David, 2026-12-29).
// Three groups from GTIA (Gregore-private docs/ux-graph/shopping_page_gtia.py): the lists, the
// thing itself, adding. Aisles are for the printed sheet. The server half is surface/wall_shopping.py.
(function () {
  var W = window.WALL, ic = W.ic, esc = W.esc, X = W.X, PAGES = W.PAGES, FORM = W.FORM, $ = W.$;
  var ANY = 'Any Store', data = W.load('shop', { items: [], stores: [ANY], out: [], usual: [], lately: [], looks: null });
  var looks = {}, looksAt = null, store = ANY, openId = null, kind = 0, back = null, trouble = '', printing = false, kept = 0;

  // ── Reading ───────────────────────────────────────────────
  function fetchShop() {
    return W.ask('shopping', 20000).then(function (d) {
      data = d; W.save('shop', d); if (data.stores.indexOf(store) < 0) store = ANY;
      if (back && data.out.indexOf(back.store) < 0) back = null;
      if (d.looks !== looksAt) W.ask('pictures', 30000).then(function (r) { looks = r.pictures; looksAt = d.looks; W.draw(); }, function () {});
      W.draw(); return d;
    }).catch(function () {});
  }
  function failed(e) { W.toast(W.why(e)); fetchShop(); }
  function at(i) { return i.store || ANY; }
  function here(s) { return data.items.filter(function (i) { return at(i) === s; }); }
  function item(id) { return data.items.filter(function (i) { return i.id === id; })[0]; }
  function pics(i) { return (i.product_id && looks[i.product_id]) || []; }
  function src(p) { return 'data:image/jpeg;base64,' + p.jpeg; }
  function out(s) { return data.out.indexOf(s) > -1; }
  var BY_NAME = [[/milk|creamer/, 'milk'], [/egg/, 'egg'], [/towel|paper|tissue/, 'roll'], [/sheet|pillow|blanket/, 'bed'], [/coffee|k-?cup|\btea\b/, 'cup'], [/taco|ice cream|frozen/, 'snow']];
  var BY_AISLE = { Produce: 'apple', Dairy: 'milk', Deli: 'meat', Meat: 'meat', Frozen: 'snow', Pantry: 'jar', Condiments: 'jar', Bakery: 'loaf', Breakfast: 'bowl', Snacks: 'cookie', Drinks: 'cup', Health: 'pill', Pets: 'paw', Household: 'house', Baby: 'star' };
  function glyph(i) { var n = i.text.toLowerCase(), g = BY_NAME.filter(function (b) { return b[0].test(n); })[0]; return g ? g[1] : BY_AISLE[i.category] || 'basket'; }
  function face(i, size) { var p = pics(i)[0]; return '<span class="face">' + (p ? '<img alt="" src="' + src(p) + '">' : ic(glyph(i), size || 34)) + '</span>'; }
  function name(i) { return esc(i.text) + (i.quantity && i.quantity !== '1' ? ' ×' + esc(i.quantity) : ''); }
  // The ones with something to get come first, so a long row of stores still opens on what matters.
  function inOrder() { return [ANY].concat([1, 0].reduce(function (all, some) { return all.concat(data.stores.slice(1).filter(function (s) { return !!here(s).length === !!some; })); }, [])); }
  function storeIcon(s, n) { return ic(s === ANY ? 'basket' : 'shop', n || 30); }

  // ── The stores: on this page and on Household ─────────────
  function card(s, n) {
    var left = here(s).filter(function (i) { return !i.checked; });
    return '<button class="store' + (n.on ? ' on' : '') + (n.tight ? ' tight' : '') + '" data-x="store:' + data.stores.indexOf(s) + '"' + (n.on === undefined ? '' : ' aria-pressed="' + n.on + '"') + '><span class="top">' + storeIcon(s) + '<span class="clip">' + esc(s) + '</span><b>' + left.length + '</b></span><span class="sub ' + (n.tight ? 'clip' : 'clip2') + '">'
      + (out(s) ? 'Sheet is out. ' : '') + (left.map(function (i) { return esc(i.text); }).join(', ') || 'Nothing needed') + '</span></button>';
  }
  W.HOME.shopping = function () { return '<div class="scroll stores" style="height:432px;margin-top:10px">' + inOrder().map(function (s) { return card(s, { tight: data.stores.length > 3 }); }).join('') + '</div><button class="pill" style="width:100%;margin-top:12px" data-go="adding">' + ic('plus') + 'Add something</button>'; };
  X.store = function (n) { store = data.stores[+n] || ANY; openId = null; kind = 0; kept = 0; trouble = ''; if (back && back.store !== store) back = null; W.go('shopping'); };

  W.store = function (s) { if (s && s !== store) { store = data.stores.indexOf(s) < 0 ? ANY : s; openId = null; kind = 0; kept = 0; trouble = ''; back = null; } return store; };
  W.stores = function () { return inOrder().map(function (s) { return { name: s, at: data.stores.indexOf(s), left: here(s).length }; }); };

  // What Greg opens after "add bacon to the list": the store it went to, with it on show.
  W.showList = function (c) { var i = (c.items || [])[0]; if (i) { store = i.store || ANY; openId = i.id; kind = 0; } if (c.list_id && !/^a4f1107c/.test(c.list_id)) return; W.go('shopping'); };

  // ── Shopping ──────────────────────────────────────────────
  W.TITLES.shopping = 'Shopping'; W.TITLES.adding = 'Add something';
  // The chosen store is never out of sight.
  function showStore() {
    var box = $('rail'), on = box && box.querySelector('.on'); if (!on) return;
    var top = on.offsetTop; if (top < box.scrollTop || top + on.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = Math.max(0, top - 40);
  }
  PAGES.shopping = function () {
    var going = back && back.store === store, list = here(store).filter(function (i) { return !going || i.trip_id; }), it = list.filter(function (i) { return i.id === openId; })[0] || list[0];
    var ticked = list.filter(function (i) { return i.checked; }).length, got = going ? list.filter(function (i) { return !back.missed[i.id]; }).length : 0;
    setTimeout(function () { var l = $('shoplist'); if (l) l.scrollTop = kept; showStore(); }, 0);
    var main, second = '';
    function soft(x, t) { return '<button class="soft" style="height:68px" data-x="' + x + '">' + t + '</button>'; }
    if (going) { main = ['shopdone', 'check', got === list.length ? 'Got everything' : 'Got ' + got + ', keep ' + (list.length - got)]; second = soft('shopnot', 'Not yet'); }
    else if (out(store) && list.length) { main = ['shopback', 'bag', 'We\'re back']; second = soft('shopprint', printing ? 'Printing' : 'Print again'); }
    else if (ticked) { main = ['shopgot', 'check', ticked === 1 ? 'Bought it' : 'Bought these ' + ticked]; second = soft('shopprint', printing ? 'Printing' : 'Print'); }
    else if (list.length) main = ['shopprint', 'printer', printing ? 'Printing' : 'Print ' + esc(store)];
    else if (store !== ANY) second = '<button class="soft" style="height:68px;flex:1;justify-content:center" data-x="storegone">' + ic('x', 24) + 'Remove this store</button>';
    return '<div class="shop"><div class="rail"><div class="scroll stores" id="rail" style="flex:1;min-height:0">' + inOrder().map(function (s) { return card(s, { on: s === store, tight: data.stores.length > 3 }); }).join('') + '</div><button class="soft" style="width:100%;justify-content:center;flex:none" data-x="newstore">' + ic('plus', 24) + 'Another store</button>'
      + '<button class="pill" style="flex:none" data-go="adding">' + ic('plus') + 'Add something</button></div>'
      + '<div class="mid"><h2>' + (going ? 'Tap anything you didn\'t get' : out(store) && list.length ? 'The ' + esc(store) + ' sheet is out' : store === ANY ? 'Get these anywhere' : 'Get these at ' + esc(store)) + '</h2><div class="scroll" id="shoplist">'
      + (list.map(function (i) {
        var on = going ? !back.missed[i.id] : i.checked;
        return '<div class="thing' + (i === it ? ' open' : '') + (on ? ' off' : '') + '"><button class="tick" data-x="shoptick:' + i.id + '" aria-label="' + (on ? 'Put back ' : 'Got ') + esc(i.text) + '"><span class="box">' + (on ? ic('check', 26) : '') + '</span></button><button class="what" data-x="shoplook:' + i.id + '">' + face(i) + '<span style="min-width:0"><span class="nm">' + name(i) + '</span>' + (i.note ? '<span class="sub clip">' + esc(i.note) + '</span>' : '') + '</span></button></div>';
      }).join('') || '<div class="empty">Nothing to get' + (store === ANY ? '.' : ' at ' + esc(store) + '.') + '</div>') + '</div>'
      + (trouble ? '<p class="warn" role="status">' + ic('alert') + esc(trouble) + '</p>' : '')
      + '<div style="display:flex;gap:14px;margin-top:14px">' + (main ? '<button class="pill greg" style="flex:1" data-x="' + main[0] + '">' + ic(main[1]) + '<span class="clip">' + main[2] + '</span></button>' : '') + second + '</div></div>'
      + '<div class="panel about">' + about(it) + '</div></div>';
  };
  function about(i) {
    if (!i) return '<div class="big">' + ic(store === ANY ? 'basket' : 'shop', 140) + '</div><h2>All done here</h2><p>What you add for ' + (store === ANY ? 'any store' : esc(store)) + ' shows up on this list.</p>';
    var p = pics(i), k = p[Math.min(kind, p.length - 1)];
    return '<div class="big">' + (k ? '<img alt="' + esc(i.text) + '" src="' + src(k) + '">' : ic(glyph(i), 130)) + '</div>'
      + (p.length > 1 ? '<div style="display:flex;gap:10px;justify-content:center;margin:10px 0 2px">' + p.map(function (q, n) { return '<button class="kind' + (q === k ? ' on' : '') + '" data-x="shopkind:' + n + '" aria-label="' + esc(q.caption || 'Picture ' + (n + 1)) + '"><img alt="" src="' + src(q) + '"></button>'; }).join('') + '</div>' : '')
      + (p.length ? '' : '<button class="soft" style="width:100%;justify-content:center" data-x="looklike:' + i.id + '">' + ic('camera', 24) + 'Add a picture</button>')
      + '<h2 class="clip2">' + name(i) + '</h2><p class="clip3">' + esc([i.note, p.length > 1 && k.caption && 'This one: ' + k.caption].filter(Boolean).join('. ') || (at(i) === ANY ? 'Any brand, any store' : 'From ' + at(i))) + '</p>'
      + '<div style="display:flex;gap:10px;margin-top:16px"><button class="soft" style="flex:1;justify-content:center" data-x="shopedit:' + i.id + '">' + ic('pencil', 24) + 'Change</button><button class="soft" style="flex:1;justify-content:center" data-x="shopoff:' + i.id + '">' + ic('x', 24) + 'Take off</button></div>';
  }
  document.addEventListener('scroll', function (e) { if (e.target.id === 'shoplist') kept = e.target.scrollTop; }, true);
  X.shoplook = function (id) { openId = id; kind = 0; W.draw(); };
  X.shopkind = function (n) { kind = +n; W.draw(); };
  X.shoptick = function (id) {
    var i = item(id); if (!i) return; openId = id; kind = 0;
    if (back && back.store === store) { if (back.missed[id]) delete back.missed[id]; else back.missed[id] = 1; return W.draw(); }
    i.checked = !i.checked; W.draw(); set([id], { checked: i.checked }).catch(failed);
  };
  function set(ids, body) { return W.act('list_set', Object.assign({ list: 'shopping', ids: ids }, body)).then(fetchShop); }
  X.shopoff = function (id) { var i = item(id); if (!i) return; data.items.splice(data.items.indexOf(i), 1); openId = null; W.draw(); set([id], { removed: true }).then(function () { W.toast(i.text + ' is off the list', function () { set([id], { removed: false }).catch(failed); }); }, failed); };
  function bought(ids, more) { W.toast((ids.length ? ids.length + ' bought' : 'Nothing bought') + (more || ''), ids.length ? function () { set(ids, { bought: false }).catch(failed); } : null); }
  X.shopgot = function () { var ids = here(store).filter(function (i) { return i.checked; }).map(function (i) { return i.id; }); set(ids, { bought: true, checked: false }).then(function () { bought(ids); }, failed); };
  X.shopprint = function () {
    if (printing) return; printing = true; trouble = ''; W.draw(); var s = store;
    W.act('shop_print', { store: s }, 60000).then(function (r) { printing = false; if (s === store) trouble = r.trouble || ''; if (!r.trouble) W.toast('The ' + s + ' list is printing'); return fetchShop(); }, function (e) { printing = false; trouble = W.why(e); W.draw(); });
  };
  X.shopback = function () { back = { store: store, missed: {} }; trouble = ''; W.draw(); };
  X.shopnot = function () { back = null; W.draw(); };
  X.shopdone = function () { var b = back, k = Object.keys(b.missed).length; W.act('shop_back', { store: b.store, missed: Object.keys(b.missed) }).then(function (r) { back = null; openId = null; return fetchShop().then(function () { bought(r.bought, k ? ', ' + k + ' kept for next time' : ''); }); }, failed); };

  // ── Stores: as many as they like ──────────────────────────
  var KNOWN = ['Walmart', 'Target', 'Vons', 'Ralphs', 'Albertsons', 'Sprouts', 'Smart & Final', 'Aldi', 'Whole Foods', 'Sam\'s Club', 'CVS', 'Home Depot'];
  var forItem = null; // a thing waiting to move to the store being added
  X.newstore = function (id) {
    forItem = id || null;
    W.sheet(function () { return W.sheetHead('Another store') + '<form data-form="store" style="display:flex;gap:14px"><input class="field" autocomplete="off" maxlength="40" aria-label="Which store" placeholder="Which store?"><button class="pill greg" type="submit">Add</button></form><div class="chips" style="margin-top:20px">' + KNOWN.filter(function (k) { return data.stores.indexOf(k) < 0; }).map(function (k) { return '<button class="soft" data-x="addstore:' + esc(k) + '">' + ic('shop', 24) + esc(k) + '</button>'; }).join('') + '</div>'; });
  };
  X.addstore = function (n) {
    var id = forItem; W.closeSheet();
    W.act('store_add', { name: n }).then(function (r) { store = r.name; if (data.stores.indexOf(store) < 0) data.stores.push(store); openId = id; return id ? W.act('shop_change', { id: id, store: store }) : null; }).then(function () { return fetchShop(); }).then(function () { W.toast(id ? 'Moved to ' + store : store + ' has its own list now'); }, failed);
  };
  FORM.store = function (f) { var v = f.querySelector('input').value.trim(); if (v) X.addstore(v); };
  X.storegone = function () { var s = store; W.act('store_remove', { name: s }).then(function () { store = ANY; return fetchShop(); }).then(function () { W.toast(s + ' is gone', function () { X.addstore(s); }); }, failed); };

  // ── Changing a thing ──────────────────────────────────────
  var edit = null;
  function keepNote() { var f = $('shopnote'); if (edit && f) edit.note = f.value; }
  X.shopedit = function (id) {
    var i = item(id); if (!i) return; edit = { id: id, note: i.note || '', store: at(i) };
    W.sheet(function () {
      return W.sheetHead(esc(i.text)) + '<form data-form="shopedit"><input class="field" id="shopnote" autocomplete="off" maxlength="120" aria-label="Which kind" placeholder="Which kind? Brand, flavor, size" value="' + esc(edit.note) + '"><h2 style="margin:20px 0 10px">Get it at</h2><div class="chips">'
        + data.stores.map(function (s, n) { return '<button type="button" class="soft' + (s === edit.store ? ' on' : '') + '" aria-pressed="' + (s === edit.store) + '" data-x="editstore:' + n + '">' + storeIcon(s, 24) + esc(s) + '</button>'; }).join('') + '<button type="button" class="soft" data-x="newstore:' + id + '">' + ic('plus', 24) + 'Another store</button></div>'
        + '<div style="display:flex;gap:14px;margin-top:26px"><button class="pill greg" type="submit" style="flex:1">Save</button><button type="button" class="pill" style="flex:1" data-x="looklike:' + id + '">' + ic('camera') + (pics(i).length ? 'Change the picture' : 'Add a picture') + '</button></div><p style="margin-top:14px;font-size:20px;color:var(--tx2)">Greg remembers this for next time.</p></form>';
    });
  };
  X.editstore = function (n) { keepNote(); edit.store = data.stores[+n]; W.redrawSheet(); };
  FORM.shopedit = function () { keepNote(); var e = edit; W.act('shop_change', { id: e.id, note: e.note, store: e.store }).then(function () { W.closeSheet(); store = e.store; openId = e.id; return fetchShop(); }).then(function () { W.toast('Greg will remember that'); }, failed); };

  // ── What it looks like: look it up, or a phone's camera ───
  var look = null, waiting = null;
  function pictureSheet() {
    var l = look, n = l.picks.length;
    return W.sheetHead('What does it look like?') + '<div style="display:flex;gap:26px"><div style="flex:1;min-width:0"><form data-form="looklike" style="display:flex;gap:12px"><input class="field" id="lookfor" autocomplete="off" maxlength="60" aria-label="Look for" value="' + esc(l.text) + '"><button class="soft" type="submit" style="height:68px">Look again</button></form>'
      + (l.found ? '<div class="looks">' + l.found.map(function (p, k) { var on = l.picks.indexOf(k) > -1; return '<button class="card' + (on ? ' done' : '') + '" aria-pressed="' + on + '" data-x="lookpick:' + k + '"><img alt="" src="' + src(p) + '"><span class="clip">' + esc(p.caption) + '</span></button>'; }).join('') + '</div>' : '<div class="empty" style="height:372px" role="status">' + esc(l.says) + '</div>')
      + '<button class="pill greg" style="width:100%;margin-top:14px;' + (n ? '' : 'opacity:.5') + '" data-x="lookuse"' + (n ? '' : ' disabled') + '>' + (n > 1 ? 'Use these ' + n : n ? 'Use this one' : 'Tap the right one') + '</button></div>'
      + '<div style="width:236px;flex:none;text-align:center"><h2>Or take a photo</h2><div class="code">' + (l.svg || '') + '</div><p style="font-size:21px;line-height:1.3;color:var(--tx2)">Point your phone\'s camera here. It needs the house Wi-Fi.</p>' + (pics(item(l.id) || {}).length ? '<button class="soft" style="margin-top:14px;width:100%;justify-content:center" data-x="lookoff">No picture</button>' : '') + '</div></div>';
  }
  function hunt() {
    var l = look; l.found = null; l.picks = []; l.says = 'Looking'; W.redrawSheet();
    W.act('picture_find', { id: l.id, text: l.text }, 60000).then(function (p) { l.found = p; }, function (e) { l.says = W.why(e); }).then(function () { if (look === l) { keepWords(); W.redrawSheet(); } });
  }
  function keepWords() { var f = $('lookfor'); if (look && f) look.text = f.value; }
  X.looklike = function (id) {
    var i = item(id); if (!i) return; openId = id; look = { id: id, text: i.text, found: null, picks: [], says: 'Looking', svg: '' }; var l = look;
    W.sheet(pictureSheet); if (document.activeElement) document.activeElement.blur(); hunt();
    W.act('phone_code', { id: id }).then(function (r) {
      l.svg = r.svg; if (look === l) { keepWords(); W.redrawSheet(); }
      clearInterval(waiting); waiting = setInterval(function () {
        if (look !== l || !$('lookfor') || !$('sheet').classList.contains('on')) { clearInterval(waiting); return; }
        W.act('phone_done', { code: r.code }).then(function (d) { if (d.done && look === l) { clearInterval(waiting); shown(); } }, function () {});
      }, 3000);
    }, function () {});
  };
  function shown() { look = null; kind = 0; W.closeSheet(); fetchShop().then(function () { W.toast('Greg knows what it looks like now'); }); }
  FORM.looklike = function () { keepWords(); hunt(); };
  X.lookpick = function (k) { keepWords(); var at = look.picks.indexOf(+k); if (at > -1) look.picks.splice(at, 1); else if (look.picks.length < 3) look.picks.push(+k); W.redrawSheet(); };
  X.lookuse = function () { W.act('picture_set', { id: look.id, picks: look.picks }).then(shown, function (e) { W.toast(W.why(e)); }); };
  X.lookoff = function () { W.act('picture_set', { id: look.id, picks: [] }).then(function () { look = null; W.closeSheet(); return fetchShop(); }, failed); };

  // ── Adding ────────────────────────────────────────────────
  function listed(t) { var n = t.toLowerCase(); return data.items.filter(function (i) { return i.text.toLowerCase() === n; })[0]; }
  function add(text) {
    return W.act('list_add', { list: 'shopping', text: text }).then(function (rows) {
      var ids = rows.map(function (r) { return r.id; }); store = rows[0].store || ANY; openId = ids[0];
      return fetchShop().then(function () { W.toast(rows[0].text + ' is on the ' + (rows[0].store || ANY) + ' list', function () { set(ids, { removed: true }).catch(failed); }); });
    }).catch(failed);
  }
  PAGES.adding = function () {
    function tiles(from) { return from.map(function (t) { var i = listed(t.text); return '<button class="card usual' + (i ? ' done' : '') + '" aria-pressed="' + !!i + '" data-x="quickadd:' + esc(t.text) + '">' + face(t) + '<span style="min-width:0;flex:1"><span class="clip" style="display:block">' + esc(t.text) + '</span><small class="clip">' + (i ? 'On ' + esc(at(i)) : esc(t.store || ANY)) + '</small></span>' + (i ? ic('check', 28, 'color:var(--kidstx)') : '') + '</button>'; }).join(''); }
    return '<section style="position:absolute;left:44px;right:44px;top:104px"><form data-form="shopadd" style="display:flex;gap:14px"><input class="field" id="shopadd" autocomplete="off" maxlength="80" aria-label="What do we need" placeholder="What do we need? Bacon, or bacon from Costco"><button class="pill greg" type="submit">Add</button></form>'
      + '<h2 class="kindof">' + ic('star') + 'Usual</h2><div class="usuals">' + tiles(data.usual) + '</div>' + (data.lately.length ? '<h2 class="kindof">' + ic('clock') + 'Bought lately</h2><div class="usuals">' + tiles(data.lately) + '</div>' : '') + '</section>'
      + '<button class="pill" style="position:absolute;right:44px;bottom:20px;padding:0 44px" data-go="shopping">Done</button>';
  };
  X.quickadd = function (t) { var i = listed(t); if (i) set([i.id], { removed: true }).catch(failed); else add(t); };
  FORM.shopadd = function (f) { var b = f.querySelector('input'), v = b.value.trim(); if (!v) return; b.value = ''; add(v); };

  W.OPEN.shopping = W.OPEN.adding = W.OPEN.household = fetchShop;
  if (!window.__still) { fetchShop(); setInterval(fetchShop, 300000); setInterval(function () { if (/^(shopping|adding|household)$/.test(W.view())) fetchShop(); }, 30000); }
  window.shopTest = { put: function (d, l, s) { data = d; looks = l || {}; store = s || ANY; W.draw(); } };
})();
