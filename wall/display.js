// Greg's display layer: what Greg puts on the wall. Kept from the first wall.
(function(){
  var overlay = document.getElementById('gregDisplay');
  var titleEl = document.getElementById('gregDisplayTitle');
  var timerEl = document.getElementById('gregDisplayTimer');
  var bodyEl  = document.getElementById('gregDisplayBody');
  var actionEl = document.getElementById('gregAction');
  var dismissEl = document.getElementById('gregDisplayDismiss');

  var closeTimer = null, countdownTick = null, modeCleanup = null;
  var current = null, closing = null, shownAt = 0;

  var ws = null, reconnectDelay = 2000;
  function connectWs(){
    var base = CFG.CORTEX_URL.replace(/^http/, 'ws');
    var url = base + '/ws?surface=skylight' + (CFG.CORTEX_KEY ? '&token=' + encodeURIComponent(CFG.CORTEX_KEY) : '');
    try { ws = new WebSocket(url); } catch(e){ scheduleReconnect(); return; }
    ws.onopen = function(){ reconnectDelay = 2000; console.log('[greg-display] WS connected'); };
    ws.onmessage = function(ev){
      var msg; try { msg = JSON.parse(ev.data); } catch(e){ return; }
      if (msg.type === 'display' && msg.data) showDisplay(msg.data);
    };
    ws.onclose = function(){ scheduleReconnect(); };
    ws.onerror = function(){ try{ ws.close(); }catch(e){} };
  }
  function scheduleReconnect(){
    setTimeout(connectWs, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 1.6, 30000);
  }
  if (!window.__still && !window.ROOM) connectWs();

  // The Greg button: tells CORTEX someone at the wall wants him, and where they are.
  window.gregWake = function(where){ if (ws && ws.readyState === 1) ws.send(JSON.stringify({type:'wake', context:{source:'skylight-ask', card:where, time:new Date().toISOString()}})); };
  // A game, or a recipe's steps, that everyone walked away from. Anything shown for a set time closes itself.
  function leftOpen(touched) { return !!current && !(current.timeout_s > 0) && Date.now() - Math.max(touched, shownAt) > (current.stay || 10) * 60000; }
  window.gregDisplay = { show: showDisplay, close: closeDisplay, action: showAction, leftOpen: leftOpen };

  var actionTimer = null;
  function showAction(text){
    actionEl.textContent = text;
    actionEl.classList.add('show');
    clearTimeout(actionTimer);
    actionTimer = setTimeout(function(){ actionEl.classList.remove('show'); }, 3800);
  }

  function showDisplay(d){
    // Action confirmations are pills, not overlays
    if (d.view === 'action') { showAction(d.title || 'Done.'); return; }

    // 'photos' / ambient = close whatever is up
    if (d.view === 'photos' || d.view === 'ambient') { closeDisplay(); return; }

    clearTimeout(closing);
    cleanupMode();
    current = d; shownAt = Date.now();
    titleEl.textContent = d.title || '';
    bodyEl.innerHTML = '';
    bodyEl.scrollTop = 0;

    if (d.kind === 'structured') {
      // Structured views live in the dashboard cards, never in the overlay.
      // (Opening the overlay here left a blank full-screen panel over the card.)
      clearInterval(countdownTick); timerEl.textContent = '';
      current = null; renderStructured(d);
      if (typeof Greg !== 'undefined' && Greg.resetDim) Greg.resetDim();
      return;
    }
    if (d.kind === 'generated')        renderGenerated(d);
    else if (d.kind === 'interactive') renderInteractive(d);

    openOverlay();
    setCloseTimer(d.timeout_s);
    if (typeof Greg !== 'undefined' && Greg.resetDim) Greg.resetDim();
  }

  function openOverlay(){
    overlay.classList.add('open');
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ overlay.classList.add('visible'); }); });
  }
  function closeDisplay(){
    clearTimeout(closeTimer); clearInterval(countdownTick);
    cleanupMode();
    overlay.classList.remove('visible');
    closing = setTimeout(function(){ overlay.classList.remove('open'); bodyEl.innerHTML=''; }, 240);
    timerEl.textContent = '';
    current = null;
  }
  function cleanupMode(){ if (modeCleanup) { try{ modeCleanup(); }catch(e){} modeCleanup = null; } }

  function setCloseTimer(s){
    clearTimeout(closeTimer); clearInterval(countdownTick);
    if (!s || s <= 0) { timerEl.textContent = ''; return; }
    var end = Date.now() + s*1000;
    var tick = function(){
      var left = Math.max(0, Math.round((end - Date.now())/1000));
      timerEl.textContent = left > 60 ? Math.ceil(left/60) + ' min' : left + 's';
    };
    tick(); countdownTick = setInterval(tick, 1000);
    closeTimer = setTimeout(closeDisplay, s*1000);
  }
  dismissEl.addEventListener('click', closeDisplay);

  // Views Greg can open are the wall's own pages (window.gregOpenView in wall.js).
  function renderStructured(d){
    overlay.classList.remove('open','visible');
    if (typeof window.gregOpenView === 'function') window.gregOpenView(d);
  }
  function renderGenerated(d){
    bodyEl.innerHTML = d.html || '<p style="color:var(--tx2)">Nothing to show.</p>';
  }

  function renderInteractive(d){
    if (d.view === 'chalkboard') modeCleanup = mountChalkboard(bodyEl);
    else if (d.view === 'timer') modeCleanup = mountTimer(bodyEl, (d.content && d.content.seconds) || 300);
    else if (d.view === 'stopwatch') modeCleanup = mountStopwatch(bodyEl);
    else bodyEl.innerHTML = '<p style="color:var(--tx2)">Unknown mode: ' + d.view + '</p>';
  }

  // Thick chalk lines on a dark green board. Touch draws. Voice can
  // also drive it through window.gregDisplay.chalk (color/clear/undo).
  function mountChalkboard(root){
    root.innerHTML =
      '<div class="chalk-wrap">' +
        '<canvas class="chalk-canvas" id="chalkCanvas"></canvas>' +
        '<div class="chalk-tools" id="chalkTools">' +
          '<div class="chalk-color sel" data-c="#F2EFE6" style="background:#F2EFE6"></div>' +
          '<div class="chalk-color" data-c="#F5D67A" style="background:#F5D67A"></div>' +
          '<div class="chalk-color" data-c="#F28C8C" style="background:#F28C8C"></div>' +
          '<div class="chalk-color" data-c="#8CC8F2" style="background:#8CC8F2"></div>' +
          '<div class="chalk-color" data-c="#A6E3A1" style="background:#A6E3A1"></div>' +
          '<div class="chalk-color" data-c="#D9A6F2" style="background:#D9A6F2"></div>' +
          '<div class="chalk-btn" id="chalkUndo">Undo</div>' +
          '<div class="chalk-btn" id="chalkClear">Clear</div>' +
        '</div>' +
      '</div>';
    var canvas = document.getElementById('chalkCanvas');
    var ctx = canvas.getContext('2d');
    var color = '#F2EFE6', size = 9, drawing = false, last = null, strokes = [], cur = null;

    function fit(){
      var r = canvas.getBoundingClientRect();
      var dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width*dpr); canvas.height = Math.round(r.height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      redraw();
    }
    function redraw(){
      ctx.clearRect(0,0,canvas.width,canvas.height);
      strokes.forEach(paint);
    }
    function paint(s){
      if (s.pts.length < 2) return;
      ctx.strokeStyle = s.color; ctx.lineWidth = s.size; ctx.lineCap='round'; ctx.lineJoin='round';
      ctx.globalAlpha = 0.92;
      ctx.beginPath(); ctx.moveTo(s.pts[0].x, s.pts[0].y);
      for (var i=1;i<s.pts.length;i++) ctx.lineTo(s.pts[i].x, s.pts[i].y);
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    function pos(e){
      var r = canvas.getBoundingClientRect();
      var t = e.touches ? e.touches[0] : e;
      return { x: t.clientX - r.left, y: t.clientY - r.top };
    }
    function down(e){ e.preventDefault(); drawing = true; last = pos(e); cur = {color:color,size:size,pts:[last]}; strokes.push(cur); }
    function move(e){
      if (!drawing) return; e.preventDefault();
      var p = pos(e); cur.pts.push(p);
      ctx.strokeStyle = color; ctx.lineWidth = size; ctx.lineCap='round'; ctx.globalAlpha=0.92;
      ctx.beginPath(); ctx.moveTo(last.x,last.y); ctx.lineTo(p.x,p.y); ctx.stroke(); ctx.globalAlpha=1;
      last = p;
    }
    function up(){ drawing = false; cur = null; }

    canvas.addEventListener('touchstart', down, {passive:false});
    canvas.addEventListener('touchmove', move, {passive:false});
    canvas.addEventListener('touchend', up);
    canvas.addEventListener('mousedown', down);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    window.addEventListener('resize', fit);

    var tools = document.getElementById('chalkTools');
    tools.addEventListener('click', function(e){
      var c = e.target.closest('.chalk-color');
      if (c){ color = c.getAttribute('data-c'); tools.querySelectorAll('.chalk-color').forEach(function(x){x.classList.remove('sel')}); c.classList.add('sel'); return; }
      if (e.target.id === 'chalkUndo'){ strokes.pop(); redraw(); }
      if (e.target.id === 'chalkClear'){ strokes = []; redraw(); }
    });

    // Voice hooks
    window.gregDisplay.chalk = {
      color: function(c){ color = c; },
      clear: function(){ strokes = []; redraw(); },
      undo: function(){ strokes.pop(); redraw(); },
      size: function(n){ size = n; }
    };

    setTimeout(fit, 50);
    return function(){
      window.removeEventListener('resize', fit);
      window.removeEventListener('mouseup', up);
      delete window.gregDisplay.chalk;
    };
  }

  function mountTimer(root, seconds){
    var total = seconds;
    root.innerHTML =
      '<div class="timer-wrap">' +
        '<svg class="timer-ring" viewBox="0 0 320 320"><circle class="bg" cx="160" cy="160" r="150"/><circle class="fg" id="timerFg" cx="160" cy="160" r="150"/></svg>' +
        '<div class="timer-face" id="timerFace"></div>' +
        '<div class="timer-label" id="timerLabel">timer</div>' +
      '</div>';
    var face = document.getElementById('timerFace'), fg = document.getElementById('timerFg'), label = document.getElementById('timerLabel');
    var circ = 2*Math.PI*150; fg.style.strokeDasharray = circ; 
    var end = Date.now() + total*1000, done = false;
    function fmt(s){ var m=Math.floor(s/60), r=s%60; return (m>0? m+':' : '') + (m>0 ? String(r).padStart(2,'0') : r); }
    function tick(){
      var left = Math.max(0, Math.round((end-Date.now())/1000));
      face.textContent = fmt(left);
      fg.style.strokeDashoffset = circ * (1 - left/total);
      if (left === 0 && !done){
        done = true; face.classList.add('done'); label.textContent = 'time\'s up';
        chime();
        // Speak via the wall face if it's listening
        try { fetch(CFG.CORTEX_URL + '/v1/conversation/hear', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ text:'[timer finished]', surface:'skylight' }) }); } catch(e){}
      }
    }
    tick(); var iv = setInterval(tick, 250);
    return function(){ clearInterval(iv); };
  }

  function mountStopwatch(root){
    root.innerHTML =
      '<div class="timer-wrap">' +
        '<div class="timer-face" id="swFace">0:00</div>' +
        '<div class="timer-label">stopwatch</div>' +
        '<div class="chalk-tools"><div class="chalk-btn" id="swToggle">Start</div><div class="chalk-btn" id="swReset">Reset</div></div>' +
      '</div>';
    var face = document.getElementById('swFace'), toggle = document.getElementById('swToggle'), reset = document.getElementById('swReset');
    var running = false, start = 0, acc = 0, iv = null;
    function fmt(ms){ var s=Math.floor(ms/1000), m=Math.floor(s/60), r=s%60, t=Math.floor((ms%1000)/100); return m+':'+String(r).padStart(2,'0')+'.'+t; }
    function tick(){ face.textContent = fmt(acc + (running ? Date.now()-start : 0)); }
    toggle.addEventListener('click', function(){
      if (running){ acc += Date.now()-start; running=false; toggle.textContent='Start'; clearInterval(iv); tick(); }
      else { start = Date.now(); running=true; toggle.textContent='Stop'; iv = setInterval(tick, 100); }
    });
    reset.addEventListener('click', function(){ acc=0; running=false; clearInterval(iv); toggle.textContent='Start'; tick(); });
    window.gregDisplay.stopwatch = { toggle: function(){ toggle.click(); }, reset: function(){ reset.click(); } };
    return function(){ clearInterval(iv); delete window.gregDisplay.stopwatch; };
  }

  function chime(){
    try {
      var ac = new (window.AudioContext||window.webkitAudioContext)();
      [0, 0.18, 0.36].forEach(function(t, i){
        var o = ac.createOscillator(), g = ac.createGain();
        o.type='sine'; o.frequency.value = [880, 1108, 1318][i];
        g.gain.setValueAtTime(0.0001, ac.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.6);
        o.connect(g); g.connect(ac.destination);
        o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.65);
      });
    } catch(e){}
  }
})();
