// Read the single local preference before the browser paints the page.
try {
  if (localStorage.getItem('offset-theme') === 'light') {
    document.documentElement.dataset.theme = 'light';
    document.querySelector('meta[name="theme-color"]').content = '#f8f8f8';
  }
} catch { /* Private storage is optional. */ }
