// Points the page at the manifest matching the last-used look before Chrome reads it (see applyTheme in theme.ts),
// so an installed app's gesture bar takes the menu bar's colour. Plain script: it runs before the app loads.
try {
  var k = localStorage.getItem('et.manifest');
  var link = document.querySelector('link[rel="manifest"]');
  if (k && /^[0-9a-f]{6}-(light|dark-(warm|neutral|cool))$/.test(k) && link) link.setAttribute('href', 'manifest-' + k + '.webmanifest');
} catch (e) { /* storage blocked */ }
