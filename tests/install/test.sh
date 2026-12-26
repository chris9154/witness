#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

installer="$PWD/install.sh"
archives="${1:-}"
if [ -n "$archives" ]; then archives="$(cd "$archives" && pwd)"; fi
work="$(cd "$(mktemp -d)" && pwd -P)"
trap 'rm -rf "$work"' EXIT
case "$(uname -s)" in
    Darwin) system=macos-arm64 ;;
    *) system=linux-x86_64 ;;
esac
line='export PATH="$HOME/.local/bin:$PATH"'

die() {
    printf 'FAILED (%s): %s\n' "$shell" "$1" >&2
    if [ -e "$work/said" ]; then cat "$work/said" >&2; fi
    exit 1
}

sums() {
    if command -v sha256sum > /dev/null; then sha256sum "$@"; else shasum -a 256 "$@"; fi
}

make_release() {
    local version="$1" place="$work/releases/download/v$1" name="witness-$1-$system"
    mkdir -p "$place" "$work/pack/$name/man" "$work/pack/$name/kernels"
    printf '#!/bin/sh\necho "witness %s"\n' "$version" > "$work/pack/$name/witness"
    chmod +x "$work/pack/$name/witness"
    printf '.Dd today\n' > "$work/pack/$name/man/witness.1"
    printf 'kernels\n' > "$work/pack/$name/kernels/MANIFEST"
    tar -czf "$place/$name.tar.gz" -C "$work/pack" "$name"
    (cd "$place" && sums -- *.tar.gz > SHA256SUMS)
}

publish() {
    mkdir -p "$work/releases/latest/download"
    cp "$work/releases/download/v$1/SHA256SUMS" "$work/releases/latest/download/"
}

new_home() {
    home="$work/home of $shell/$1"
    rm -rf "$home"
    mkdir -p "$home"
}

install_as() {
    local login="$1"
    shift
    env -i HOME="$home" SHELL="$login" PATH="${path:-/usr/bin:/bin:/usr/sbin:/sbin}" \
        WITNESS_RELEASES="${address:-file://$work/releases}" "$@" \
        "$shell" < "$installer" > "$work/said" 2>&1
}

says() { grep -qF -- "$1" "$work/said" || die "it does not say: $1"; }

refuses() {
    says "$1"
    [ ! -e "$home/.local/bin/witness" ] || die "a refused install left a command"
    [ -z "$(find "$home" -type f)" ] || die "a refused install left files"
}

runs() {
    [ "$(HOME="$home" "$home/.local/bin/witness" --version | head -n 1)" = "witness $1" ] \
        || die "the installed program is not $1"
    [ -s "$home/.local/share/man/man1/witness.1" ] || die "the man page is missing"
    [ "$(find "$home/.local/share/witness/program" -mindepth 1 -maxdepth 1 | wc -l)" -eq 1 ] \
        || die "there is more than one program"
    [ "$(find "$home/.local/bin" "$home/.local/share/man/man1" -mindepth 1 | wc -l)" -eq 2 ] \
        || die "there are other files beside the links"
}

stand_in() {
    mkdir -p "$work/$1"
    printf '#!/bin/sh\n%s\n' "$3" > "$work/$1/$2"
    chmod +x "$work/$1/$2"
}

test_new_and_again() {
    local start=.profile
    new_home new
    mkdir -p "$home/.local/share/witness/models"
    echo weights > "$home/.local/share/witness/models/t3.cbw"
    printf 'alias old=new' > "$home/$start"
    install_as "/bin/$shell" WITNESS_VERSION="$first" || die "it failed"
    says "Witness $first is installed"
    says "Close this window, open a new one"
    runs "$first"
    case "$shell $system" in
        zsh*) start=.zshrc ;;
        "bash linux"*) start=.bashrc ;;
    esac
    [ "$(grep -cxF "$line" "$home/$start")" -eq 1 ] || die "the line is not in $start"
    grep -q '^alias old=new$' "$home/.profile" || die "the start file was damaged"

    install_as "/bin/$shell" || die "the second run failed"
    says "Witness $newest is installed"
    says "stop it with Ctrl-C"
    runs "$newest"
    [ "$(grep -cxF "$line" "$home/$start")" -eq 1 ] || die "the line was added twice"
    [ "$(cat "$home/.local/share/witness/models/t3.cbw")" = weights ] || die "the models are gone"

    path="$home/.local/bin:/usr/bin:/bin:/usr/sbin:/sbin" install_as "/bin/$shell" \
        || die "the third run failed"
    says "Now type this:"
}

test_new_terminal() {
    new_home terminal
    install_as "/bin/$shell" || die "it failed"
    case "$shell" in
        bash) if [ "$system" = macos-arm64 ]; then set -- -l -i; else set -- -i; fi ;;
        zsh) set -- -i ;;
        *) set -- -l ;;
    esac
    env -i HOME="$home" PATH=/usr/bin:/bin:/usr/sbin:/sbin TERM=dumb "$shell" "$@" -c \
        'witness --version' < /dev/null 2> /dev/null | grep -q "^witness $newest" \
        || die "a new terminal does not find witness"
}

test_without_a_login_shell() {
    new_home bare
    env -i HOME="$home" PATH=/usr/bin:/bin:/usr/sbin:/sbin WITNESS_RELEASES="file://$work/releases" \
        "$shell" < "$installer" > "$work/said" 2>&1 || die "it failed"
    says "Close this window, open a new one"
    runs "$newest"
}

