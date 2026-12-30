'use strict';

function iconName(dark) {
  return dark ? 'tray-dark.png' : 'tray-light.png';
}

// Watch only the system theme; do not override the OS or WhatsApp Web's theme.
function watchTrayTheme(theme, changeImage) {
  let previous = theme.shouldUseDarkColors;
  const update = () => {
    const next = theme.shouldUseDarkColors;
    if (next === previous) return;
    changeImage(iconName(next));
    previous = next;
  };
  theme.on('updated', update);
  return () => theme.removeListener('updated', update);
}

module.exports = { iconName, watchTrayTheme };
