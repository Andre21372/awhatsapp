#!/usr/bin/env bash
# Run manually as the repository owner, outside CI. No private key is printed.
set -euo pipefail
umask 077
command -v gh >/dev/null || { echo 'Install the official GitHub CLI (gh) first.' >&2; exit 1; }
command -v gpg >/dev/null
gh auth status --hostname github.com >/dev/null
[[ $(gh api user --jq .login) == Andre21372 ]] || { echo 'Use the Andre21372 GitHub account.' >&2; exit 1; }
base="${XDG_DATA_HOME:-$HOME/.local/share}/awhatsapp-repository-signing"
mkdir -p -m 700 "$base"
[[ ! -L $base && $(stat -c %u "$base") == "$(id -u)" && $(stat -c %a "$base") == 700 ]] || { echo 'Signing directory must be private and owned by you.' >&2; exit 1; }
export GNUPGHOME=$(mktemp -d /tmp/awhatsapp-signing.XXXXXXXX)
trap 'gpgconf --kill gpg-agent >/dev/null 2>&1 || true; rm -rf "$GNUPGHOME"' EXIT
if [[ -f $base/signing-key.asc ]]; then
  gpg --batch --import "$base/signing-key.asc"
else
  gpg --batch --pinentry-mode loopback --passphrase '' --quick-generate-key 'AWhatsapp Repository Signing' rsa3072 sign 2y
  gpg --batch --armor --export-secret-keys > "$base/signing-key.asc"
  cp -a "$GNUPGHOME/openpgp-revocs.d" "$base/"
fi
fingerprint=$(gpg --batch --with-colons --list-secret-keys | awk -F: '$1=="fpr"{print $10;exit}')
[[ $fingerprint =~ ^[A-F0-9]{40}$ && -s $base/signing-key.asc ]]
gpg --batch --armor --export "$fingerprint" > "$base/public-key.asc"
printf '%s\n' "$fingerprint" > "$base/fingerprint.txt"
printf 'This grants GitHub Actions on Andre21372/awhatsapp use of the dedicated signing key. Continue? [y/N] '
read -r answer; [[ $answer == y || $answer == Y ]] || exit 1
gh secret set REPO_SIGNING_KEY --repo Andre21372/awhatsapp < "$base/signing-key.asc"
gh variable set REPO_SIGNING_FINGERPRINT --repo Andre21372/awhatsapp --body "$fingerprint"
printf 'Configured. Public fingerprint: %s\n' "$fingerprint"
printf 'Keep an offline backup of the private directory %s. Never share signing-key.asc.\n' "$base"
