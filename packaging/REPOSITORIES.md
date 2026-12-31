# Stable Linux package repositories

The APT and RPM repositories are published via GitHub Pages from the latest non-draft, non-prerelease GitHub Release. They are separate from Flathub or the distribution's official package collections. The workflow preserves the existing release assets, checks the original hashes and package identities, signs APT metadata, and signs the copied RPMs and RPM metadata. A temporary repository signing key is used only for pull-request tests and is never deployed. The stable channel publishes the latest stable version only (not the older release history). The original GitHub release downloads remain available.

## Maintainer: one-time signing setup

Use a dedicated OpenPGP signing key, never your personal signing key. Generate it locally in an isolated `GNUPGHOME`, keep a secure, offline backup and revocation certificate, and use authenticated GitHub CLI access to set the Actions secret `REPO_SIGNING_KEY` from its armored secret export without printing it. Set the Actions variable `REPO_SIGNING_FINGERPRINT` to the 40-character uppercase fingerprint. Publish a new fingerprint in `packaging/repository-key.fingerprint` before any key rotation. Do not commit the secret key or expose it in logs. Restrict changes to main and the deployment environment to trusted maintainers. If a signing key is compromised, stop publishing, revoke it, notify users and rotate via a separately authenticated channel.

The repository owner can run `bash scripts/setup-repository-signing.sh` after reviewing the script and authenticating the official GitHub CLI (`gh auth login --hostname github.com`). It creates or reuses only a dedicated key in a private local directory, asks before uploading it to Actions secrets, and prints only the public fingerprint.

In repository Settings → Pages, select GitHub Actions as the publishing source. Run **APT and RPM repositories** from the Actions tab on main. The workflow also runs after a successful tagged Linux packages build and refreshes the metadata weekly. A failed build never replaces the live repository. APT metadata expires after 30 days; investigate failed refreshes rather than disabling expiry or signature checks.

## Installation status

The stable repository is live: <https://andre21372.github.io/awhatsapp/>. The first production deployment on 31 December 2026 published 0.2.9 for amd64/arm64 and x86_64/aarch64. The public APT index and both RPM metadata signatures were verified using the published key. Individual RPM signatures and isolated APT package discovery were verified in CI. Full installation/upgrade testing on each physical distribution remains pending. Direct downloads: <https://github.com/Andre21372/awhatsapp/releases/latest>.

**Trusted signing fingerprint:** `5D483F6F8E0B27414CDD93F3DD4C6CF6C7B293F4` ([separate fingerprint file](repository-key.fingerprint)).

### Debian, Ubuntu, Mint, Zorin OS

Download the public ASCII key from `https://andre21372.github.io/awhatsapp/keys/awhatsapp.asc`. Verify its full fingerprint using `gpg --show-keys --with-fingerprint awhatsapp.asc` against the separately published fingerprint. Install the key as `/etc/apt/keyrings/awhatsapp.asc` (mode 0644). Create `/etc/apt/sources.list.d/awhatsapp.sources` with:

```text
Types: deb
URIs: https://andre21372.github.io/awhatsapp/apt/
Suites: stable
Components: main
Architectures: amd64 arm64
Signed-By: /etc/apt/keyrings/awhatsapp.asc
```

Use only the system's architecture in `Architectures` (`dpkg --print-architecture`). Then `sudo apt update` and `sudo apt install awhatsapp`. Existing DEB installs can be upgraded without uninstalling; user profile remains untouched. Remove the source file and its keyring to stop repository updates. This does not uninstall AWhatsapp.

### Fedora and other compatible RPM distributions

After verifying the signing fingerprint, download the `awhatsapp.repo` file from `https://andre21372.github.io/awhatsapp/awhatsapp.repo` into `/etc/yum.repos.d/`. Inspect it before using it: `gpgcheck=1`, `repo_gpgcheck=1` and HTTPS URLs are required. On the first refresh, compare the proposed signing fingerprint with the separately published fingerprint. Install with `sudo dnf install awhatsapp`. Remove the source file to stop repository updates; this does not uninstall AWhatsapp. openSUSE integration requires separate testing.

## Notes

The signing key only authenticates packages from this project, not from WhatsApp or Meta. APT authenticates repository metadata and the hashes in its package indices; the original direct DEB downloads are not individually OpenPGP-signed. The RPM repository contains signed copies, so their hashes differ from the original release assets. The two architectures are built on GitHub Actions; installation and upgrades on each supported distribution require practical validation. The APT repository publishes signed DEP-11 (AppStream) catalogue entries and cached icons for both architectures, with English and Dutch descriptions. On GNOME Software/Zorin Software, refresh APT (`sudo apt update`), refresh the system AppStream cache (`sudo appstreamcli refresh --source=os --force`), and restart the software centre. Graphical visibility still depends on the client and distribution. The catalogue is updated independently of the installed package version; direct 0.2.9 packages are unchanged.
