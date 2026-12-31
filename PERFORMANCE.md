# AWhatsapp 0.2.4 performance validation

This release optimizes the wrapper without changing WhatsApp Web itself. Chromium stays alive in the tray; its normal background animation/timer throttling stays enabled. No forced freezing, forced garbage collection, GPU disabling, network suspension or unconditional renderer shutdown is used. A real call and a real incoming message must be tested before accepting the change.

## Verified operation counts (automated, not CPU/RAM measurements)

| Scenario | 0.2.3 | 0.2.4 |
|---|---:|---:|
| Open settings, idle 60 seconds | 50 periodic full-settings IPC requests | 0 periodic requests |
| 1,000 identical refresh requests to tray image layer | 1,000 image updates | 1 image update |
| 1,000 progress notifications arriving in one scheduler burst with settings visible | settings polled every 1.2 seconds regardless of activity | 1 coalesced publication (at most once per 1.2 seconds during continuous progress) |
| Progress changes while settings are hidden/minimized | periodic settings polling could continue, subject to Chromium throttling | 0 scheduled progress publications; latest state delivered on restore |

The first two baseline values follow the previous code's 1200 ms interval and unconditional native image assignment. The new behavior is covered by automated operation-count and lifecycle tests. These figures do not represent total application CPU, RAM or power savings. Completed download records are limited to 100; active downloads are not discarded. Finished-item listeners and dismissed notification references are released. Main window geometry is saved only when it has changed.

## Real desktop comparison (Zorin OS, then GNOME/KDE/Cinnamon/XFCE)

Use the same account, Electron version, hardware, desktop session and WhatsApp Web workload; run one app version at a time. Exit via the tray before replacing the package; do not clear the profile. Record the baseline from the installed older version, then install 0.2.4 and repeat. If the immediately preceding local 0.2.3 build is unavailable, state the actual baseline (e.g. 0.2.1). Do not compare idle and busy workloads.

1. Open AWhatsapp, wait two minutes after linking/loading, and identify its main PID with `pgrep -a awhatsapp`. Choose the main process, not a process with a renderer/GPU/utility type argument.
2. From the repository directory, sample the same PID and workload for 60 seconds:

   `python3 scripts/measure-processes.py --pid MAIN_PID --seconds 60`

3. Measure three times for each condition: visible idle, minimized, closed to tray (background process still running), settings open with no download, an active download, and a real active voice/video call. Compare median CPU and memory figures. CPU is expressed relative to one core; PSS is preferable for memory and RSS may double-count shared pages. Repeat samples with substantial process churn.
4. Send a test message and reaction while in the tray; confirm the desktop notification and unread counter update and clicking the notification restores the window/taskbar. Verify actual incoming/outgoing call audio and camera, download completion/cancellation, settings updates on restore, theme change, unlock and quit. Keep the existing system/WhatsApp notification preferences.
5. For a memory-growth check repeat the same open-settings / close-settings / open-main / hide-main cycle 50 times, then leave the app idle for at least 30 minutes. Compare stable process counts and PSS; do not treat normal Chromium cache growth as a leak without evidence.

The sampler uses Linux procfs and does not transmit or inspect chats, downloads or command lines. The automated test environment has no installed Electron desktop or linked WhatsApp account, so real CPU/RAM reductions and Linux desktop/call compatibility remain unverified. No promised percentage reduction.
