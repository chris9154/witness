#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

target="${1:-native}"
root="$PWD"
source="$root/build/source"
export PATH="$PATH:$HOME/.blood/bin"
export BLOOD_NO_RELR=1

build_program() {
    cd "$source"
    blood pkg fetch --offline > /dev/null 2>&1 || blood pkg fetch
    blood build witness.main --release "$@"
    cd "$root"
}

case "$target $(uname -sm)" in
    "native Darwin arm64" | "native Linux x86_64" | "linux "* | "windows "*) ;;
    "native "*)
        echo "Witness runs on Macs with Apple chips and on Linux and Windows with x86-64" >&2
        exit 2
        ;;
esac

tools/source.sh "$source"
case "$target" in
    native)
        build_program -o "$root/build/witness"
        if [ "$(uname)" = Darwin ]; then tools/metal.sh; fi
        ;;
    linux)
        system="$root/build/linux/root"
        libraries="$system/usr/lib"
        tools/linux/libraries.sh "$libraries"
        linker="$(command -v ld.lld)"
        CCC_OVERRIDE_OPTIONS="# ^--sysroot=$system ^-B$libraries ^-L$libraries"
        CCC_OVERRIDE_OPTIONS+=" ^--ld-path=$linker ^-Wl,--fatal-warnings"
        export CCC_OVERRIDE_OPTIONS
        build_program --target x86_64-unknown-linux-gnu -o "$root/build/linux/witness"
        ;;
    windows)
        tools/windows/libraries.sh "$root/build/windows/lib"
        export LIB="$root/build/windows/lib"
        build_program --target x86_64-pc-windows-msvc -o "$root/build/windows/witness.exe"
        ;;
    *)
        echo "usage: tools/build.sh [linux | windows]" >&2
        exit 2
        ;;
esac
