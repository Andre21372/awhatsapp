# AWhatsapp

![AWhatsapp icon](icon.png)

AWhatsapp is an **unofficial** desktop wrapper for [WhatsApp Web](https://web.whatsapp.com/) for Linux. It is not affiliated with WhatsApp or Meta. It uses the actual web service, not a recreation, and has an original green chat-bubble A icon.

## Install

GitHub Actions builds x86_64 and ARM64 packages. Download the matching artifact from a successful **Linux packages** workflow run and extract it first.

| Distribution | Package | Installation |
| --- | --- | --- |
| Zorin OS, Ubuntu, Debian, Linux Mint | .deb | `sudo apt install ./AWhatsapp_*.deb` |
| Fedora, openSUSE | .rpm | `sudo dnf install ./AWhatsapp-*.rpm` (Fedora) or `sudo zypper install ./AWhatsapp-*.rpm` (openSUSE) |
| Arch, Manjaro, other Linux | AppImage | `chmod +x AWhatsapp*.AppImage`, then run the file |

AppImage may require system FUSE support. DEB and RPM installations add AWhatsapp to the application menu. AppImage desktop integration depends on your distribution. Do not disable your Chromium sandbox to run this app.

On first launch, follow the link-device instructions displayed by WhatsApp Web. Login data stays in a separate persistent Electron profile; it is not shared with your default browser. Use the Settings menu in the AWhatsapp system tray icon for permissions and notifications, Ctrl+R to reload, or the tray menu to clear the local session. To revoke the linked device on WhatsApp servers, use Linked devices on your phone.

## Features
- Independent window, own icon and separate persistent session.
- Notifications via Electron/OS, file selection and downloads via Chromium.
- Links to other HTTPS/HTTP sites open in the default browser.
- System tray with a theme-aware monochrome AWhatsapp icon, settings, reload, session reset and explicit quit; the window menu is hidden by default (Alt reveals it).
- Context isolation, Chromium renderer sandbox, no Node bridge, certificate validation, restricted permission requests.
- No additional telemetry, proxies or third-party messaging API.

## Development

Requires Node.js 24 and npm, plus Linux build tools.

```sh
npm install
npm test
npm start
npm run dist
```

On Debian/Ubuntu install rpm and fakeroot to build all formats. GitHub Actions builds the AppImage, DEB and RPM formats; it does not automatically publish a public release. The first successful npm installation should be used to commit a package-lock.json and switch CI to npm ci.

## Status (0.1.5)

Initial prototype. Policy unit tests cover origin validation, permissions, external URLs and user agent handling. User-reported testing on Zorin OS: DEB installation, login, reopening, desktop notifications and taskbar badge appear to work. Attachments, audio/video calling and testing other distributions remain open. Calling and other capabilities depend on what WhatsApp Web supports. No official WhatsApp affiliation or endorsement.

## License

MIT for the AWhatsapp wrapper and original icon. WhatsApp Web and its content remain the property of their respective owners; Electron and Chromium have their own licenses.

## Notifications and calling (0.1.2)

- The taskbar badge follows WhatsApp Web's document-title unread count (typically unread chats, not individual messages). A compatible Linux dock is required. Zorin Dash supports the launcher badge API; some desktops may add their own notification count to the application count.
- Open **System tray > Settings > Notifications**, including a native test notification and a temporary badge test (3 for 10 seconds). If Web notifications do not appear, enable the optional generic unread-activity notifications. This option alerts on an increase while the app is unfocused, may duplicate Web notifications, and may not respect muted chats. It does not read or store chat content.
- In **System tray > Settings > Permissions**, explicitly allow microphone and/or camera, then retry the call; reload WhatsApp if necessary. Permissions are scoped to web.whatsapp.com and can be revoked in the menu (end an active call before revoking). The app also supports sandboxed same-origin call windows.
- Calling depends on WhatsApp Web's account-specific rollout. Test real calls, webcam, microphone and incoming calls on your desktop before relying on them.

### Startup and background operation

From the AWhatsapp tray icon, open **Settings** to independently enable starting at login, starting minimized, and closing to the tray. All three are off by default. Autostart uses a per-user XDG desktop entry and supports installed packages and AppImages (keep the AppImage at its selected location). Close to tray keeps the app running for notifications; use **Quit AWhatsapp** to exit completely. Tray support depends on the Linux desktop; if the tray is not visible, relaunch AWhatsapp to reopen the window and use Alt to access the fallback menu.

The system tray icon follows the OS color theme automatically (dark icon on light themes, white icon on dark themes), updating while the application runs. A subtle contrasting outline remains visible if the panel uses a different background from the OS theme. The regular green application icon is unchanged.
