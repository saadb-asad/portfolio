/* Blog pages: the light/dark toggle (same behaviour as the home page). */
(function () {
  var b = document.querySelector('.theme-toggle');
  if (!b) return;
  function sync() { var l = document.documentElement.dataset.theme === 'light'; b.textContent = l ? 'Dark' : 'Light'; b.setAttribute('aria-label', 'Switch to ' + (l ? 'dark' : 'light') + ' theme'); }
  sync();
  b.addEventListener('click', function () {
    var n = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = n;
    try { localStorage.setItem('theme', n); } catch (e) {}
    sync();
  });
})();
