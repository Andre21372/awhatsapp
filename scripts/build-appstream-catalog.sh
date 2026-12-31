#!/usr/bin/env bash
# Generate Debian DEP-11 catalog data for the already validated stable release.
set -euo pipefail
[[ $# == 3 ]] || { echo 'Usage: build-appstream-catalog.sh VERSION RELEASE_DATE APT_ROOT' >&2; exit 2; }
version=$1
released=$2
aptroot=$(realpath "$3")
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $released =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]
scriptdir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
project=$(dirname "$scriptdir")
metadata="$project/packaging/io.github.Andre21372.AWhatsapp.metainfo.xml"
appstreamcli validate --no-net "$metadata"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
out="$aptroot/dists/stable/main/dep11"
mkdir -p "$out"
# Build collection XML from the single source of metadata, then let libappstream
# serialize the standard YAML format. The desktop ID matches both release DEBs.
python3 - "$metadata" "$work/catalog.xml" "$version" "$released" <<'PY'
import sys
import xml.etree.ElementTree as ET
metadata, output, version, released = sys.argv[1:]
component = ET.parse(metadata).getroot()
assert component.findtext('launchable') == 'awhatsapp.desktop'
# Metainfo translations live on individual paragraphs, whereas collection
# translations use separate description sections.
lang_key = '{http://www.w3.org/XML/1998/namespace}lang'
description = component.find('description')
for paragraph in list(description):
    lang = paragraph.attrib.pop(lang_key, None)
    if lang:
        description.remove(paragraph)
        target = next((node for node in component.findall('description') if node.get(lang_key) == lang), None)
        if target is None:
            target = ET.SubElement(component, 'description', {lang_key: lang})
        target.append(paragraph)
ET.SubElement(component, 'pkgname').text = 'awhatsapp'
for size in (48, 64, 128):
    ET.SubElement(component, 'icon', {'type': 'cached', 'width': str(size), 'height': str(size)}).text = 'awhatsapp_awhatsapp.png'
ET.SubElement(component, 'icon', {'type': 'cached', 'width': '64', 'height': '64', 'scale': '2'}).text = 'awhatsapp_awhatsapp.png'
ET.SubElement(component, 'icon', {'type': 'remote', 'width': '128', 'height': '128'}).text = 'https://andre21372.github.io/awhatsapp/apt/dists/stable/main/dep11/awhatsapp.png'
ET.SubElement(ET.SubElement(component, 'releases'), 'release', {'version': version, 'date': released})
root = ET.Element('components', {'version': '1.0', 'origin': 'awhatsapp-stable-main'})
root.append(component)
ET.ElementTree(root).write(output, encoding='utf-8', xml_declaration=True)
PY
appstreamcli convert --format=yaml "$work/catalog.xml" "$work/catalog.yml"
appstreamcli convert --format=xml "$work/catalog.yml" "$work/roundtrip.xml"
appstreamcli validate --no-net "$work/roundtrip.xml"
for arch in amd64 arm64; do
  cp "$work/catalog.yml" "$out/Components-$arch.yml"
  gzip -n -9 -c "$out/Components-$arch.yml" > "$out/Components-$arch.yml.gz"
done
# APT's DEP-11 clients expect an archive of cached, size-specific PNG files.
for size in 48 64 128; do
  mkdir -p "$work/$size"
  gdk-pixbuf-thumbnailer -s "$size" "$project/icon.png" "$work/$size/awhatsapp_awhatsapp.png"
  tar --sort=name --mtime='@0' --owner=0 --group=0 --numeric-owner -C "$work/$size" -cf "$out/icons-${size}x${size}.tar" awhatsapp_awhatsapp.png
  gzip -n -9 -c "$out/icons-${size}x${size}.tar" > "$out/icons-${size}x${size}.tar.gz"
done
cp "$work/128/awhatsapp_awhatsapp.png" "$out/awhatsapp.png"
cp "$out/icons-128x128.tar" "$out/icons-64x64@2.tar"
cp "$out/icons-128x128.tar.gz" "$out/icons-64x64@2.tar.gz"
