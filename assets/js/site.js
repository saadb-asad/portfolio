(function () {
  gsap.registerPlugin(ScrollTrigger);

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvas = document.getElementById('field');
  var ctx = canvas.getContext('2d');
  var N = window.innerWidth < 768 ? 4500 : 7000;
  var AM = window.innerWidth < 768 ? 35 : 150, LINK = 140;                       // ambient constellation: point count and link distance
  var amx = new Float32Array(AM), amy = new Float32Array(AM), avx = new Float32Array(AM), avy = new Float32Array(AM);
  var K = 6, nameGap = 4;              // formations: name, noise, clusters, lattice, test, name
  var W = 0, H = 0, dpr = 1, mobile = false;

  // seeded RNG so a resize rebuilds the same cloud
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { return (r() + r() + r() + r() - 2) * 1.2; }

  var fx = [], fy = [], fa = [];              // per formation: x, y, accent amount
  var px = new Float32Array(N), py = new Float32Array(N);
  var delay = new Float32Array(N), acc = new Float32Array(N);
  var starts = [], forms = [], dims = [];
  var cur = 0, target = 0;
  var mouse = { x: -9999, y: -9999 };
  var firstBuild = true;

  function sampleText(lines, cy) {
    var off = document.createElement('canvas');
    off.width = W; off.height = H;
    var o = off.getContext('2d');
    var rot = W < 768, size;
    if (rot) { o.font = '700 100px Geist, system-ui, sans-serif'; var mw = 0; lines.forEach(function (ln) { mw = Math.max(mw, o.measureText(ln).width); }); var L = H - 100; cy = 72 + L / 2; size = Math.min(L / (mw / 100), W * 0.92 / (lines.length * 0.95)); }
    else size = Math.min(W / (lines.length > 1 ? 4.6 : 7.2), H * 0.34);
    o.fillStyle = '#fff';
    o.font = '700 ' + size + 'px Geist, system-ui, sans-serif';
    o.textAlign = 'center'; o.textBaseline = 'middle';
    if (rot) { o.save(); o.translate(W - size * 0.5 - 4, cy); o.rotate(-Math.PI / 2); lines.forEach(function (ln, i) { o.fillText(ln, 0, (i - (lines.length - 1) / 2) * size * 0.95); }); o.restore(); }
    else lines.forEach(function (ln, i) { o.fillText(ln, W / 2, cy + (i - (lines.length - 1) / 2) * size * 0.95); });
    return o.getImageData(0, 0, W, H).data;
  }

  // hex-packed grid over the lit pixels of the text mask; positions stay exact (not rounded) so the spacing is even
  function gridPts(data, step) {
    var pts = [], rowH = step * 0.866, ry = 0;
    for (var y = 0; y < H; y += rowH, ry++) {
      var yy = Math.round(y); if (yy >= H) break;
      for (var x = (ry & 1) ? step / 2 : 0; x < W; x += step) {
        var xx = Math.round(x);
        if (xx < W && data[(yy * W + xx) * 4 + 3] > 128) pts.push(x, y);
      }
    }
    return pts;
  }

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight; mobile = W < 768;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var r = rng(7);
    var ax = mobile ? W * 0.5 : W * 0.7, ay = mobile ? H * 0.26 : H * 0.5;
    var R = mobile ? Math.min(W * 0.38, H * 0.15) : Math.min(W * 0.26, H * 0.34);
    var lines = ['Saad Bin Asad'];

    function nameForm(cy) {
      var data = sampleText(lines, cy), X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N);
      var area = gridPts(data, 2).length / 2 * 3.464;
      if (!area) { for (var z = 0; z < N; z++) { X[z] = W / 2; Y[z] = H / 2; A[z] = 1; } return [X, Y, A]; }
      // spacing so the grid holds about one dot per particle; widen it a touch if it ends up with more dots than particles
      var h = Math.max(1.5, Math.sqrt(area / (0.866 * N)) * 1.02, (W < 768 ? 2.4 : 4.4) / 0.82), t = gridPts(data, h), tries = 0;
      while (t.length / 2 > N && tries++ < 60) { h *= 1.01; t = gridPts(data, h); }
      var cnt = t.length / 2, perm = new Uint32Array(cnt), q, j, tmp;
      for (q = 0; q < cnt; q++) perm[q] = q;
      for (q = cnt - 1; q > 0; q--) { j = Math.floor(r() * (q + 1)); tmp = perm[q]; perm[q] = perm[j]; perm[j] = tmp; }
      for (var i = 0; i < N; i++) { var k = perm[i % cnt] * 2; X[i] = t[k] + (r() - .5) * h * 0.55; Y[i] = t[k + 1] + (r() - .5) * h * 0.55; A[i] = 1; }   // the name is fully accent-coloured so it reads against the dark
      nameGap = h;
      return [X, Y, A];
    }
    var F = [];
    F[0] = nameForm(mobile ? H * 0.4 : H * 0.5);   // centred on the screen

    // noise
    (function () {
      var X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N);
      for (var i = 0; i < N; i++) {
        var wide = r() < 0.18, a = r() * 6.283, d = Math.sqrt(r()) * R * (wide ? 2.4 : 1.15);
        X[i] = ax + Math.cos(a) * d; Y[i] = ay + Math.sin(a) * d; A[i] = r() < 0.3 ? 1 : 0;
      }
      F[1] = [X, Y, A];
    })();

    // clusters
    (function () {
      var X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N), ang = [0.4, 1.9, 3.5, 5.1];
      for (var i = 0; i < N; i++) {
        var c = i % 4, cx = ax + Math.cos(ang[c]) * R * 0.62, cy2 = ay + Math.sin(ang[c]) * R * 0.62;
        X[i] = cx + gauss(r) * R * 0.2; Y[i] = cy2 + gauss(r) * R * 0.2; A[i] = c === 0 ? 1 : 0;
      }
      F[2] = [X, Y, A];
    })();

    // lattice: order from chaos
    (function () {
      var X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N);
      var cols = Math.ceil(Math.sqrt(N * 1.35)), rows = Math.ceil(N / cols), sw = R * 2.1, sh = R * 1.55;
      for (var i = 0; i < N; i++) {
        var cx = i % cols, cy2 = Math.floor(i / cols);
        X[i] = ax - sw / 2 + (cx / (cols - 1)) * sw; Y[i] = ay - sh / 2 + (cy2 / (rows - 1)) * sh;
        A[i] = ((cx + cy2) % 10 < 2) ? 1 : 0;
      }
      F[3] = [X, Y, A];
    })();

    // test: two classes, one boundary
    (function () {
      var X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N);
      for (var i = 0; i < N; i++) {
        var cls = i % 2, cx = ax + (cls ? 0.3 : -0.3) * R;
        X[i] = cx + gauss(r) * R * 0.34; Y[i] = ay + gauss(r) * R * 0.5; A[i] = cls;
      }
      F[4] = [X, Y, A];
    })();

    F[5] = nameForm(mobile ? H * 0.4 : H * 0.34);
    var rb = rng(33);
    for (var k = 1; k <= 4; k++) if (k !== 3) for (var j = 3; j < N; j += 4) { F[k][0][j] = rb() * W; F[k][1][j] = rb() * H; F[k][2][j] = 0; }

    fx = F.map(function (f) { return f[0]; }); fy = F.map(function (f) { return f[1]; }); fa = F.map(function (f) { return f[2]; });
    for (var i = 0; i < N; i++) {
      delay[i] = r();
      if (firstBuild) { px[i] = r() * W; py[i] = r() * H; acc[i] = 0; }
    }
    firstBuild = false;
    window.__anchor = { ax: ax, ay: ay, R: R };
    var ra = rng(21);
    for (var q = 0; q < AM; q++) { amx[q] = ra() * W; amy[q] = ra() * H; avx[q] = (ra() - 0.5) * 0.26; avy[q] = (ra() - 0.5) * 0.26; }

    // section map
    var secs = Array.prototype.slice.call(document.querySelectorAll('main .s'));
    starts = secs.map(function (s) { return s.getBoundingClientRect().top + window.scrollY; });
    forms = secs.map(function (s) { return +s.dataset.form; });
    dims = secs.map(function (s) { return s.dataset.dim ? 0.4 : 1; });
  }

  function progress() {
    var y = window.scrollY, n = starts.length, i = 0;
    for (var k = 0; k < n; k++) if (y >= starts[k] - 1) i = k;
    var end = i + 1 < n ? starts[i + 1] : starts[i] + H;
    var t = Math.min(Math.max((y - starts[i]) / Math.max(end - starts[i], 1), 0), 1);
    var h = Math.min(Math.max((t - 0.3) / 0.7, 0), 1);
    h = h * h * (3 - 2 * h);                     // smoothstep, morph in the back half of each section
    var a = forms[i], b = i + 1 < n ? forms[i + 1] : a;
    var da = dims[i], db = i + 1 < n ? dims[i + 1] : da;
    return { f: a + (b - a) * h, dim: da + (db - da) * h };
  }

  function sprite(rgb) { var c = document.createElement('canvas'); c.width = c.height = 32; var g = c.getContext('2d'); g.fillStyle = 'rgb(' + rgb.join(',') + ')'; g.beginPath(); g.arc(16, 16, 15.5, 0, 6.2832); g.fill(); return c; }
  var SPR_A, SPR_I, ACCENT = [239, 138, 63], INK_S = 'rgba(233,237,238,', BOOST = 1, LINKC = [239, 138, 63];
  function readAccent() { var cs = getComputedStyle(document.documentElement), v = cs.getPropertyValue('--dot-accent-rgb').split(',').map(Number), k = cs.getPropertyValue('--dot-ink-rgb').split(',').map(Number); if (v.length === 3 && !v.some(isNaN)) ACCENT = v; if (k.length === 3 && !k.some(isNaN)) INK_S = 'rgba(' + k.join(',') + ','; var lk = cs.getPropertyValue('--link-rgb').split(',').map(Number); if (lk.length === 3 && !lk.some(isNaN)) LINKC = lk; var bo = parseFloat(cs.getPropertyValue('--dot-boost')); if (bo > 0) BOOST = bo; SPR_A = sprite(ACCENT); SPR_I = sprite(k.length === 3 && !k.some(isNaN) ? k : [233, 237, 238]); }
  readAccent();
  window.addEventListener('accentchange', readAccent);
  var dimNow = 1, blurNow = 0, lastBlur = -1;

  function frame(time) {
    var p = reduce ? { f: 0, dim: 1 } : progress();
    target = p.f;
    cur += (target - cur) * (reduce ? 1 : 0.07);
    dimNow += (1 - (1 - p.dim) / BOOST - dimNow) * 0.08;
    blurNow += ((1 - p.dim) / 0.6 - blurNow) * 0.08;
    var bpx = Math.round(blurNow * 90) / 10;
    if (bpx !== lastBlur) { lastBlur = bpx; canvas.style.filter = bpx > 0.1 ? 'blur(' + bpx + 'px)' : 'none'; }

    var fa0 = Math.floor(cur + 1e-4), fb0 = Math.min(fa0 + 1, K - 1), t = cur - fa0;
    if (fa0 >= K - 1) { fa0 = K - 1; fb0 = K - 1; t = 0; }
    var sx = 0.6, T = reduce ? 0 : t;

    ctx.clearRect(0, 0, W, H);
    var nw = Math.max(1 - Math.min(cur, 1), Math.max(cur - 4, 0)), sz = (mobile ? 2.0 : 4.4) + (Math.max(1.6, nameGap * 0.8) - (mobile ? 2.0 : 4.4)) * Math.min(nw, 1);   // dots grow while forming the name
    var sb0 = mobile ? 1.5 : 3.0, szb = sb0 + (sz - sb0) * Math.min(nw * 1.5, 1);
    var kk = Math.min(nw * 1.5, 1), bgA = (0.55 + 0.45 * kk) * (1 + (BOOST - 1) * (1 - kk));
    var tt = time * 0.001;

    // ambient constellation: only where the hero and the closing screen are, so the middle beats stay clean
    var amb = Math.min(1, 0.5 + Math.max(0, 1 - cur * 1.4) * 0.5 + Math.max(0, (cur - 4.2) * 0.65));
    if (amb > 0.01) {
      var A = 'rgba(' + LINKC[0] + ',' + LINKC[1] + ',' + LINKC[2] + ',';
      if (!reduce) for (var m = 0; m < AM; m++) {
        amx[m] += avx[m]; amy[m] += avy[m];
        if (amx[m] < -20) amx[m] = W + 20; else if (amx[m] > W + 20) amx[m] = -20;
        if (amy[m] < -20) amy[m] = H + 20; else if (amy[m] > H + 20) amy[m] = -20;
      }
      ctx.lineWidth = 1;
      for (var a1 = 0; a1 < AM; a1++) {
        for (var a2 = a1 + 1; a2 < AM; a2++) {
          var lx = amx[a1] - amx[a2], ly = amy[a1] - amy[a2], ld = lx * lx + ly * ly;
          if (ld < LINK * LINK) {
            ctx.strokeStyle = A + ((1 - Math.sqrt(ld) / LINK) * 0.2 * amb * BOOST) + ')';
            ctx.beginPath(); ctx.moveTo(amx[a1], amy[a1]); ctx.lineTo(amx[a2], amy[a2]); ctx.stroke();
          }
        }
        // the cursor pulls the nearest points into the net
        var cx = amx[a1] - mouse.x, cy = amy[a1] - mouse.y, cd = cx * cx + cy * cy;
        if (cd < 190 * 190 && !reduce) {
          ctx.strokeStyle = A + ((1 - Math.sqrt(cd) / 190) * 0.34 * amb) + ')';
          ctx.beginPath(); ctx.moveTo(amx[a1], amy[a1]); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
      ctx.fillStyle = INK_S + Math.min(0.34 * amb * BOOST, 0.85) + ')';
      ctx.beginPath(); for (var a3 = 0; a3 < AM; a3++) { ctx.moveTo(amx[a3] + (mobile ? 1.1 : 1.7), amy[a3]); ctx.arc(amx[a3], amy[a3], mobile ? 1.1 : 1.7, 0, 6.2832); } ctx.fill();
    }
    var ex = fx[fa0], ey = fy[fa0], ea = fa[fa0], gx = fx[fb0], gy = fy[fb0], ga = fa[fb0];
    var drift = (fa0 === 1 || fb0 === 1) ? 5 : 1.4;

    for (var i = 0; i < N; i++) {
      var ti = Math.min(Math.max(T * (1 + sx) - sx * delay[i], 0), 1);
      ti = ti * ti * (3 - 2 * ti);
      var bg = (i & 3) === 3, dr = (bg ? 7 : drift) * (1 - kk * 0.72);
      var tx = ex[i] + (gx[i] - ex[i]) * ti + Math.sin(tt * 0.8 + i) * dr;
      var ty = ey[i] + (gy[i] - ey[i]) * ti + Math.cos(tt * 0.7 + i * 1.3) * dr;
      var ta = ea[i] + (ga[i] - ea[i]) * ti;

      var dx = tx - mouse.x, dy = ty - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < 9000 && !reduce) { var d = Math.sqrt(d2) + 0.01, push = (1 - d / 95) * 30; tx += dx / d * push; ty += dy / d * push; }

      px[i] += (tx - px[i]) * (reduce ? 1 : 0.12);
      py[i] += (ty - py[i]) * (reduce ? 1 : 0.12);
      acc[i] += (ta - acc[i]) * 0.1;

      var a = acc[i];
      var hot = a > 0.5, ps = bg && !hot ? szb : sz;
      var al = hot ? (0.55 + a * 0.4) * dimNow : 0.62 * dimNow * (bg ? bgA : 1 + (BOOST - 1) * 0.3);
      if (mobile && (i % 9) < 4) al *= kk;
      if (al < 0.02) continue;
      ctx.globalAlpha = al;
      ctx.drawImage(hot ? SPR_A : SPR_I, px[i] - ps / 2, py[i] - ps / 2, ps, ps);
    }
    ctx.globalAlpha = 1;

    // decision boundary, drawn once the test formation is reached
    var wl = Math.min(Math.max(cur - 3, 0), 1) * Math.min(Math.max(5 - cur, 0), 1) * dimNow;   // in as the test screen arrives, out as the name re-forms for the contact screen
    if (wl > 0.02 && window.__anchor) {
      var an = window.__anchor, ang = -1.4 + Math.sin(tt * 0.6) * 0.07, L = an.R * 1.5;
      ctx.strokeStyle = 'rgba(' + ACCENT[0] + ',' + ACCENT[1] + ',' + ACCENT[2] + ',' + 0.85 * wl + ')'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(an.ax - Math.cos(ang) * L, an.ay - Math.sin(ang) * L);
      ctx.lineTo(an.ax + Math.cos(ang) * L, an.ay + Math.sin(ang) * L);
      ctx.stroke();
    }
  }

  function start() {
    build();
    gsap.ticker.add(frame);
    window.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(function (ev) { window.addEventListener(ev, function () { mouse.x = mouse.y = -9999; }); });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { build(); ScrollTrigger.refresh(); }, 150); });

    // copy enters as each section arrives; staggered so the headline lands first
    document.querySelectorAll('main .s').forEach(function (s) {
      var items = s.querySelectorAll('.reveal');
      if (!items.length || reduce || s.classList.contains('hero')) return;
      gsap.from(items, { y: 34, opacity: 0, filter: 'blur(10px)', duration: 1.2, ease: 'expo.out', stagger: 0.09, clearProps: 'transform,opacity,filter',
        scrollTrigger: { trigger: s, start: 'top 62%', once: true } });
    });
    if (!reduce) gsap.from('.hero .reveal', { y: 26, opacity: 0, filter: 'blur(8px)', duration: 1.1, ease: 'expo.out', stagger: 0.1, delay: 1.4, clearProps: 'transform,opacity,filter' });
  }

  // wait for fonts so the name is sampled in Geist, not the fallback
  var ready = (document.fonts && document.fonts.load) ? Promise.race([document.fonts.load('700 100px Geist'), new Promise(function (res) { setTimeout(res, 1500); })]) : Promise.resolve();
  Promise.all([ready, window.__gatePromise]).then(start);
})();
(function () {
  var b = document.querySelector('.theme-toggle');
  function sync() { var l = document.documentElement.dataset.theme === 'light'; b.firstChild.textContent = l ? 'Dark' : 'Light'; b.setAttribute('aria-label', 'Switch to ' + (l ? 'dark' : 'light') + ' theme'); }
  sync();
  b.addEventListener('click', function () {
    var n = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = n;
    try { localStorage.setItem('theme', n); } catch (e) {}
    sync(); window.dispatchEvent(new Event('accentchange'));
  });
})();
(function () {
  var b = document.querySelector('.menu-btn'), m = document.getElementById('menu');
  if (!b || !m) return;
  function set(open, refocus) {
    m.classList.toggle('open', open);
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.textContent = open ? 'Close' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { var a = m.querySelector('a'); if (a) a.focus(); } else if (refocus) b.focus();
  }
  b.addEventListener('click', function () { set(!m.classList.contains('open'), true); });
  m.addEventListener('click', function (e) { if (e.target.closest('a')) set(false, false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && m.classList.contains('open')) set(false, true); });
  window.matchMedia('(min-width: 768px)').addEventListener('change', function (e) { if (e.matches) set(false, false); });
})();
(function () {
  var root = document.documentElement, gate = document.getElementById('gate');
  var page = document.querySelectorAll('header, main, footer, .menu');
  var mood = document.getElementById('gate-mood'), moodDefault = mood.textContent;
  function say(el) { mood.textContent = ''; if (!el) { mood.textContent = moodDefault; return; } var n = document.createElement('b'); n.textContent = el.dataset.mood + '. '; mood.appendChild(n); mood.appendChild(document.createTextNode(el.dataset.line)); }
  function setInert(on) { page.forEach(function (el) { el.inert = on; }); }
  function open() {
    var mb = document.querySelector('.menu-btn'); if (mb && mb.getAttribute('aria-expanded') === 'true') mb.click();
    root.dataset.gate = 'open'; setInert(true);
    var f = gate.querySelector('.sw'); if (f) f.focus();
  }
  function finish(h) {
    window.applyAccent(h);
    try { localStorage.setItem('accent', h); } catch (e) {}
    root.dataset.gate = 'done'; setInert(false);
    gate.style.removeProperty('--pick'); say(null);
    window.dispatchEvent(new Event('accentchange'));
    window.__gateDone();
  }
  gate.querySelectorAll('[data-c]').forEach(function (b) {
    b.addEventListener('click', function () { finish(b.dataset.c); });
    b.addEventListener('pointerenter', function () { gate.style.setProperty('--pick', b.dataset.c); say(b); });
    b.addEventListener('focus', function () { gate.style.setProperty('--pick', b.dataset.c); say(b); });
  });
  gate.querySelectorAll('.gate-sw .sw').forEach(function (b) {
    function clear() { gate.style.removeProperty('--pick'); say(null); }
    b.addEventListener('pointerleave', clear); b.addEventListener('focusout', clear);
  });
  var ci = gate.querySelector('input[type=color]');
  ci.addEventListener('input', function () { gate.style.setProperty('--pick', ci.value); });
  ci.addEventListener('change', function () { finish(ci.value); });
  var cl = gate.querySelector('.sw-custom');
  cl.addEventListener('pointerenter', function () { gate.style.setProperty('--pick', ci.value); say(cl); });
  ci.addEventListener('focus', function () { gate.style.setProperty('--pick', ci.value); say(cl); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.dataset.gate === 'open') { var sv = null; try { sv = localStorage.getItem('accent'); } catch (x) {} finish(sv || '#ef8a3f'); } });
  document.querySelectorAll('.colour-btn, .menu-colour').forEach(function (b) { b.addEventListener('click', open); });
  if (root.dataset.gate === 'open') { setInert(true); var f0 = gate.querySelector('.sw'); if (f0) f0.focus(); }
})();
