# AWhatsapp

[🇳🇱 Nederlandse handleiding](README.nl.md)

<img src="icon.png" alt="AWhatsapp logo" width="100">

**An unofficial WhatsApp Web desktop app for Linux.** AWhatsapp wraps the genuine [WhatsApp Web](https://web.whatsapp.com/) service in a dedicated Electron window with Linux desktop integration. It is not affiliated with WhatsApp or Meta.

**Developer:** André Scheermeijer · **License:** MIT · **Version:** 0.2.9

## Signed package repositories

The [stable APT and RPM repositories](https://andre21372.github.io/awhatsapp/) publish official packages for AMD64 and ARM64. Add the relevant repository once to install and receive updates through your package manager. Follow the [installation and signing-key verification instructions](packaging/REPOSITORIES.md). [GitHub Releases](https://github.com/Andre21372/awhatsapp/releases/latest) remains available for direct downloads.

## Features

- Persistent WhatsApp login, independent of your regular browser.
- Desktop notifications and unread-chat count on compatible taskbars.
- System tray with automatic light/dark icon, settings, and background operation.
- Optional launch at login, start minimized, and close to tray.
- Microphone and camera permission controls; calls depend on WhatsApp Web availability.
- File selection and downloads through Chromium; external web links open in your default browser.
- Tray menu follows the preferred system language (Dutch, English, German, French, Spanish, Italian and Portuguese; English fallback).
- Info dialog with version and developer information.
- Central native settings window, remembered window geometry and zoom, system-language spelling dictionaries, optional PIN lock and privacy screen, Do Not Disturb, download history, screen sharing and release-check support.

## Experimental: quick reply (0.2.10 preview)

This is a development preview; stable packages and installation instructions remain at 0.2.9.
1. Open Settings → Notifications and enable **Quick reply (preview)**.
2. Select **Quick reply** under Test notifications. Click Reply in the desktop notification, enter test text and submit: nothing is sent to WhatsApp.
3. Receive a message while AWhatsapp is hidden in the tray. If the real notification offers Reply, try the small local reply window.
4. If the button is absent or the destination cannot be verified, open the chat and reply manually. Always verify actual delivery; a failed attempt may leave a draft.

Requires desktop notification actions and a recognizable WhatsApp Web conversation identifier. Native inline input is not provided. Disabled by default and unavailable in privacy mode, Do Not Disturb, locked sessions and active calls. No message content is saved to disk by this feature. Live acceptance on Zorin OS and other desktops is still pending.

## Download

1. Open [GitHub Releases](https://github.com/Andre21372/awhatsapp/releases/latest) and choose a package from Assets.
2. Check your architecture with `uname -m` (or `dpkg --print-architecture` on Debian-based systems): `x86_64` / `amd64` or `aarch64` / `arm64`. Do not install an ARM64 package on an AMD64 system.
3. Choose DEB for Debian-based distributions, RPM for compatible RPM-based distributions, or AppImage where supported. Download the matching architecture's SHA256SUMS file as well.
4. In the download folder run `sha256sum --ignore-missing -c SHA256SUMS-x64.txt` (or `SHA256SUMS-arm64.txt`). The downloaded package(s) must report OK before installation.

Development previews remain available from successful [GitHub Actions builds](https://github.com/Andre21372/awhatsapp/actions/workflows/build.yml) as ZIP artifacts, not official releases. Checksums verify the downloaded bytes but are not independent digital signatures.

## Installation

Open a terminal in the folder containing the downloaded package. Choose **one** package format. Replace the example version with the actual downloaded version.

### Zorin OS, Ubuntu, Debian, Linux Mint (.deb)

```bash
sudo apt install ./AWhatsapp_0.2.9_amd64.deb
```

For ARM64 use the package ending in `_arm64.deb`. AWhatsapp appears in the application launcher; alternatively run `awhatsapp` without sudo.

### Fedora (.rpm)

```bash
sudo dnf install ./AWhatsapp-*.rpm
```

### openSUSE (.rpm)

```bash
sudo zypper install ./AWhatsapp-*.rpm
```

The RPM commands assume only one matching RPM in the download folder.

### Arch Linux, Manjaro and other distributions (AppImage)

If the distribution supports AppImage, move the AppImage to a permanent folder and make it executable. From a folder containing only the selected AWhatsapp AppImage:

```bash
chmod +x AWhatsapp*.AppImage
./AWhatsapp*.AppImage
```

AppImage may require compatible FUSE support. Desktop menu integration depends on your distribution. Do not disable Chromium's sandbox or run the application as root to work around startup problems.

## First use

1. Open AWhatsapp from the application menu or launch the AppImage.
2. Follow WhatsApp Web's instructions to link your phone (usually **Linked devices** → **Link a device**, then scan the QR code).
3. Reopen the app to confirm your login is retained.

The app uses a separate persistent Electron profile. It does not import cookies from your browser. WhatsApp Web functionality and account limits are determined by WhatsApp.

## System tray and settings

Click the AWhatsapp icon in the system tray (the notification area of the desktop panel). The context menu contains only **Show AWhatsapp** (hidden/minimized) or **Hide AWhatsapp** (visible), **Settings**, **About AWhatsapp** and **Quit**. The five original glyphs (show, hide, settings, about, quit) follow the light/dark system theme. Native desktops control the actual menu appearance and icon placement. All configuration and maintenance actions (including downloads, updates, reload, session reset and help) are in the single Settings window. There is no application menu bar, including when pressing Alt. If the system tray is unavailable, use **Ctrl+,** in the main window to open Settings.

| Setting | What it does |
| --- | --- |
| Start on system startup | Launch AWhatsapp upon signing into your Linux desktop. |
| Start minimized | Start with the window minimized. |
| Close to system tray | Hide the window when you close it, keeping WhatsApp active for notifications. |

All three options are independently configurable and off by default. To exit completely, choose **Quit**. For AppImage autostart, keep the executable at the same path. If your desktop lacks a visible tray, launch AWhatsapp again to restore the existing window; do not enable close-to-tray if you cannot reopen it reliably.

The tray icon changes automatically according to the system's light/dark color preference. The normal green launcher icon stays unchanged.

| Light theme | Dark theme |
| --- | --- |
| <img src="tray-light.png" alt="Dark tray icon" width="40"> | <img src="tray-dark.png" alt="Light tray icon" width="40"> |

## Notifications and unread badge

- Enable notification preferences in WhatsApp Web and ensure your Linux desktop allows notifications.
- Go to **Tray → Settings → Notifications → Test desktop notification** to check native notifications.
- Use **Test taskbar badge (10 seconds)** to display a temporary counter of 3, then restore the actual count.
- The badge uses WhatsApp Web's unread-chat title counter (not necessarily the number of individual messages). A compatible taskbar/dock is required.
- Optional **Extra notifications for unread chats** produces a generic alert when the unread count increases while AWhatsapp is unfocused. It may duplicate normal alerts and may not respect muted chats. Leave it off if normal notifications work.

When AWhatsapp is completely terminated it cannot receive desktop alerts. Keep it running in the background if you want notifications.

## Voice and video calls

Open **Tray → Settings → Calls and video**, enable the microphone and/or camera, then confirm. Permissions are restricted to WhatsApp Web and may be revoked later (end active calls first). Reload WhatsApp if needed. Check your microphone and webcam in the Linux sound/device settings, too.

Calling depends on the features available in WhatsApp Web for your account and on Linux hardware support. Screen sharing requests require a trusted page, user gesture and explicit screen/window selection. Linux portal and WhatsApp Web support vary; system-audio sharing is not supplied. Voice/video calling is not yet confirmed on all systems; AWhatsapp cannot enable a feature unavailable in WhatsApp Web.

## Updating

1. Quit AWhatsapp fully through the tray.
2. Download and extract the newer successful build for your architecture.
3. Install the new DEB/RPM using the same installation command, or replace the existing AppImage at the same location.
4. Open AWhatsapp again and check **About AWhatsapp**.

For the DEB package you can check the installed version using:

```bash
dpkg-query -W awhatsapp
```

Updates normally preserve the linked session and local preferences. Do not uninstall or delete the profile first. Use **Settings → Updates → Check** to compare with the latest accessible GitHub release. Opt-in automatic checks run on startup. A private repository is not accessible to an unauthenticated update check; in that case use **View builds**. Updates are never installed automatically.

## Uninstalling and session reset

Turn off **Start on system startup** and quit before uninstalling. On Debian-based systems run `sudo apt remove awhatsapp`; on Fedora `sudo dnf remove awhatsapp`; on openSUSE `sudo zypper remove awhatsapp`. For AppImage, delete the executable after disabling autostart.

To clear local WhatsApp session data, use **Settings → Maintenance and help → Clear local login session** before removing the app. You will need to link the phone again. This is separate from revoking the linked device on WhatsApp servers via **Linked devices** on your phone. Package removal does not automatically erase your user profile.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| Download is not available | Wait for a successful build, sign into GitHub, and select the correct artifact. |
| No tray icon | Check that your Linux shell supports system tray/AppIndicators. Press Ctrl+, inside the main window to access Settings. |
| No desktop notifications | Check desktop permission and Do Not Disturb, then use the built-in test. |
| Badge missing | Use the badge test; some Linux docks do not support numeric badges. |
| Microphone/camera blocked | Enable the device via Settings → Calls and video and reload. Check the OS device. |
| QR code reappears | Link the device again; verify that your profile was not cleared. |
| AppImage does not open | Verify permissions and FUSE compatibility; use the native package if available. |

## Development

Requires Node.js 24 and npm. On Debian/Ubuntu install RPM and fakeroot tools to build every format.

```bash
git clone https://github.com/Andre21372/awhatsapp.git
cd awhatsapp
npm install
npm test
npm start
npm run dist
```

GitHub Actions builds x64 and ARM64 DEB, RPM and AppImage artifacts. Branch builds are preview artifacts. Pushing a matching version tag (for example `v0.2.9`) builds and publishes the packages to a versioned GitHub release within the existing repository visibility.

### Security and privacy

The wrapper uses isolated, sandboxed web content without Node integration. A narrowly scoped notification activation bridge only requests window focus; it handles no message data. HTTPS certificate validation stays enabled; microphone and camera permissions are restricted to WhatsApp Web. The badge reads only the document title, not chat content. The wrapper does not add telemetry, proxies or third-party messaging APIs. WhatsApp's own processing and terms still apply.

### Validation status

AWhatsapp 0.2.9 passed 73 automated regression tests and both AMD64 and ARM64 package builds. The developer installed and accepted the preview on Zorin OS, including the revised system tray menu. Other distributions, ARM64 installation, GNOME/KDE/Cinnamon/XFCE combinations, real calls, attachments, sleep recovery and exact taskbar timing require broader hands-on validation. This is an early 0.x release and does not claim complete Linux compatibility.

## License and credits

AWhatsapp is developed by **André Scheermeijer** and licensed under the [MIT License](LICENSE). Copyright © 2026 André Scheermeijer. WhatsApp Web and third-party components remain the property of their respective owners. See [Third-party notices](THIRD_PARTY_NOTICES.md), [Branding guidelines](TRADEMARKS.md), [Contributing](CONTRIBUTING.md) and [Security policy](SECURITY.md).

## Extended desktop settings (0.2.2)

Open **Tray → Settings** or press Ctrl+, in the main window to manage startup, notifications, permissions, zoom, spelling, privacy, PIN, downloads and update checking. Window size/position and zoom are saved locally; Wayland compositors may manage window positions themselves. The tray badge displays 1–9 or 9+; the compatible taskbar counter remains unchanged.

- **Do not disturb:** disables new app fallback notifications and denies new web notification permission requests while enabled. Existing OS notifications and call sounds are not guaranteed to be suppressed; use the desktop’s Do Not Disturb for complete system muting.
- **Privacy:** conceals the chat view while the window is unfocused; it is not encryption or protection against screenshots or other local programs.
- **PIN:** optional 4–12 digit PIN, salted scrypt hash, rate-limited retries, manual lock and startup lock. It does not encrypt the WhatsApp profile or end active voice/video streams; end calls before locking. Do not lose the PIN. A local person with access to the profile could bypass this convenience lock.
- **Downloads:** choose a suggested destination, confirm the normal save dialog, monitor progress, cancel and reveal completed files in their folder. History stays in memory for the current session; clearing it never deletes files.
- **Spell check:** follows available system-language dictionaries and provides suggestions in editable fields.
- The new local settings panel uses Dutch or English; the system tray menu remains translated in seven languages.

### Notification activation

Clicking a regular page-created WhatsApp Web notification, native test notification or fallback alert requests that AWhatsapp restore its window and come to the foreground. An enabled PIN lock still requires unlocking. The original notification and its web click handlers remain intact. Service-worker notifications are not intercepted, and Linux desktop/Wayland focus policies may limit raising a window.

### Tray reopening and notification sound (0.2.2)

- System light/dark theme remains automatic. Opening AWhatsapp from the tray explicitly restores its taskbar entry and refreshes the unread badge, subject to desktop window-manager support.
- Configure message notification sounds within WhatsApp Web itself. AWhatsapp does not duplicate WhatsApp settings. Wrapper-generated test and extra unread alerts request silent desktop notifications; native WhatsApp notifications and call audio are left unchanged. Linux notification preferences remain authoritative.

### Performance (0.2.4)

- No periodic polling in the settings window; visible download progress is updated on changes and coalesced, with no scheduled notifications while the settings window is hidden.
- Tray image/menu updates are deduplicated; unchanged window geometry is not written again. Completed download history is bounded and finished download listeners are released.
- WhatsApp Web keeps running in the tray with standard Chromium background throttling. Notifications, badge and call handling are not intentionally suspended. Actual desktop CPU/RAM savings and calls still need desktop testing. See [performance comparison and test procedure](PERFORMANCE.md).

### Stability (0.2.5)

- Recognized transient main-page load failures are retried with bounded backoff. Offline and unsafe states defer recovery; certificates and unknown failures are not bypassed. A loaded WhatsApp page is not automatically reloaded merely because the system goes offline or wakes up.
- Sleep pauses pending retry attempts; resume refreshes the unread badge and retries only a failed navigation. Wayland-aware activation avoids forcing X11 stacking and the app preserves the prior maximized state.
- **Settings → Maintenance and help → Page status** reports page-load/recovery status, not the messaging-server connection. See [stability acceptance tests](STABILITY.md) and [Changelog](CHANGELOG.md). Desktop acceptance and real call tests remain open.

### Taskbar restoration (0.2.7 preview)

Close to tray actually hides the window on every desktop. On X11 the taskbar inclusion hint is applied before and after showing it. The 0.2.6 minimized-window approach was rejected after Zorin OS kept the taskbar icon visible. Exact icon timing is controlled by the desktop and requires live acceptance.

The tray visibility command affects the main window only and does not quit the app. It works independently of the automatic close-to-tray preference. The PIN-locked menu retains only Open and Quit.

Known Zorin OS limitation: the taskbar icon can appear later than the restored window. The same behavior was observed in AMusic; the exact shared Electron/desktop cause is not confirmed.
