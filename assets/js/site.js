(function () {
  gsap.registerPlugin(ScrollTrigger);

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvas = document.getElementById('field');
  var ctx = canvas.getContext('2d');
  var N = window.innerWidth < 768 ? 3600 : 7000;
  // background: comets (3D position, perspective-scaled) falling past invisible suns; see descent() and the draw block
  var NC = window.innerWidth < 768 ? 3 : 7, TP = window.innerWidth < 768 ? 50 : 120;
  var cox = new Float32Array(NC), coy = new Float32Array(NC), coz = new Float32Array(NC), covx = new Float32Array(NC), covy = new Float32Array(NC), covz = new Float32Array(NC), cage = new Float32Array(NC), clife = new Float32Array(NC), cprox = new Float32Array(NC), csz = new Float32Array(NC), cux = new Float32Array(NC), cuy = new Float32Array(NC), chead = new Int32Array(NC);
  var ptx = new Float32Array(NC * TP), pty = new Float32Array(NC * TP), ptvx = new Float32Array(NC * TP), ptvy = new Float32Array(NC * TP), pta = new Float32Array(NC * TP), ptl = new Float32Array(NC * TP), ptt = new Uint8Array(NC * TP);
  var GL_ION, GL_DUST, GL_COMA, GL_CORE;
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
    FS = Math.min(24, Math.max(11, Math.sqrt(W * H) / 56));      // comet size follows the screen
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
    for (var q = 0; q < NC; q++) { spawn(q, false); cage[q] = ra() * 300; }
    if (reduce) for (var wq = 0; wq < 320; wq++) descent(wq * 40, 1);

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
  function readAccent() { var cs = getComputedStyle(document.documentElement), v = cs.getPropertyValue('--dot-accent-rgb').split(',').map(Number), k = cs.getPropertyValue('--dot-ink-rgb').split(',').map(Number); if (v.length === 3 && !v.some(isNaN)) ACCENT = v; if (k.length === 3 && !k.some(isNaN)) INK_S = 'rgba(' + k.join(',') + ','; var lk = cs.getPropertyValue('--link-rgb').split(',').map(Number); if (lk.length === 3 && !lk.some(isNaN)) LINKC = lk; var bo = parseFloat(cs.getPropertyValue('--dot-boost')); if (bo > 0) BOOST = bo; SPR_A = sprite(ACCENT); SPR_I = sprite(k.length === 3 && !k.some(isNaN) ? k : [233, 237, 238]); flowerShades(); }
  // launch one comet: from a screen edge aimed near the middle (so it curves round a sun), or from the centre in the colour-pick burst
  function spawn(c, burst) {
    var an, sp;
    if (burst) { an = (c / NC) * 6.2832 + Math.random() * 0.6; sp = 4 + Math.random() * 2.5; cox[c] = W / 2; coy[c] = H / 2; }
    else {
      var side = (Math.random() * 4) | 0, u = Math.random();
      cox[c] = side === 0 ? -30 : side === 1 ? W + 30 : u * W; coy[c] = side === 2 ? -30 : side === 3 ? H + 30 : u * H;
      an = Math.atan2(H * (0.3 + Math.random() * 0.4) - coy[c], W * (0.3 + Math.random() * 0.4) - cox[c]); sp = 1.7 + Math.random() * 1.3;
    }
    covx[c] = Math.cos(an) * sp; covy[c] = Math.sin(an) * sp;
    csz[c] = 0.45 + Math.pow(Math.random(), 1.8) * 1.7;                     // random size: mostly small ones, the odd big one
    coz[c] = 0.3 + Math.random() * 1.7; covz[c] = (Math.random() - 0.5) * 0.004;
    cage[c] = 0; clife[c] = 900 + Math.random() * 600; cprox[c] = 0.3; cux[c] = -Math.cos(an); cuy[c] = -Math.sin(an);
    for (var j = 0; j < TP; j++) { pta[c * TP + j] = 1; ptl[c * TP + j] = 0; }
  }
  // one step: each comet feels the pull of 4 drifting invisible suns (plus one under the cursor), throws off an ion tail and a dust tail
  function descent(time, dt) {
    var tt = time * 0.001, m = Math.min(W, H), G = 1100 * (m / 800), c, w, j;
    if (bloomPending) { bloomPending = false; for (c = 0; c < NC; c++) spawn(c, true); }       // colour chosen: all comets leave the centre together
    var wx = [], wy = [], wg = [], we = [];
    for (w = 0; w < 4; w++) { wx.push(W * (0.5 + 0.36 * Math.sin(tt * 0.05 * (w + 1) + w * 2.1 + 1.2))); wy.push(H * (0.5 + 0.34 * Math.cos(tt * 0.04 * (w + 2) + w * 1.3 + 0.9))); wg.push(G); we.push(m * 0.1); }
    if (mouse.x > -999) { wx.push(mouse.x); wy.push(mouse.y); wg.push(G * 0.5); we.push(m * 0.05); }
    for (c = 0; c < NC; c++) {
      var ax = 0, ay = 0, best = 1e12, bx = 0, by = 0, x = cox[c], y = coy[c];
      for (w = 0; w < wx.length; w++) {
        var dx = wx[w] - x, dy = wy[w] - y, r2 = dx * dx + dy * dy, d2 = r2 + we[w] * we[w], inv = wg[w] / (d2 * Math.sqrt(d2));
        ax += dx * inv; ay += dy * inv;
        if (r2 < best) { best = r2; bx = dx; by = dy; }
      }
      var vx = covx[c] + ax * dt, vy = covy[c] + ay * dt, sp = Math.hypot(vx, vy);
      if (sp > 7) { vx *= 7 / sp; vy *= 7 / sp; }
      covx[c] = vx; covy[c] = vy; cox[c] += vx * dt; coy[c] += vy * dt; coz[c] += covz[c] * dt;
      if (coz[c] < 0.2 || coz[c] > 2.2) covz[c] = -covz[c];
      cage[c] += dt;
      var dist = Math.sqrt(best) + 1, ux = -bx / dist, uy = -by / dist, prox = Math.min(1, Math.max(0.25, 1.1 - dist / (m * 0.6)));   // tails point away from the nearest sun and grow as it gets close
      cux[c] = ux; cuy[c] = uy; cprox[c] += (prox - cprox[c]) * 0.04;
      var nI = Math.floor(cprox[c] * 3 * csz[c] + Math.random()), nD = Math.floor(cprox[c] * 2 * csz[c] + Math.random()), k, o;
      for (k = 0; k < nI + nD; k++) {
        o = c * TP + chead[c]; chead[c] = (chead[c] + 1) % TP;
        var ion = k < nI, ang = (Math.random() - 0.5) * (ion ? 0.07 : 0.5), ca = Math.cos(ang), sa = Math.sin(ang), rx = ux * ca - uy * sa, ry = ux * sa + uy * ca;
        ptx[o] = x + (Math.random() - 0.5) * 3; pty[o] = y + (Math.random() - 0.5) * 3; pta[o] = 0; ptt[o] = ion ? 0 : 1;
        if (ion) { ptvx[o] = rx * (2.4 + Math.random() * 1.2); ptvy[o] = ry * (2.4 + Math.random() * 1.2); ptl[o] = (50 + Math.random() * 25) * (0.7 + csz[c] * 0.3); }                        // ion: fast, dead straight
        else { ptvx[o] = vx * 0.8 + rx * 0.35; ptvy[o] = vy * 0.8 + ry * 0.35; ptl[o] = (85 + Math.random() * 40) * (0.7 + csz[c] * 0.3); }                                              // dust: carries the comet's motion, so it lags and curves
      }
      for (j = c * TP; j < c * TP + TP; j++) {
        if (pta[j] >= ptl[j]) continue;
        if (ptt[j] === 1) { ptvx[j] += ux * 0.006 * dt; ptvy[j] += uy * 0.006 * dt; }
        ptx[j] += ptvx[j] * dt; pty[j] += ptvy[j] * dt; pta[j] += dt;
      }
      if (cage[c] > clife[c] || cox[c] < -250 || cox[c] > W + 250 || coy[c] < -250 || coy[c] > H + 250) spawn(c, false);
    }
  }
  // comet colours: several shades of the chosen colour, nudged in lightness and hue so the bed isn't one flat tone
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
    GL_ION = glow(FLC[light ? 3 : 4], false); GL_DUST = glow(FLC[light ? 1 : 1], false); GL_COMA = glow(FLC[2], false); GL_CORE = glow(core, true);
  }
  var bloomPending = true, FS = 14;
  window.addEventListener('accentpick', function () { bloomPending = true; });
  readAccent();
  window.addEventListener('accentchange', readAccent);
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

    // background comets: only where the hero and the closing screen are, so the middle beats stay clean
    var amb = Math.min(1, 0.5 + Math.max(0, 1 - cur * 1.4) * 0.5 + Math.max(0, (cur - 4.2) * 0.65));
    if (amb > 0.01) {
      if (!reduce) descent(time, 1);
      var lightT = document.documentElement.dataset.theme === 'light';
      ctx.save(); ctx.globalCompositeOperation = lightT ? 'source-over' : 'lighter';           // additive light on dark, plain ink on the light page
      for (var a1 = 0; a1 < NC; a1++) {
        var zc = coz[a1], dsc = 1 / (0.55 + zc * 0.75), fade = Math.min(1, cage[a1] / 40, (clife[a1] - cage[a1]) / 60), al = fade * amb * Math.min(BOOST, 1.6) * (1.15 - zc * 0.35);
        if (fade <= 0) continue;
        for (var pj = a1 * TP; pj < a1 * TP + TP; pj++) {
          if (pta[pj] >= ptl[pj]) continue;
          var tl = pta[pj] / ptl[pj], isD = ptt[pj] === 1, rr = FS * (isD ? 0.55 : 0.32) * (0.6 + tl * (isD ? 2.4 : 1.6)) * dsc * csz[a1];
          ctx.globalAlpha = Math.min(1, Math.pow(1 - tl, 1.6) * (isD ? 0.2 : 0.3) * al * (0.5 + cprox[a1]));
          ctx.drawImage(isD ? GL_DUST : GL_ION, ptx[pj] - rr, pty[pj] - rr, rr * 2, rr * 2);
        }
        var rc = FS * 1.7 * dsc * csz[a1] * (0.8 + cprox[a1] * 0.7), rk = FS * 0.42 * dsc * Math.sqrt(csz[a1]);
        ctx.globalAlpha = Math.min(1, 0.6 * al); ctx.drawImage(GL_COMA, cox[a1] - rc, coy[a1] - rc, rc * 2, rc * 2);
        ctx.globalAlpha = Math.min(1, 0.95 * al); ctx.drawImage(GL_CORE, cox[a1] - rk, coy[a1] - rk, rk * 2, rk * 2);
      }
      ctx.globalAlpha = 1; ctx.restore();
    }
    var ex = fx[fa0], ey = fy[fa0], ea = fa[fa0], gx = fx[fb0], gy = fy[fb0], ga = fa[fb0];
    var drift = (fa0 === 1 || fb0 === 1) ? 5 : 1.4;
    var k64;
    for (k64 = 0; k64 < 64; k64++) { SINT[k64] = Math.sin(tt * 0.8 + k64); COST[k64] = Math.cos(tt * 0.7 + k64 * 1.3); }     // shared drift phases: 128 trig calls a frame instead of thousands
    var mouseOn = mouse.x > -999 && !reduce, skipHidden = mobile && kk < 0.02 && !reduce;

    for (var i = 0; i < N; i++) {
      var ti = Math.min(Math.max(T * (1 + sx) - sx * delay[i], 0), 1);
      ti = ti * ti * (3 - 2 * ti);
      var bg = (i & 3) === 3, dr = (bg ? 7 : drift) * (1 - kk * 0.72);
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
    window.dispatchEvent(new Event('accentpick'));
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
