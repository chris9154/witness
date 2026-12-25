#!/bin/sh

say() { printf '%s\n' "$1"; }

stop() {
    printf 'install: %s\n' "$1" >&2
    exit 1
}

short() {
    case "$1" in
        "$HOME"/*) printf '~%s' "${1#"$HOME"}" ;;
        *) printf '%s' "$1" ;;
    esac
}

check_macos() {
    if [ "$(uname -m)" != arm64 ] && [ "$(sysctl -n sysctl.proc_translated 2> /dev/null)" != 1 ]; then
        stop "Witness needs a Mac with Apple silicon (M1 or later), and this Mac has an Intel processor."
    fi
    release="$(sw_vers -productVersion)"
    if [ "${release%%.*}" -lt 15 ]; then
        stop "Witness needs macOS 15 or later, and this Mac has macOS $release."
    fi
    system=macos-arm64
}

check_linux() {
    if [ "$(uname -m)" != x86_64 ]; then
        stop "Witness needs a 64-bit Intel or AMD processor on Linux, and this one is $(uname -m)."
    fi
    glibc="$(getconf GNU_LIBC_VERSION 2> /dev/null)" || glibc=""
    glibc="${glibc#glibc }"
    minor="${glibc#*.}"
    minor="${minor%%.*}"
    if [ -z "$glibc" ]; then
        stop "Witness needs a Linux with glibc, and this one has another C library."
    fi
    if [ "${glibc%%.*}" -eq 2 ] && [ "$minor" -lt 34 ]; then
        stop "Witness needs glibc 2.34 or later, and this Linux has $glibc. A newer version of the system brings it."
    fi
    for ability in avx2 bmi1 bmi2 f16c fma movbe; do
        if ! grep -m 1 '^flags' /proc/cpuinfo | grep -qw "$ability"; then
            stop "Witness needs an x86-64-v3 processor (most since 2015), and this one has no $ability."
        fi
    done
    system=linux-x86_64
}

check_system() {
    case "$(uname -s)" in
        Darwin) check_macos ;;
        Linux) check_linux ;;
        *) stop "This installer is for macOS and Linux, and this system is $(uname -s)." ;;
    esac
    for tool in curl tar gzip; do
        command -v "$tool" > /dev/null || stop "$tool is missing. Install it, then run this again."
    done
}

check_places() {
    if [ "$(id -u)" = 0 ] && [ -n "${SUDO_USER:-}" ]; then
        stop "Run this without sudo. Everything is installed in your home folder."
    fi
    if [ -e "$command" ] || [ -L "$command" ]; then
        is_ours "$command" || stop "$(short "$command") is a different program. Move it somewhere else, then run this again."
    fi
    mkdir -p "$programs" "$links" "$manuals" 2> /dev/null \
        || stop "Cannot create folders in $(short "$HOME/.local")."
    free="$(df -Pk "$programs" | awk 'NR == 2 { print $4 }')"
    if [ "$free" -lt "$needed_kilobytes" ]; then
        stop "Not enough disk space: $((free / 1024)) MB free, $((needed_kilobytes / 1024)) MB needed."
    fi
}

is_ours() {
    case "$(readlink "$1")" in
        "$programs"/*) return 0 ;;
        *) return 1 ;;
    esac
}

fetch() {
    from="$1"
    to="$2"
    set -- --fail --location --retry 3 --connect-timeout 20 --output "$to"
    case "$releases" in
        file:*) set -- "$@" --proto '=file' ;;
        *) set -- "$@" --proto '=https' ;;
    esac
    if [ "$to" = "$work/SHA256SUMS" ] || [ ! -t 2 ]; then
        set -- "$@" --silent
    else
        set -- "$@" --progress-bar
    fi
    failure=0
    curl "$@" "$from" || failure=$?
    case "$failure" in
        0) ;;
        22 | 37) stop "There is no Witness ${WITNESS_VERSION:-for this system} at $from" ;;
        23) stop "Cannot write to $(short "$programs"). Is the disk full?" ;;
        *) stop "Could not download $from (curl error $failure). Are you online?" ;;
    esac
}

sum_of() {
    if command -v sha256sum > /dev/null; then
        sha256sum "$1"
    else
        shasum -a 256 "$1"
    fi | cut -d ' ' -f 1
}

load() {
    if [ -n "${WITNESS_VERSION:-}" ]; then
        list="$releases/download/v${WITNESS_VERSION#v}/SHA256SUMS"
    else
        list="$releases/latest/download/SHA256SUMS"
    fi
    fetch "$list" "$work/SHA256SUMS"
    entry="$(awk -v ending="-$system.tar.gz" '
        $2 ~ /^witness-[0-9][0-9A-Za-z.]*-[a-z]+-[a-z0-9_]+\.tar\.gz$/ \
            && substr($2, length($2) - length(ending) + 1) == ending { print $1, $2; exit }
    ' "$work/SHA256SUMS")"
    [ -n "$entry" ] || stop "$list names no archive for $system."
    archive="${entry#* }"
    name="${archive%.tar.gz}"
    version="${name#witness-}"
    version="${version%%-*}"

    say "Downloading Witness $version"
    fetch "$releases/download/v$version/$archive" "$work/$archive"
    if [ "$(sum_of "$work/$archive")" != "${entry%% *}" ]; then
        stop "The download is damaged, so nothing was installed. Please try again."
    fi
    tar -xzf "$work/$archive" -C "$work" \
        || stop "Cannot unpack the archive. Is the disk full?"
    "$work/$name/witness" --version > "$work/version" \
        || stop "The program does not run on this computer, so it was not installed."
}

link() {
    ln -s "$1" "$2.$$"
    mv -f "$2.$$" "$2"
}

put_in_place() {
    folder="$programs/$name.${work##*.}"
    mv "$work/$name" "$folder"
    link "$folder/witness" "$command"
    if [ ! -e "$manual" ] || is_ours "$manual"; then
        link "$folder/man/witness.1" "$manual"
    fi
    find "$programs" -mindepth 1 -maxdepth 1 ! -name "${folder##*/}" -exec rm -rf {} +
}

