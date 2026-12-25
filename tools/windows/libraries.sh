#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
libraries="$1"

assemble() {
    clang --target=x86_64-pc-windows-msvc -c "$1" -o "$libraries/$2.obj"
}

archive() {
    lld-link /lib /machine:x64 "/out:$libraries/$1.lib" "$2"
}

mkdir -p "$libraries"
: > "$libraries/empty.s"
assemble start.s start
assemble "$libraries/empty.s" empty

for definitions in *.def; do archive "${definitions%.def}" "/def:$definitions"; done
archive msvcrt "$libraries/start.obj"
for library in legacy_stdio_definitions oldnames vcruntime; do
    archive "$library" "$libraries/empty.obj"
done
