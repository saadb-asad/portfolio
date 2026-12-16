/* Background dither for the home page (the blog pages leave it out): an ordered (Bayer 8x8) dither of a glow rising from the bottom of
   the screen, in the accent colour. It only changes with height, so it is drawn once into an 8px-wide strip that repeats across
   the page (body::before in main.css) and costs nothing while scrolling. Redrawn when the theme, the accent or the height changes. */
(function () {
  var B = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  var root = document.documentElement, last = '';
  function draw() {
    var rgb = getComputedStyle(root).getPropertyValue('--dot-accent-rgb').split(',').map(Number), light = root.dataset.theme === 'light';
    if (rgb.length !== 3 || rgb.some(isNaN)) rgb = [239, 138, 63];
    var h = Math.ceil(window.innerHeight / 2), key = rgb.join() + light + h;      // one strip pixel is a 2px square on screen
    if (key === last) return;
    last = key;
    var c = document.createElement('canvas'); c.width = 8; c.height = h;
    var g = c.getContext('2d'), img = g.createImageData(8, h), a = Math.round((light ? 0.18 : 0.24) * 255);
    for (var y = 0; y < h; y++) {
      var t = Math.min(Math.max((y / h - 0.4) / 0.6, 0), 1), d = t * t * (3 - 2 * t) * 0.42;    // nothing in the top 40%, about 40% of the dots lit at the very bottom
      for (var x = 0; x < 8; x++) {
        if (d <= (B[(y & 7) * 8 + x] + 0.5) / 64) continue;
        var o = (y * 8 + x) * 4;
        img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = a;
      }
    }
    g.putImageData(img, 0, 0);
    root.style.setProperty('--dither', 'url(' + c.toDataURL() + ')');
  }
  draw();
  var rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(draw, 200); });
  window.addEventListener('accentchange', draw);
  new MutationObserver(draw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
})();
