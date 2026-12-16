/* Shared by the blog pages: applies the saved theme (light unless the visitor chose dark) and accent colour before first paint (the home page does the same inline). */
try { document.documentElement.dataset.theme = localStorage.getItem("theme") === "dark" ? "dark" : "light"; } catch (e) { document.documentElement.dataset.theme = "light"; }

/* accent colour: derive readable shades per theme from any picked colour, then decide whether the gate shows */
(function () {
  var DEFAULT = '#ef8a3f', root = document.documentElement;
  function h2r(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function lum(c) { var f = function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); }
  function cr(a, b) { var x = lum(a), y = lum(b); if (x < y) { var t = x; x = y; y = t; } return (x + .05) / (y + .05); }
  function toHsl(c) { var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn; if (d) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function fromHsl(h, s, l) { function f(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; } var q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)].map(function (v) { return Math.round(v * 255); }); }
  function tune(c, bgs, min, dir) { var o = toHsl(c), cand = c; for (var n = 0, l = o[2]; n < 100 && l >= 0 && l <= 1; n++, l += dir * .01) { cand = fromHsl(o[0], o[1], l); if (bgs.every(function (b) { return cr(cand, b) >= min; })) return cand; } return cand; }
  function shade(c, dl) { var o = toHsl(c); return fromHsl(o[0], o[1], Math.min(1, Math.max(0, o[2] + dl))); }
  function hex(c) { return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function rgbs(c) { return c.join(', '); }
  var DB = [11, 13, 14], LB = [243, 244, 242], WH = [255, 255, 255];
  window.applyAccent = function (h) {
    var st = document.getElementById('accent-style');
    if (!h || h.toLowerCase() === DEFAULT) { if (st) st.textContent = ''; return; }
    var c = h2r(h), d = tune(c, [DB], 4.5, 1), dd = tune(c, [DB], 3, 1), l = tune(c, [LB, WH], 4.5, -1), ld = tune(c, [LB], 3, -1);
    if (!st) { st = document.createElement('style'); st.id = 'accent-style'; document.head.appendChild(st); }
    st.textContent = ':root{--accent:' + hex(d) + ';--accent-rgb:' + rgbs(d) + ';--dot-accent-rgb:' + rgbs(dd) + ';--link-rgb:' + rgbs(dd) + ';--accent-hover:' + hex(shade(d, .08)) + '}' +
      ':root[data-theme="light"]{--accent:' + hex(l) + ';--accent-rgb:' + rgbs(l) + ';--dot-accent-rgb:' + rgbs(ld) + ';--accent-hover:' + hex(shade(l, -.08)) + '}';
  };
  var saved = null;
  try { saved = localStorage.getItem('accent'); } catch (e) {}
  if (saved) window.applyAccent(saved);
})();