test_refusals() {
    new_home refused
    ! install_as /bin/sh WITNESS_VERSION=9.9.9 || die "it installed a version that is not there"
    refuses "There is no Witness 9.9.9"

    ! address=https://127.0.0.1:9/releases install_as /bin/sh || die "it installed without a network"
    refuses "Are you online?"

    ! address=http://127.0.0.1:9/releases install_as /bin/sh || die "it used plain HTTP"
    refuses "curl error 1)"

    stand_in crowded df 'echo Filesystem; echo "disk 100 90 10240 90% /"'
    ! path="$work/crowded:$PATH" install_as /bin/sh || die "it installed on a full disk"
    refuses "Not enough disk space: 10 MB free"

    stand_in other uname 'echo SunOS'
    ! path="$work/other:$PATH" install_as /bin/sh || die "it installed on an unknown system"
    refuses "this system is SunOS"

    stand_in intel uname 'if [ "$1" = -s ]; then echo Darwin; else echo x86_64; fi'
    stand_in intel sysctl 'echo 0'
    ! path="$work/intel:$PATH" install_as /bin/sh || die "it installed on a Mac with Intel"
    refuses "Apple silicon"

    stand_in old uname 'if [ "$1" = -s ]; then echo Darwin; else echo arm64; fi'
    stand_in old sw_vers 'echo 14.7.1'
    ! path="$work/old:$PATH" install_as /bin/sh || die "it installed on an old macOS"
    refuses "this Mac has macOS 14.7.1"

    stand_in glibc uname 'if [ "$1" = -s ]; then echo Linux; else echo x86_64; fi'
    stand_in glibc getconf 'echo glibc 2.31'
    ! path="$work/glibc:$PATH" install_as /bin/sh || die "it installed with an old glibc"
    refuses "this Linux has 2.31"

    stand_in musl uname 'if [ "$1" = -s ]; then echo Linux; else echo x86_64; fi'
    stand_in musl getconf 'exit 1'
    ! path="$work/musl:$PATH" install_as /bin/sh || die "it installed without glibc"
    refuses "another C library"

    stand_in sudo id 'echo 0'
    ! path="$work/sudo:$PATH" install_as /bin/sh SUDO_USER=somebody || die "it installed with sudo"
    refuses "without sudo"
}

test_damage() {
    local archive="$work/releases/download/v$newest/witness-$newest-$system.tar.gz" size
    new_home damaged
    install_as /bin/sh WITNESS_VERSION="$first" || die "it failed"
    cp "$archive" "$work/kept"
    size="$(wc -c < "$archive")"
    head -c "$((size / 2))" "$work/kept" > "$archive"
    ! install_as /bin/sh || die "it installed half an archive"
    says "The download is damaged"
    cp "$work/kept" "$archive"
    runs "$first"

    new_home cut
    size="$(wc -c < "$installer")"
    for part in 4 2; do
        head -c "$((size - size / part))" "$installer" \
            | env -i HOME="$home" PATH="$PATH" WITNESS_RELEASES="file://$work/releases" "$shell" \
                > "$work/said" 2>&1 || true
        [ -z "$(ls -A "$home")" ] || die "a part of the script did something"
    done
}

test_interruption() {
    local child
    new_home stopped
    install_as /bin/sh WITNESS_VERSION="$first" || die "it failed"
    stand_in slow curl 'touch "$HOME/started"; exec sleep 1'
    env -i HOME="$home" SHELL=/bin/sh PATH="$work/slow:/usr/bin:/bin:/usr/sbin:/sbin" \
        WITNESS_RELEASES="file://$work/releases" "$shell" "$installer" > "$work/said" 2>&1 &
    child=$!
    while [ ! -e "$home/started" ]; do sleep 0.1; done
    kill -TERM "$child"
    ! wait "$child" || die "an interrupted run ended well"
    runs "$first"
}

test_other_program() {
    new_home other
    mkdir -p "$home/.local/bin"
    echo mine > "$home/.local/bin/witness"
    ! install_as /bin/sh || die "it replaced another program"
    says "is a different program"
    [ "$(cat "$home/.local/bin/witness")" = mine ] || die "it changed another program"

    new_home shadowed
    stand_in shadow witness 'echo other'
    path="$work/shadow:$home/.local/bin:/usr/bin:/bin:/usr/sbin:/sbin" install_as /bin/sh \
        || die "it failed"
    says "Typing witness starts a different program"
    runs "$newest"
}

if [ -n "$archives" ]; then
    first="$(sed -n "s/.*  witness-\(.*\)-$system\.tar\.gz$/\1/p" "$archives/SHA256SUMS")"
    newest="$first"
    mkdir -p "$work/releases/download"
    cp -R "$archives" "$work/releases/download/v$newest"
else
    first=1.2.2
    newest=1.2.3
    make_release "$first"
    make_release "$newest"
fi
publish "$newest"

test_shell() {
    cp -R "$work/releases" "$work/$shell/"
    work="$work/$shell"
    test_new_and_again
    test_new_terminal
    test_without_a_login_shell
    test_refusals
    test_damage
    test_interruption
    test_other_program
    echo "ok: $shell"
}

jobs=()
for shell in sh dash bash zsh; do
    if ! command -v "$shell" > /dev/null; then
        echo "SKIPPED: there is no $shell here"
        continue
    fi
    mkdir "$work/$shell"
    test_shell &
    jobs+=($!)
done
failures=0
for job in "${jobs[@]}"; do wait "$job" || failures=$((failures + 1)); done
exit "$failures"
