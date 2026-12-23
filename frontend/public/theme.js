// Runs before the page is drawn, so a visitor who chose the light theme never sees a dark flash.
(function () {
  var theme = 'dark';
  try {
    if (localStorage.getItem('cs_theme') === 'light') theme = 'light';
  } catch (e) {
    // Storage can be blocked. The dark theme stays.
  }
  document.documentElement.dataset.theme = theme;
})();
