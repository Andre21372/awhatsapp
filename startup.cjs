'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const marker = 'X-AWhatsapp-Managed=true';

function autostartPath(env = process.env, home = os.homedir()) {
  const config = env.XDG_CONFIG_HOME && path.isAbsolute(env.XDG_CONFIG_HOME)
    ? env.XDG_CONFIG_HOME : path.join(home, '.config');
  return path.join(config, 'autostart', 'awhatsapp.desktop');
}

function desktopExec(executable) {
  if (!path.isAbsolute(executable) || /[\r\n\0]/.test(executable)) throw new Error('Invalid launcher path');
  // Escape for the Exec grammar, then for desktop-entry string parsing.
  const quoted = '"' + executable.replace(/%/g, '%%').replace(/[\\`"$]/g, '\\$&') + '"';
  return quoted.replace(/\\/g, '\\\\');
}

function entry(executable) {
  return ['[Desktop Entry]', 'Type=Application', 'Name=AWhatsapp',
    'Exec=' + desktopExec(executable), 'Icon=awhatsapp',
    'Terminal=false', 'X-GNOME-Autostart-enabled=true', marker, ''].join('\n');
}

function status(file) {
  try {
    if (!fs.lstatSync(file).isFile()) return 'foreign';
    return fs.readFileSync(file, 'utf8').split(/\r?\n/).includes(marker) ? 'enabled' : 'foreign';
  } catch (error) {
    if (error.code === 'ENOENT') return 'disabled';
    throw error;
  }
}

function setAutostart(file, enabled, executable) {
  const current = status(file);
  if (current === 'foreign') throw new Error('Existing autostart entry is not managed by AWhatsapp.');
  if (enabled) {
    const content = entry(executable);
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const tempDir = fs.mkdtempSync(path.join(path.dirname(file), '.awhatsapp-'));
    const temp = path.join(tempDir, 'entry');
    try {
      fs.writeFileSync(temp, content, { mode: 0o600, flag: 'wx' });
      if (current === 'disabled') fs.linkSync(temp, file);
      else if (status(file) === 'enabled') fs.renameSync(temp, file);
      else throw new Error('Autostart entry changed.');
    } finally { fs.rmSync(tempDir, { recursive: true, force: true }); }
  } else if (current === 'enabled') fs.unlinkSync(file);
}

function behaviorFrom(settings) {
  return { startMinimized: settings?.startMinimized === true, closeToTray: settings?.closeToTray === true };
}
function shouldHideOnClose(behavior, canReopen, quitting, resetting) {
  return behavior.closeToTray && canReopen && !quitting && !resetting;
}
module.exports = { autostartPath, desktopExec, entry, status, setAutostart, behaviorFrom, shouldHideOnClose };