choose_start_file() {
    line='export PATH="$HOME/.local/bin:$PATH"'
    case "${SHELL##*/}" in
        zsh) start="${ZDOTDIR:-$HOME}/.zshrc" ;;
        bash)
            start="$HOME/.bashrc"
            if [ "$system" = macos-arm64 ]; then
                start="$HOME/.bash_profile"
                for file in "$HOME/.profile" "$HOME/.bash_login" "$HOME/.bash_profile"; do
                    if [ -e "$file" ]; then start="$file"; fi
                done
            fi
            ;;
        fish)
            start="${XDG_CONFIG_HOME:-$HOME/.config}/fish/conf.d/witness.fish"
            line='set -gx PATH $HOME/.local/bin $PATH'
            ;;
        *) start="$HOME/.profile" ;;
    esac
}

append_line() {
    mkdir -p "$(dirname "$start")" || return 1
    if [ -s "$start" ] && [ -n "$(tail -c 1 "$start")" ]; then
        printf '\n' >> "$start" || return 1
    fi
    printf '%s\n' "$line" >> "$start"
}

make_findable() {
    next="Now type these two commands, one at a time:"
    case ":$PATH:" in
        *":$links:"*)
            first="$(command -v witness)" || first=""
            if [ "$first" != "$command" ]; then
                say "Typing witness starts a different program, $first. To start this one, type $(short "$command")."
            fi
            return 0
            ;;
    esac
    next="Close this window, open a new one, and type these two commands, one at a time:"
    choose_start_file
    if [ -e "$start" ] && grep -qxF "$line" "$start"; then return 0; fi
    if append_line 2> /dev/null; then
        say "Added it to your PATH in $(short "$start")."
    else
        say "Cannot write to $(short "$start"). Please add this line to it yourself:"
        say "  $line"
    fi
}

clean() {
    if [ -n "$work" ]; then rm -rf "$work"; fi
    rm -f "$command.$$" "$manual.$$"
}

main() {
    set -eu
    umask 022
    [ -n "${HOME:-}" ] || stop "HOME does not say where your home folder is."
    releases="${WITNESS_RELEASES:-https://github.com/chris9154/witness/releases}"
    programs="$HOME/.local/share/witness/program"
    links="$HOME/.local/bin"
    command="$links/witness"
    manuals="$HOME/.local/share/man/man1"
    manual="$manuals/witness.1"
    needed_kilobytes=51200
    work=""

    check_system
    check_places
    trap clean EXIT
    trap 'exit 130' INT
    trap 'exit 143' HUP TERM
    updates=false
    if [ -L "$command" ]; then updates=true; fi
    work="$(mktemp -d "$programs/new.XXXXXX")"
    load
    put_in_place
    say "Witness $version is installed in $(short "$programs")."
    if [ "$updates" = true ]; then
        say "If witness serve is running, stop it with Ctrl-C and start it again."
    fi
    make_findable
    say ""
    say "$next"
    say "  witness get v3     downloads the voice model (3.3 GB, only once)"
    say "  witness serve      opens a page where you type text and hear it spoken"
}

main < /dev/null
