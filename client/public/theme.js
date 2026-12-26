// Picks the theme before the first paint, so a dark screen never flashes white. In a file of
// its own because the page's content security policy allows no scripts inside the page.
// src/lib/device-settings.ts owns this setting.
;(function () {
  var theme = 'system'
  try {
    theme = localStorage.getItem('edutrack-theme') || 'system'
  } catch (error) {}
  var dark =
    theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
})()
