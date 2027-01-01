# Changelog

Versions 0.2.2 through 0.2.8 were development previews. 0.2.9 is the first planned public release, following acceptance of the 0.2.9 preview on Zorin OS. Other desktop environments remain unverified.

## 0.2.10 — Quick reply preview (not released)
- Optional, disabled-by-default Reply action for Linux notification servers supporting actions. Opens a small local reply window, not a native inline text field.
- Require an exact conversation identifier and independently verified active conversation and empty composer; otherwise keep the normal notification or require manual reply. Never automatically retry sending.
- Disable quick reply in privacy mode, Do Not Disturb, locked sessions and active calls. Keep reply metadata temporarily in memory only.
- Add a synthetic notification test that never sends a WhatsApp message. Live WhatsApp Web and desktop acceptance is still required.

## 0.2.9 — Public release
- Includes the cumulative preview changes below. Zorin OS acceptance recorded; 73 automated tests and AMD64/ARM64 builds passed.
- Known limitation: taskbar appearance may lag after restoring a tray-hidden window on Zorin OS; exact shared Electron/desktop cause is unconfirmed.
- Approved four-command layout: Show/Hide, Settings, About, Quit (last); native monochrome action glyphs in both system themes.
- Rebuild menu on actual theme changes, cache native glyphs, keep text-only fallback. No new runtime dependencies or duplicate settings. Native desktop controls styling and placement.

## 0.2.8 — Tray preview
- First tray command changes between Show AWhatsapp and Hide AWhatsapp based on the actual main-window visibility. The four-command structure and PIN lock remain unchanged.
- Event-driven updates for show/hide/minimize/restore; seven localized labels, no duplicate toggles or polling.

## 0.2.7 — Taskbar preview
- Restore actual close-to-tray hiding on all desktops; the minimized-window optimization in 0.2.6 left the taskbar icon visible on Zorin.
- Reassert taskbar inclusion before and after remapping on X11. Desktop timing still needs live acceptance.

## 0.2.6 — Taskbar preview (superseded)
- On X11, close to tray by minimizing the same managed window with its taskbar entry suppressed; clear the hint before restoring.
- Keep the existing Wayland hide/show path and fallback on native errors. No delay timers or new windows.
- Menu and other behaviors from 0.2.5 remain unchanged. Actual desktop timing requires acceptance.

## 0.2.5 — Stability preview
- Remove the application menu bar entirely (including Alt); keep the four tray commands and retain window-local shortcuts.
- Retry only failed trusted, top-level WhatsApp Web navigations with recognized transient network errors. Retry delay increases up to 60 seconds; offline and blocked states defer rather than reload.
- Pause scheduled recovery during system sleep and resume pending recovery after waking. Refresh the unread badge and avoid reopening or reloading a healthy page.
- Guard recovery against active call windows, audible content, active downloads, capture selection, other navigations, PIN lock, termination and crashed renderers.
- Distinguish Wayland and X11 on activation; avoid imposing X11 stacking on native Wayland and preserve the maximized window state when reopening.
- Show a non-polling page-load status in the existing settings window.
- Add recovery and compositor regression tests; real call, suspend and desktop testing remains necessary.

## 0.2.4 — Performance preview
- Replace periodic settings polling with coalesced, event-driven progress updates.
- Deduplicate tray updates and bound download history; clean up completed item listeners and closed notification references.
- Add a Linux performance sampler and test protocol.

## 0.2.3 — Settings consolidation preview
- Keep the tray menu to Open, Settings, Quit and About.
- Move maintenance, download and update actions into the existing settings window.

## 0.2.2 — Taskbar preview
- Reassert taskbar visibility on restore and refresh the unread badge.
- Preserve system theme and WhatsApp's own notification sound preferences; wrapper-generated alerts are silent.

## 0.2.1 — Notifications and licensing
- Restore the main window from native and page-created notification clicks.
- Document the MIT license and third-party notices.
