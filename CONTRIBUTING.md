# Contributing to AWhatsapp

Thanks for helping improve this independent Linux desktop app.

- Search existing issues before opening a new one. Include AWhatsapp version, distro, desktop environment, X11/Wayland, expected and actual behavior, and reproduction steps. Remove chat content, phone numbers, QR codes, cookies and tokens.
- Discuss larger changes in an issue before implementation. Fork the repository, create a focused branch, and open a pull request against main. Keep changes small and describe tests and known limitations.
- With Node.js 24 and npm, run `npm install`, `npm test` and `npm start`. For package builds, follow the README. Test installation, login persistence, tray actions, notifications and relevant settings on your desktop where possible.
- Keep remote web content sandboxed, restrict permissions to WhatsApp Web, validate IPC sender and payload, and do not introduce telemetry or collect private messages. Add regression tests and update both README languages when behavior changes.
- Contribute only material you are entitled to submit under the project's MIT license. Keep third-party notices and identify any additional dependencies and their licenses.

Report suspected vulnerabilities privately as described in [SECURITY.md](SECURITY.md).
