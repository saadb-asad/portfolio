(function () {
  gsap.registerPlugin(ScrollTrigger);

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvas = document.getElementById('field');
  var ctx = canvas.getContext('2d');
  var N = window.innerWidth < 768 ? 3600 : 7000;
  // background: falling stars, straight streaks from one radiant above the top-right corner, like a meteor shower; see fall() and the draw block
  var NS = window.innerWidth < 768 ? 6 : 12;
  var stx = new Float32Array(NS), sty = new Float32Array(NS), svx = new Float32Array(NS), svy = new Float32Array(NS), sage = new Float32Array(NS), slife = new Float32Array(NS), slen = new Float32Array(NS), swid = new Float32Array(NS), swait = new Float32Array(NS), scol = new Uint8Array(NS);
  var GL_HEAD, GL_CORE;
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
    W = window.innerWidth; H = window.innerHeight; mobile = W < 768;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);          // phones: fewer pixels to fill every frame
    FS = Math.min(1.4, Math.max(0.9, Math.sqrt(W * H) / 900));      // falling-star size follows the screen
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var r = rng(7);
    var ax = mobile ? W * 0.5 : W * 0.7, ay = mobile ? H * 0.26 : H * 0.5;
    var R = mobile ? Math.min(W * 0.38, H * 0.15) : Math.min(W * 0.26, H * 0.34);
    if (mobile) {      // phones: centre the shapes in the space between the nav and the tallest block of copy, so neither crowds the other
      var top = 64, bottom = H;
      document.querySelectorAll('main .beat .copy, main .how .copy').forEach(function (c) { bottom = Math.min(bottom, c.getBoundingClientRect().top - c.closest('.s').getBoundingClientRect().top); });
      var free = Math.max(bottom - 28 - top, H * 0.3);
      ay = top + free / 2; R = Math.min(W * 0.38, free * 0.36);
    }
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
      // on phones 4 of every 9 dots stay hidden outside the name (see the draw loop), so the grid is laid out over the
      // visible ones only; otherwise the hidden ones punch diagonal stripes of gaps through it. Hidden dots share a visible one's spot.
      var shown = function (i) { return !mobile || (i % 9) >= 4; }, M = 0;
      for (var q = 0; q < N; q++) if (shown(q)) M++;
      var cols = Math.ceil(Math.sqrt(M * 1.35)), rows = Math.ceil(M / cols), sw = R * 2.1, sh = R * 1.55, j = 0;
      for (var i = 0; i < N; i++) {
        var slot = Math.min(j, M - 1), cx = slot % cols, cy2 = Math.floor(slot / cols);
        if (shown(i)) j++;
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
    for (var q = 0; q < NS; q++) spawn(q, false);

    // section map
    var secs = Array.prototype.slice.call(document.querySelectorAll('main .s'));
    starts = secs.map(function (s) { return s.getBoundingClientRect().top + window.scrollY; });
    forms = secs.map(function (s) { return +s.dataset.form; });
    dims = secs.map(function (s) { return s.dataset.dim ? 0.4 : 1; });
    measureText();
  }

  // text that pushes the dots away: every block of copy on the story screens, the work list and the contact screen (not the hero or footer).
  // Stored in page coordinates, padded, and shifted by the scroll each frame, so nothing is measured while animating.
  var TXT = 'main .beat .copy > *, main .how .copy > :not(.tests), main .how .tests .row, main .work h2, main .work .tile, main .work .more, main .contact .hero-sub, main .contact .btn, main .contact-links a';
  // Text is measured line by line, so the clear space hugs the words; cards and buttons use their whole box.
  var MAXR = 192, RL = new Float32Array(MAXR), RT = new Float32Array(MAXR), RR = new Float32Array(MAXR), RB = new Float32Array(MAXR), nRect = 0, RPAD = 8;
  function measureText() {
    nRect = 0;
    var range = document.createRange();
    document.querySelectorAll(TXT).forEach(function (el) {
      var boxy = el.matches('.tile, .btn'), list;
      if (boxy) list = [el.getBoundingClientRect()];
      else { range.selectNodeContents(el); list = range.getClientRects(); }
      for (var i = 0; i < list.length && nRect < MAXR; i++) {
        var b = list[i]; if (b.width < 2 || b.height < 2) continue;
        RL[nRect] = b.left - RPAD; RR[nRect] = b.right + RPAD; RT[nRect] = b.top + window.scrollY - RPAD; RB[nRect] = b.bottom + window.scrollY + RPAD; nRect++;
      }
    });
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

  var DOT_A, DOT_I, ACCENT = [239, 138, 63], INK_S = 'rgba(233,237,238,', BOOST = 1, LINKC = [239, 138, 63];
  function readAccent() { var cs = getComputedStyle(document.documentElement), v = cs.getPropertyValue('--dot-accent-rgb').split(',').map(Number), k = cs.getPropertyValue('--dot-ink-rgb').split(',').map(Number); if (v.length === 3 && !v.some(isNaN)) ACCENT = v; if (k.length === 3 && !k.some(isNaN)) INK_S = 'rgba(' + k.join(',') + ','; var lk = cs.getPropertyValue('--link-rgb').split(',').map(Number); if (lk.length === 3 && !lk.some(isNaN)) LINKC = lk; var bo = parseFloat(cs.getPropertyValue('--dot-boost')); if (bo > 0) BOOST = bo; DOT_A = 'rgb(' + ACCENT.join(',') + ')'; DOT_I = 'rgb(' + (k.length === 3 && !k.some(isNaN) ? k : [233, 237, 238]).join(',') + ')'; flowerShades(); }
  // launch one falling star somewhere in the upper sky, heading away from the radiant; in the colour-pick shower they come in quick succession
  function spawn(c, burst) {
    var x = (Math.random() * 1.15 - 0.1) * W, y = (Math.random() * 0.5 - 0.08) * H, dx = x - W * 1.15, dy = y + H * 0.4, d = Math.hypot(dx, dy) || 1;
    var sp = (burst ? 15 : 11 + Math.random() * 7) * FS;
    stx[c] = x; sty[c] = y; svx[c] = dx / d * sp; svy[c] = dy / d * sp;
    sage[c] = 0; slife[c] = 32 + Math.random() * 34;
    slen[c] = (110 + Math.pow(Math.random(), 1.6) * 230) * FS; swid[c] = (0.7 + Math.pow(Math.random(), 2) * 1.6) * FS;   // mostly faint, the odd bright one
    scol[c] = (Math.random() * 5) | 0;
    swait[c] = burst ? c * 5 + Math.random() * 8 : 20 + Math.random() * (mobile ? 200 : 170);
  }
  function fall(dt) {
    if (bloomPending) { bloomPending = false; for (var b = 0; b < NS; b++) spawn(b, true); }   // colour chosen: a shower in the new colour
    for (var c = 0; c < NS; c++) {
      if (swait[c] > 0) { swait[c] -= dt; continue; }
      stx[c] += svx[c] * dt; sty[c] += svy[c] * dt; sage[c] += dt;
      if (sage[c] > slife[c]) spawn(c, false);
    }
  }
  // star colours: several shades of the chosen colour, nudged in lightness and hue so the bed isn't one flat tone
  var FLC = [];
  function flowerShades() {
    var r = ACCENT[0] / 255, g = ACCENT[1] / 255, b = ACCENT[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, sa = 0;
    if (d) { sa = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    var light = document.documentElement.dataset.theme === 'light', lo = light ? 0.2 : 0.35, hi = light ? 0.5 : 0.82;
    FLC = [[-0.16, -10], [-0.07, 6], [0, 0], [0.08, -6], [0.16, 10]].map(function (o) {
      var L = Math.min(hi, Math.max(lo, l + o[0])), H2 = (h + o[1] + 360) % 360, C = (1 - Math.abs(2 * L - 1)) * sa;
      var X = C * (1 - Math.abs((H2 / 60) % 2 - 1)), m = L - C / 2, q = Math.floor(H2 / 60), t = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][q];
      return Math.round((t[0] + m) * 255) + ',' + Math.round((t[1] + m) * 255) + ',' + Math.round((t[2] + m) * 255);
    });
    function glow(rgb, hard) {
      var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(' + rgb + ',' + (hard ? 1 : 0.9) + ')'); gr.addColorStop(hard ? 0.3 : 0.28, 'rgba(' + rgb + ',' + (hard ? 0.55 : 0.32) + ')'); gr.addColorStop(hard ? 0.7 : 0.62, 'rgba(' + rgb + ',' + (hard ? 0.08 : 0.07) + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return cv;
    }
    var core = FLC[4].split(',').map(Number).map(function (v) { return light ? Math.round(v * 0.45) : Math.round(v + (255 - v) * 0.8); }).join(',');
    GL_HEAD = glow(FLC[light ? 2 : 4], false); GL_CORE = glow(core, true);
  }
  var bloomPending = true, FS = 1;
  window.addEventListener('accentpick', function () { bloomPending = true; });
  readAccent();
  window.addEventListener('accentchange', readAccent);
  var VRECT = [new Float32Array(192), new Float32Array(192), new Float32Array(192), new Float32Array(192)];
  var AQ = 16, BATCH = new Array(4 * AQ);      // alpha steps per batch, and the batches (accent/ink x two sizes x AQ)
  var dimNow = 1, blurNow = 0, lastBlur = -1, SINT = new Float32Array(64), COST = new Float32Array(64);

  function frame(time) {
    var p = reduce ? { f: 0, dim: 1 } : progress();
    target = p.f;
    cur += (target - cur) * (reduce ? 1 : 0.07);
    dimNow += (1 - (1 - p.dim) / BOOST - dimNow) * 0.08;
    blurNow += ((1 - p.dim) / 0.6 - blurNow) * 0.08;
    var bpx = Math.round(blurNow * 90) / 10;
    if (bpx !== lastBlur) {
      lastBlur = bpx;
      if (mobile) canvas.style.opacity = (1 - Math.min(blurNow, 1) * 0.55).toFixed(2);
      else canvas.style.filter = bpx > 0.1 ? 'blur(' + bpx + 'px)' : 'none';
    }

    var fa0 = Math.floor(cur + 1e-4), fb0 = Math.min(fa0 + 1, K - 1), t = cur - fa0;
    if (fa0 >= K - 1) { fa0 = K - 1; fb0 = K - 1; t = 0; }
    var sx = 0.6, T = reduce ? 0 : t;

    ctx.clearRect(0, 0, W, H);
    var nw = Math.max(1 - Math.min(cur, 1), Math.max(cur - 4, 0)), sz = (mobile ? 2.0 : 4.4) + (Math.max(1.6, nameGap * 0.8) - (mobile ? 2.0 : 4.4)) * Math.min(nw, 1);   // dots grow while forming the name
    var sb0 = mobile ? 1.5 : 3.0, szb = sb0 + (sz - sb0) * Math.min(nw * 1.5, 1);
    var kk = Math.min(nw * 1.5, 1), bgA = (0.55 + 0.45 * kk) * (1 + (BOOST - 1) * (1 - kk));
    var tt = time * 0.001;

    // falling stars: only where the hero and the closing screen are, so the middle beats stay clean
    var amb = Math.min(1, 0.5 + Math.max(0, 1 - cur * 1.4) * 0.5 + Math.max(0, (cur - 4.2) * 0.65));
    if (amb > 0.01 && !reduce) {
      fall(1);
      var lightT = document.documentElement.dataset.theme === 'light';
      ctx.save(); ctx.globalCompositeOperation = lightT ? 'source-over' : 'lighter'; ctx.lineCap = 'round';   // additive light on dark, plain ink on the light page
      for (var a1 = 0; a1 < NS; a1++) {
        if (swait[a1] > 0) continue;
        var lt = sage[a1] / slife[a1], al = Math.pow(Math.sin(Math.PI * Math.min(lt, 1)), 0.7) * amb * Math.min(BOOST, 1.4);   // flares up, then burns out
        if (al < 0.02) continue;
        var sp1 = Math.hypot(svx[a1], svy[a1]), len = slen[a1] * Math.min(1, sage[a1] / 10), hx = stx[a1], hy = sty[a1], tx0 = hx - svx[a1] / sp1 * len, ty0 = hy - svy[a1] / sp1 * len;
        var col = FLC[scol[a1]], gr = ctx.createLinearGradient(tx0, ty0, hx, hy);
        gr.addColorStop(0, 'rgba(' + col + ',0)'); gr.addColorStop(0.75, 'rgba(' + col + ',' + (0.35 * al) + ')'); gr.addColorStop(1, 'rgba(' + col + ',' + (0.9 * al) + ')');
        ctx.strokeStyle = gr; ctx.lineWidth = swid[a1];
        ctx.beginPath(); ctx.moveTo(tx0, ty0); ctx.lineTo(hx, hy); ctx.stroke();
        var rh = 9 * swid[a1], rk = 3.2 * swid[a1];
        ctx.globalAlpha = 0.55 * al; ctx.drawImage(GL_HEAD, hx - rh, hy - rh, rh * 2, rh * 2);
        ctx.globalAlpha = al; ctx.drawImage(GL_CORE, hx - rk, hy - rk, rk * 2, rk * 2);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    var ex = fx[fa0], ey = fy[fa0], ea = fa[fa0], gx = fx[fb0], gy = fy[fb0], ga = fa[fb0];
    var latt = fa0 === 3 || fb0 === 3, drift = (fa0 === 1 || fb0 === 1) ? 5 : latt ? 0.45 : 1.4;     // the lattice barely moves, so its rows read as a grid
    var k64;
    for (k64 = 0; k64 < 64; k64++) { SINT[k64] = Math.sin(tt * 0.8 + k64); COST[k64] = Math.cos(tt * 0.7 + k64 * 1.3); }     // shared drift phases: 128 trig calls a frame instead of thousands
    var mouseOn = mouse.x > -999 && !reduce, skipHidden = mobile && kk < 0.02 && !reduce;
    // text rects on screen right now, in viewport coordinates
    var sy = window.scrollY, vr = 0, VL = VRECT[0], VT = VRECT[1], VR = VRECT[2], VB = VRECT[3];
    for (var rq = 0; rq < nRect; rq++) { var rt = RT[rq] - sy, rb = RB[rq] - sy; if (rb < 0 || rt > H) continue; VL[vr] = RL[rq]; VR[vr] = RR[rq]; VT[vr] = rt; VB[vr] = rb; vr++; }
    // dots are batched: one path per colour, size and alpha step, filled once each, instead of one draw call per dot
    for (var bq = 0; bq < BATCH.length; bq++) BATCH[bq] = null;

    for (var i = 0; i < N; i++) {
      var ti = Math.min(Math.max(T * (1 + sx) - sx * delay[i], 0), 1);
      ti = ti * ti * (3 - 2 * ti);
      var bg = (i & 3) === 3, dr = (bg && !latt ? 7 : drift) * (1 - kk * 0.72);      // background dots wobble less on the lattice so the grid stays crisp
      if (skipHidden && (i % 9) < 4) {                // invisible on phones until the name forms: park them on target, no drawing
        px[i] = ex[i] + (gx[i] - ex[i]) * ti; py[i] = ey[i] + (gy[i] - ey[i]) * ti; acc[i] = ea[i] + (ga[i] - ea[i]) * ti; continue;
      }
      var tx = ex[i] + (gx[i] - ex[i]) * ti + SINT[i & 63] * dr;
      var ty = ey[i] + (gy[i] - ey[i]) * ti + COST[i & 63] * dr;
      var ta = ea[i] + (ga[i] - ea[i]) * ti;

      if (mouseOn) {
        var dx = tx - mouse.x, dy = ty - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 9000) { var d = Math.sqrt(d2) + 0.01, push = (1 - d / 95) * 30; tx += dx / d * push; ty += dy / d * push; }
      }
      // text repels: a dot whose target falls on a line of copy goes out past that line's nearest edge, each by its own
      // small distance (from its random delay), so the pushed dots spread into a soft halo instead of tracing a hard outline
      for (var tr = 0; tr < vr; tr++) {
        if (tx <= VL[tr] || tx >= VR[tr] || ty <= VT[tr] || ty >= VB[tr]) continue;
        var el = tx - VL[tr], er = VR[tr] - tx, et = ty - VT[tr], eb = VB[tr] - ty, m = Math.min(el, er, et, eb), sp = delay[i] * 22;
        if (m === el) tx = VL[tr] - sp; else if (m === er) tx = VR[tr] + sp; else if (m === et) ty = VT[tr] - sp; else ty = VB[tr] + sp;
      }

      px[i] += (tx - px[i]) * (reduce ? 1 : 0.12);
      py[i] += (ty - py[i]) * (reduce ? 1 : 0.12);
      acc[i] += (ta - acc[i]) * 0.1;

      var a = acc[i];
      var hot = a > 0.5, ps = bg && !hot ? szb : sz;
      var al = hot ? (0.55 + a * 0.4) * dimNow : 0.62 * dimNow * (bg ? bgA : 1 + (BOOST - 1) * 0.3);
      if (mobile && (i % 9) < 4) al *= kk;
      if (al < 0.02) continue;
      var key = (hot ? 2 * AQ : 0) + (ps === sz ? 0 : AQ) + Math.min(AQ - 1, (al * AQ) | 0), path = BATCH[key] || (BATCH[key] = new Path2D()), rad = ps / 2;
      path.moveTo(px[i] + rad, py[i]); path.arc(px[i], py[i], rad, 0, 6.2832);
    }
    for (bq = 0; bq < BATCH.length; bq++) {
      if (!BATCH[bq]) continue;
      ctx.globalAlpha = Math.min(1, ((bq % AQ) + 0.5) / AQ); ctx.fillStyle = bq >= 2 * AQ ? DOT_A : DOT_I;
      ctx.fill(BATCH[bq]);
    }
    ctx.globalAlpha = 1;

    // decision boundary, drawn once the test formation is reached
    var wl = Math.min(Math.max(cur - 3, 0), 1) * Math.min(Math.max(5 - cur, 0), 1) * dimNow;   // in as the test screen arrives, out as the name re-forms for the contact screen
    if (wl > 0.02 && window.__anchor) {
      var an = window.__anchor, ang = -1.4 + Math.sin(tt * 0.6) * 0.07, L = an.R * (mobile ? 1.1 : 1.5);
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
    var lastW = W;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW && (mobile || window.matchMedia('(hover: none)').matches)) return;       // address bar showing/hiding: nothing to rebuild
      clearTimeout(rt); rt = setTimeout(function () { lastW = window.innerWidth; build(); ScrollTrigger.refresh(); }, 150);
    });

    // copy enters as each section arrives; staggered so the headline lands first
    document.querySelectorAll('main .s').forEach(function (s) {
      var items = s.querySelectorAll('.reveal');
      if (!items.length || reduce || s.classList.contains('hero')) return;
      gsap.from(items, Object.assign({ y: 34, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.09, clearProps: 'transform,opacity,filter',
        scrollTrigger: { trigger: s, start: 'top 62%', once: true } }, mobile ? {} : { filter: 'blur(10px)' }));
    });
    // underlined key words: draw the line once the word is well into view
    var marks = document.querySelectorAll('.mark');
    if (reduce || !('IntersectionObserver' in window)) marks.forEach(function (m) { m.classList.add('drawn'); });
    else {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('drawn'); io.unobserve(e.target); } }); }, { threshold: 0.9, rootMargin: '0px 0px -4% 0px' });
      marks.forEach(function (m) { io.observe(m); });
    }
    if (!reduce) gsap.from('.hero .reveal', Object.assign({ y: 26, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.1, delay: 1.4, clearProps: 'transform,opacity,filter' }, mobile ? {} : { filter: 'blur(8px)' }));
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
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches, DEF = '#ef8a3f', busy = false;
  var mood = document.getElementById('gate-mood'), moodDefault = mood.textContent;
  var skip = gate.querySelector('.gate-skip'), ci = gate.querySelector('input[type=color]'), cl = gate.querySelector('.sw-custom');
  var saved = null; try { saved = localStorage.getItem('accent'); } catch (e) {}

  // the gate opens on every visit, so offer the colour from last time as the quick way through
  function last() { return saved || DEF; }
  function syncSkip() {
    var h = last().toLowerCase(), m = gate.querySelector('.sw[data-c="' + h + '"]');
    skip.dataset.c = h; skip.textContent = 'Keep ' + (m ? m.dataset.mood : 'yours');
    if (!m) { ci.value = h; cl.style.setProperty('--c', h); }
  }
  syncSkip();

  // a still, faint starfield behind the constellation
  var field = gate.querySelector('.gate-field');
  function stars() {
    var w = gate.clientWidth, h = gate.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2), g = field.getContext('2d');
    field.width = w * d; field.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
    var ink = getComputedStyle(root).getPropertyValue('--ink-rgb').trim() || '233,237,238', seed = 11;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (var i = 0, n = Math.round(w * h / 4200); i < n; i++) {
      var z = r(); g.globalAlpha = 0.12 + z * z * 0.6; g.fillStyle = 'rgb(' + ink + ')';
      g.beginPath(); g.arc(r() * w, r() * h, 0.35 + z * z * 0.9, 0, 6.2832); g.fill();
    }
  }
  // the constellation: a line through the stars in order, laid out in real pixels so it draws on evenly
  var sky = gate.querySelector('.gate-sky'), svg = sky.querySelector('svg'), poly = svg.querySelector('polyline');
  function lines() {
    var w = sky.clientWidth, h = sky.clientHeight;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    poly.setAttribute('points', Array.prototype.map.call(gate.querySelectorAll('.sw'), function (b) {
      return (parseFloat(b.style.getPropertyValue('--x')) / 100 * w).toFixed(1) + ',' + (parseFloat(b.style.getPropertyValue('--y')) / 100 * h).toFixed(1);
    }).join(' '));
  }
  stars(); lines();
  window.addEventListener('resize', function () { if (root.dataset.gate === 'open') { stars(); lines(); } });
  window.addEventListener('accentchange', function () { if (root.dataset.gate === 'open') stars(); });

  function say(el) { mood.textContent = ''; if (!el) { mood.textContent = moodDefault; return; } var n = document.createElement('b'); n.textContent = el.dataset.mood + '. '; mood.appendChild(n); mood.appendChild(document.createTextNode(el.dataset.line)); }
  function setInert(on) { page.forEach(function (el) { el.inert = on; }); }
  function focusFirst() { gate.focus({ preventScroll: true }); }   // focus the dialog, not a star, so nothing looks pre-picked
  function open() {
    var mb = document.querySelector('.menu-btn'); if (mb && mb.getAttribute('aria-expanded') === 'true') mb.click();
    gate.classList.remove('picked'); gate.querySelectorAll('.chosen').forEach(function (c) { c.classList.remove('chosen'); });
    busy = false; syncSkip(); stars();
    root.dataset.gate = 'open'; setInert(true); focusFirst();
  }
  function finish(h) {
    window.applyAccent(h);
    saved = h; try { localStorage.setItem('accent', h); } catch (e) {}
    root.dataset.gate = 'done'; setInert(false);
    gate.style.removeProperty('--pick'); say(null);
    window.dispatchEvent(new Event('accentchange'));
    window.dispatchEvent(new Event('accentpick'));
    window.__gateDone();
  }
  // the picked star drops out of the sky towards the bottom left, the way the background stars fall, and the site opens behind it
  function pick(btn, h) {
    if (busy) return; busy = true;
    var star = btn && btn.querySelector('.sw-star');
    if (reduce || !star || !star.animate) { finish(h); return; }
    var b = star.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    var ang = 128, dist = Math.hypot(window.innerWidth, window.innerHeight) * 1.1;
    var el = document.createElement('div'); el.className = 'gate-fall'; el.style.cssText = 'left:' + x + 'px;top:' + y + 'px;--c:' + h;
    el.innerHTML = '<i></i><b></b>'; document.body.appendChild(el);
    btn.classList.add('chosen'); gate.classList.add('picked');
    el.animate([{ transform: 'rotate(' + ang + 'deg) translateX(0)' }, { transform: 'rotate(' + ang + 'deg) translateX(' + dist + 'px)' }], { duration: 1100, easing: 'cubic-bezier(.55,0,.9,.4)', fill: 'forwards' });
    el.firstChild.animate([{ transform: 'scaleX(0)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1, offset: .35 }, { transform: 'scaleX(1.6)', opacity: 1 }], { duration: 1100, fill: 'forwards' });
    setTimeout(function () { finish(h); }, 380);
    setTimeout(function () { el.remove(); btn.classList.remove('chosen'); gate.classList.remove('picked'); busy = false; }, 1200);
  }

  gate.querySelectorAll('.sw[data-c]').forEach(function (b) {
    b.addEventListener('click', function () { pick(b, b.dataset.c); });
  });
  gate.querySelectorAll('.sw').forEach(function (b) {
    function show() { gate.style.setProperty('--pick', b === cl ? ci.value : b.dataset.c); say(b); }
    function clear() { if (!busy) { gate.style.removeProperty('--pick'); say(null); } }
    b.addEventListener('pointerenter', show); b.addEventListener('focusin', show);
    b.addEventListener('pointerleave', clear); b.addEventListener('focusout', clear);
  });
  skip.addEventListener('click', function () { var m = gate.querySelector('.sw[data-c="' + skip.dataset.c + '"]'); pick(m || cl, skip.dataset.c); });
  ci.addEventListener('input', function () { gate.style.setProperty('--pick', ci.value); cl.style.setProperty('--c', ci.value); });
  ci.addEventListener('change', function () { pick(cl, ci.value); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.dataset.gate === 'open' && !busy) finish(last()); });
  document.querySelectorAll('.colour-btn, .menu-colour').forEach(function (b) { b.addEventListener('click', open); });
  if (root.dataset.gate === 'open') { setInert(true); focusFirst(); }
})();
