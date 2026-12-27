// The wall also runs on a 2014 Fire HD 7, whose browser is Chrome 59. That one has no
// `gap` (grid calls it grid-gap, flex has none), no `inset` and no AbortController.
// Everything here is skipped on a browser that has them.
(function () {
  if (!window.AbortController) window.AbortController = function () { this.signal = undefined; this.abort = function () {}; };
  if (window.CSS && CSS.supports('gap', '1px') && CSS.supports('inset', '0') && !window.__old) return;
  function sides(v) { v = v.trim().split(/\s+/); return 'top:' + v[0] + ';right:' + (v[1] || v[0]) + ';bottom:' + (v[2] || v[0]) + ';left:' + (v[3] || v[1] || v[0]); }
  function older(css) { return css.replace(/(^|[;{\s])gap:/g, '$1grid-gap:').replace(/(^|[;{\s])inset:([^;}]+)/g, function (m, a, v) { return a + sides(v); }); }
  var sheet = document.querySelector('style'); sheet.textContent = older(sheet.textContent);
  // Flex children get the space as a margin after each one but the last. After, not
  // before, so a child that pushes itself to the far side with `auto` still does.
  function space(box) {
    var s = getComputedStyle(box), gap = parseFloat(s.gridColumnGap) || 0;
    if (!/flex$/.test(s.display) || !gap) return;
    var row = s.flexDirection.indexOf('row') === 0, wraps = s.flexWrap !== 'nowrap';
    var kids = [].filter.call(box.childNodes, function (n) { return n.nodeType === 1 ? !/absolute|fixed/.test(getComputedStyle(n).position) : n.nodeType === 3 && n.nodeValue.trim(); });
    kids.forEach(function (c, i) {
      if (c.nodeType !== 1 || c.__gap || (i === kids.length - 1 && !wraps)) return;
      var cs = getComputedStyle(c); c.__gap = true;
      if (row) c.style.marginRight = (parseFloat(cs.marginRight) || 0) + gap + 'px';
      if (!row || wraps) c.style.marginBottom = (parseFloat(cs.marginBottom) || 0) + (parseFloat(s.gridRowGap) || gap) + 'px';
    });
  }
  function mend(root) {
    if (root.nodeType !== 1) return;
    var all = [root].concat([].slice.call(root.querySelectorAll('*')));
    all.forEach(function (e) { var css = e.getAttribute('style'); if (css && /(^|;)\s*(gap|inset):/.test(css)) e.setAttribute('style', older(css)); });
    all.forEach(space);
  }
  mend(document.body);
  new MutationObserver(function (list) {
    var seen = []; list.forEach(function (m) { if (m.addedNodes.length && seen.indexOf(m.target) < 0) { seen.push(m.target); m.target.nodeType === 1 && mend(m.target); } });
  }).observe(document.body, { childList: true, subtree: true });
})();
