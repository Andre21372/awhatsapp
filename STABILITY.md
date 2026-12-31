# Stability acceptance (0.2.5–0.2.9)

## Automated behavior
- A trusted top-level page-load failure with a recognized transient Chromium network error schedules a retry. The backoff is 2, 5, 10, 20, 30 and at most 60 seconds between actual attempts. Offline or temporarily unsafe conditions are rechecked every 15 seconds only while a failed navigation is pending.
- No periodic network request is made while the page is healthy. There are no external connectivity-check services. A loaded WhatsApp page manages its own connection.
- Suspend cancels scheduled retries; resume schedules pending recovery after a short settling period, subject to network/usage guards. A healthy page is not reloaded.
- Never retry certificate, login, proxy-policy, blocked, aborted or unknown errors automatically. HTTPS certificate verification stays enabled.
- Recovery is deferred when the main window is loading, destroyed, crashed, audible, the PIN is locked, a known call window or download is active, a screen-sharing chooser is open, or the app is exiting/resetting.
- Only a generic page-load status is sent to the trusted local settings panel, with no URLs, messages, credentials or contact information. It is not proof of connectivity to WhatsApp messaging servers.
- Wayland activation is compositor-controlled. The wrapper does not force X11/native Wayland, always-on-top, focus-stealing workarounds or disable sandboxing. The desktop session check is a best-effort heuristic with explicit Ozone platform override support.

## Live acceptance matrix (broader coverage pending)
Test the same released build on GNOME (including Zorin OS), KDE Plasma, Cinnamon and XFCE, on X11 and Wayland where available. Record exact session/desktop, distribution, package and version; do not mark unsupported session combinations as passed.

| Test | Expected result |
|---|---|
| Start normally with a linked profile | Existing session loads; no extra retries. |
| Start offline, restore the network | Status indicates offline/retry; page recovers without clearing session. |
| Disconnect/reconnect after a successful login | WhatsApp's own reconnect operates; wrapper does not forcibly reload a healthy page. |
| Sleep while healthy, wake with or without network | App stays in the tray; badge catches up and session is retained. |
| Sleep during a pending load failure | No scheduled retries during sleep; backoff resumes after wake. |
| Close to tray, open again, click a desktop notification | Same window restored; taskbar icon and badge are present where supported. On X11 the icon should disappear on close and reappear promptly on opening, without a second icon; repeat at least five times. |
| Start minimized, including previously maximized window | Starts minimized; restoration retains intended window state. |
| Switch theme | Existing light/dark tray behavior remains correct. |
| Open the tray menu, in Dutch and other supported locales | Exactly Show or Hide (depending on actual window state), Settings, About, and Quit (last), no duplicate toggles or submenu. Info contains creator and version; glyphs are readable in light/dark themes where supported. |
| Press Alt, Ctrl+, and standard editing shortcuts | No menu bar appears; Settings still opens, and copy/paste remain available. |
| Active voice/video call, screen selection and large download | No automatic retry during known usage guards; effective audio/video and transfer remain functional. |
| Incorrect certificate / blocked origin | No automatic retries or security bypass; trusted origin remains enforced. |
| PIN lock, unlock, app quit, clear session | Lock defers recovery; quit/reset cancels timers and listeners; reset still requires confirmation. |
| Open settings while recovery runs, minimize/restore settings | Status updates without polling, no private data is exposed, no update while hidden. |

The tests use simulated network and compositor states; no linked WhatsApp session or real Linux GUI is available in the automated development environment. The wrapper does not inspect private WhatsApp APIs, and its audible/child-window/capture checks cannot prove the absence of every possible silent in-page call. Actual desktop and call behavior must be confirmed before claiming full compatibility. The developer accepted the 0.2.9 preview on Zorin OS; this does not assert that every matrix row has passed.

Zorin OS feedback: 0.2.5 tray and other initial checks appeared good, but the taskbar icon appeared after the window. 0.2.6 left the icon visible on close to tray. Retest both disappearance and reappearance using 0.2.7; do not treat either prior preview as accepted for taskbar behavior.

0.2.7 live test: the icon was immediately visible on the first restore but delayed later; X11 reported a normal taskbar-eligible window. AMusic showed the same delay. The exact desktop/Electron cause is not established; no further taskbar workarounds in 0.2.8.

0.2.9 acceptance: André installed the AMD64 preview and reported everything appeared good. 73 automated tests and both package builds succeeded. The release was explicitly authorized after acceptance; other environments remain unverified.
