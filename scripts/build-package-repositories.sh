#!/usr/bin/env bash
# Build only from validated stable release packages. Run in a private working directory.
set -euo pipefail
umask 022
[[ $# == 4 ]] || { echo 'Usage: build-package-repositories.sh VERSION ASSET_DIR OUTPUT_DIR FINGERPRINT' >&2; exit 2; }
scriptdir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
version=$1
assets=$(realpath "$2")
output=$(realpath -m "$3")
fingerprint=$4
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $fingerprint =~ ^[A-F0-9]{40}$ ]]
[[ ! -e $output ]] || { echo 'Output directory must not exist' >&2; exit 2; }
[[ $(gpg --batch --with-colons --list-secret-keys "$fingerprint" | awk -F: '$1=="fpr"{print $10;exit}') == "$fingerprint" ]]
mkdir -p "$output/apt/pool/main/a/awhatsapp" "$output/rpm" "$output/keys"
gpg --batch --armor --export "$fingerprint" > "$output/keys/awhatsapp.asc"
printf '%s\n' "$fingerprint" > "$output/keys/fingerprint.txt"
gpg --batch --export "$fingerprint" > "$output/keys/awhatsapp.gpg"
# Validate the selected files against the release's original checksums, without accepting paths from manifests.
verify_asset() {
  local name=$1 manifest=$2 expected actual
  expected=$(awk -v n="$name" '$2==n || $2=="*"n {print $1}' "$assets/$manifest")
  [[ $expected =~ ^[a-fA-F0-9]{64}$ && -f $assets/$name ]]
  actual=$(sha256sum "$assets/$name" | cut -d' ' -f1)
  [[ ${expected,,} == "$actual" ]] || { echo "Checksum mismatch: $name" >&2; exit 1; }
}
for arch in amd64 arm64; do
  case $arch in amd64) rpmarch=x86_64; sums=SHA256SUMS-x64.txt;; arm64) rpmarch=aarch64; sums=SHA256SUMS-arm64.txt;; esac
  deb="AWhatsapp_${version}_${arch}.deb"; rpm="AWhatsapp-${version}-${rpmarch}.rpm"
  verify_asset "$deb" "$sums"; verify_asset "$rpm" "$sums"
  [[ $(dpkg-deb -f "$assets/$deb" Package) == awhatsapp ]]
  [[ $(dpkg-deb -f "$assets/$deb" Version) == "$version" ]]
  [[ $(dpkg-deb -f "$assets/$deb" Architecture) == "$arch" ]]
  [[ $(rpm -qp --qf '%{NAME} %{VERSION} %{ARCH}' "$assets/$rpm") == "awhatsapp $version $rpmarch" ]]
  cp "$assets/$deb" "$output/apt/pool/main/a/awhatsapp/"
  mkdir -p "$output/rpm/$rpmarch"
  cp "$assets/$rpm" "$output/rpm/$rpmarch/"
  # The RPM repository contains a signed copy; the release's original remains unchanged.
  rpmsign --define "__gpg /usr/bin/gpg" --define "_gpg_name $fingerprint" --define "_gpg_path $GNUPGHOME" --addsign "$output/rpm/$rpmarch/$rpm"
  createrepo_c "$output/rpm/$rpmarch"
  gpg --batch --yes --local-user "$fingerprint" --armor --detach-sign "$output/rpm/$rpmarch/repodata/repomd.xml"
  gpgv --keyring "$output/keys/awhatsapp.gpg" "$output/rpm/$rpmarch/repodata/repomd.xml.asc" "$output/rpm/$rpmarch/repodata/repomd.xml"
  # Verify that RPM contains a trusted signature, using an isolated RPM database.
  db=$(mktemp -d); rpm --dbpath "$db" --import "$output/keys/awhatsapp.asc"
  check=$(rpmkeys --dbpath "$db" --checksig --verbose "$output/rpm/$rpmarch/$rpm")
  printf '%s\n' "$check"
  grep -Eiq 'Signature.*: OK' <<< "$check"
  rm -rf "$db"
done
(
  cd "$output/apt"
  for arch in amd64 arm64; do
    dir="dists/stable/main/binary-$arch"; mkdir -p "$dir"
    dpkg-scanpackages --arch "$arch" pool /dev/null > "$dir/Packages"
    gzip -n -9 -c "$dir/Packages" > "$dir/Packages.gz"
  done
  bash "$scriptdir/build-appstream-catalog.sh" "$version" "$(cat "$assets/release-date.txt")" "$output/apt"
  printf "Valid-Until: %s\n" "$(date -Ru -d '+30 days')" > Release.tmp
  apt-ftparchive -o APT::FTPArchive::Release::Origin=AWhatsapp \
    -o APT::FTPArchive::Release::Label=AWhatsapp \
    -o APT::FTPArchive::Release::Suite=stable \
    -o APT::FTPArchive::Release::Codename=stable \
    -o 'APT::FTPArchive::Release::Architectures=amd64 arm64' \
    -o APT::FTPArchive::Release::Components=main \
    release dists/stable >> Release.tmp
  mv Release.tmp dists/stable/Release
  gpg --batch --yes --local-user "$fingerprint" --clearsign -o dists/stable/InRelease dists/stable/Release
  gpg --batch --yes --local-user "$fingerprint" --armor --detach-sign -o dists/stable/Release.gpg dists/stable/Release
  gpgv --keyring "$output/keys/awhatsapp.gpg" dists/stable/InRelease
  gpgv --keyring "$output/keys/awhatsapp.gpg" dists/stable/Release.gpg dists/stable/Release
)
cat > "$output/awhatsapp.repo" <<'REPO'
[awhatsapp]
name=AWhatsapp Stable
baseurl=https://andre21372.github.io/awhatsapp/rpm/$basearch/
enabled=1
gpgcheck=1
repo_gpgcheck=1
gpgkey=https://andre21372.github.io/awhatsapp/keys/awhatsapp.asc
REPO
printf '<!doctype html><html lang="en"><meta charset="utf-8"><title>AWhatsapp packages</title><h1>AWhatsapp stable repositories</h1><p>Version %s</p><p><a href="keys/awhatsapp.asc">Public signing key</a> · <a href="keys/fingerprint.txt">Fingerprint</a> · <a href="https://github.com/Andre21372/awhatsapp">Installation instructions and source code</a></p></html>\n' "$version" > "$output/index.html"
touch "$output/.nojekyll"
