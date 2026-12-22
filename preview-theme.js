// HERMES phone preview - dark mode, remembered on this phone and used on every page.
(function () {
  const KEY = 'hermesTheme';
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(dark) { document.documentElement.classList.toggle('dark', dark); }
  apply(saved() === 'dark');
  // Going back can show a kept copy of a page, so apply the choice again.
  window.addEventListener('pageshow', () => apply(saved() === 'dark'));
  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('themeToggle');
    if (!toggle) return;
    toggle.checked = saved() === 'dark';
    toggle.addEventListener('change', () => {
      try { localStorage.setItem(KEY, toggle.checked ? 'dark' : 'light'); } catch (e) { /* not saved */ }
      apply(toggle.checked);
    });
  });
})();
