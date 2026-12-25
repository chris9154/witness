#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
libraries="$1"

assemble() {
    clang --target=x86_64-unknown-linux-gnu -c "$1" -o "$libraries/$2"
}

declare_every_symbol() {
    awk '
        /^ / {
            sub(";", "")
            kind = $1 == "environ" ? "object" : "function"
            printf ".globl %s\n.type %s, @%s\n.size %s, 8\n%s: .quad 0\n", $1, $1, kind, $1, $1
        }
    ' libc.map
}

mkdir -p "$libraries"
declare_every_symbol > "$libraries/libc.s"
: > "$libraries/empty.s"

assemble start.s Scrt1.o
assemble "$libraries/libc.s" libc.o
for object in crti crtn crtbeginS crtendS; do assemble "$libraries/empty.s" "$object.o"; done
for archive in libm libgcc libgcc_s; do printf '!<arch>\n' > "$libraries/$archive.a"; done
ld.lld -shared -soname libc.so.6 --version-script libc.map \
    -o "$libraries/libc.so" "$libraries/libc.o"
