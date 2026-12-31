#!/usr/bin/env bash
set -euo pipefail
[[ $# == 1 ]]; mkdir -p "$1"
tag=$(gh release view --repo Andre21372/awhatsapp --json tagName,isDraft,isPrerelease --jq 'select(.isDraft == false and .isPrerelease == false) | .tagName')
[[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
version=${tag#v}
gh release download "$tag" --repo Andre21372/awhatsapp --dir "$1" \
  --pattern "AWhatsapp_${version}_amd64.deb" --pattern "AWhatsapp_${version}_arm64.deb" \
  --pattern "AWhatsapp-${version}-x86_64.rpm" --pattern "AWhatsapp-${version}-aarch64.rpm" \
  --pattern SHA256SUMS-x64.txt --pattern SHA256SUMS-arm64.txt >&2
printf '%s\n' "$version"
