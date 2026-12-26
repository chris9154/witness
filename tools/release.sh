#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

export LC_ALL=C TZ=UTC
newest_glibc=2.34
oldest_macos=15.0
unknown_to_m1="bfdot bfmmla bfmlalb bfmlalt bfcvtn bfcvtn2 bfcvt ummla usmmla usdot sudot wfet wfit"

die() {
    echo "release: $1" >&2
    exit 1
}

case "$(uname -sm)" in
    "Darwin arm64") native=macos; systems="macos linux windows" ;;
    "Linux x86_64") native=linux; systems="linux windows" ;;
    *) die "archives are made on a Mac with Apple silicon or on Linux x86-64" ;;
esac
systems="${*:-$systems}"

commit="$(git rev-parse --short=12 HEAD)"
date="$(git show -s --format=%cI HEAD)"
releases="$PWD/build/release"
mkdir -p "$releases"
work="$(mktemp -d "$PWD/build/work.XXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir "$work/home"

quoted() {
    sed -n "s/.*$2\"\([^\"]*\)\".*/\1/p" "$1"
}

git show HEAD:src/cli/version.blood > "$work/version.blood"
version="$(quoted "$work/version.blood" 'NUMBER: str = ')"

check_sources() {
    local source="$1"
    [ "$(quoted "$source/package.blood" 'version: ')" = "$version" ] \
        && [ "$(quoted "$source/python/witness/__init__.py" '__version__ = ')" = "$version" ] \
        || die "package.blood, version.blood and the Python package name different versions"
    check_install_version "$source/docs/install.md"
    check_no_open_marks "$source/README.md" "$source/CHANGELOG.md"
    grep -qE '^const REVISION: str = "[0-9a-f]{40}"$' "$source/src/get/list/packs.blood" \
        || die "src/get/list/packs.blood names no revision of the page with the models"
    cmp "$source/LICENSE" "$source/python/LICENSE"
    cmp "$source/licenses/Chatterbox.txt" "$source/python/licenses/Chatterbox.txt"
    cp "$source/src/serve/page.blood" "$work/page.blood"
    "$source/tools/page.sh"
    cmp "$work/page.blood" "$source/src/serve/page.blood" \
        || die "src/serve/page.blood is not made from src/serve/page: run tools/page.sh and commit it"
    cp "$source/docs/manual.md" "$work/manual.md"
    "$source/tools/manual.sh"
    cmp "$work/manual.md" "$source/docs/manual.md" \
        || die "docs/manual.md is not made from man/witness.1: run tools/manual.sh and commit it"
    grep -qF "## [$version]" "$source/CHANGELOG.md" || die "CHANGELOG.md does not name $version"
}

check_install_version() {
    local named
    named="$(grep -oE '(witness-|WITNESS_VERSION=)[0-9]+\.[0-9]+\.[0-9]+' "$1" \
        | sed 's/.*[-=]//' | sort -u)"
    [ "$named" = "$version" ] \
        || die "docs/install.md names the archives of version $(tr '\n' ' ' <<< "$named")and this is $version"
}

check_no_open_marks() {
    local marks
    marks="$(grep -nE '<!-- (MEASURE|CONFIRM)|\bNN+\b|\bN\.N\b' "$@" | sed "s#^$source/##" || true)"
    [ -z "$marks" ] || die "these numbers are still open:"$'\n'"$marks"
}

check_licenses() {
    local linked present
    linked="$(grep -oE '\]\([A-Za-z0-9.-]+\.txt\)' "$1/NOTICE.md" | tr -d ']()' | sort -u)"
    present="$(cd "$1" && ls -- *.txt | sort)"
    [ "$linked" = "$present" ] || die "NOTICE.md and the texts beside it do not match: $(
        printf '%s\n%s\n' "$linked" "$present" | sort | uniq -u | tr '\n' ' '
    )"
}

check_macos_program() {
    codesign --verify --strict "$1" || die "the program is not signed"
    [ "$(otool -L "$1" | awk 'NR > 1 { print $1 }')" = /usr/lib/libSystem.B.dylib ] \
        || die "the program needs more than the system's own library"
    [ "$(vtool -show-build "$1" | awk '$1 == "minos" { print $2 }')" = "$oldest_macos" ] \
        || die "the program is not for macOS $oldest_macos"
    check_m1_instructions "$1"
}

check_m1_instructions() {
    local used instruction
    used="$(otool -tvV "$1" | awk '$1 ~ /^[0-9a-f]+$/ && length($1) == 16 {
        split($2, name, ".")
        print name[1]
    }' | sort -u)"
    grep -qx fmla <<< "$used" || die "the instructions of the program cannot be read"
    for instruction in $unknown_to_m1; do
        ! grep -qx "$instruction" <<< "$used" || die "an M1 has no $instruction"
    done
}

check_linux_program() {
    local needed
    needed="$(grep -aoE 'GLIBC_2\.[0-9]+' "$1" | sed 's/GLIBC_//' | sort -uV | tail -n 1)"
    [ "$(printf '%s\n' "$needed" "$newest_glibc" | sort -V | tail -n 1)" = "$newest_glibc" ] \
        || die "the program needs glibc $needed"
    ! grep -aq GLIBC_ABI_DT_RELR "$1" || die "the program has packed relocations"
}

check_readme() {
    local folder="$1" named missing="" file
    named="$(
        grep -oE '(\]\(|src="|srcset="|`man \./)[^)"`#]+' "$folder/README.md" \
            | sed -E 's/^(\]\(|src="|srcset="|`man )//' | grep -v '^https:' | sort -u
    )"
    for file in $named; do [ -e "$folder/$file" ] || missing+=" $file"; done
    [ -z "$missing" ] || die "README.md names files that $(basename "$folder") lacks:$missing"
}

check_no_local_paths() {
    local files
    files="$(grep -rlaF -e "$HOME/" -e "$PWD/" "$1" || true)"
    [ -z "$files" ] || die "these files name a folder of this computer: $files"
}

pack() {
    local folder="$1" archive="$2" name
    name="$(basename "$folder")"
    git -C "$folder" init -q
    git -C "$folder" -c core.autocrlf=false add --all --force
    GIT_AUTHOR_DATE="$date" GIT_COMMITTER_DATE="$date" git -C "$folder" \
        -c user.name=witness -c user.email= commit -q --no-gpg-sign -m "$name"
    git -C "$folder" -c tar.umask=0022 archive --prefix="$name/" -o "$archive" HEAD
}

release() {
    local system="$1" source="$work/$1" architecture=x86_64 extension=tar.gz
    local target="$1" program=witness built="build/$1/witness" name folder archive
    mkdir "$source"
    git archive HEAD | tar -x -C "$source"
    check_sources "$source"

    case "$system" in
        macos) architecture=arm64 target=native built=build/witness ;;
        windows) extension=zip program=witness.exe built="$built.exe" ;;
    esac
    COMMIT="$commit" METAL_GPUS="${METAL_GPUS:-none}" "$source/tools/build.sh" "$target"

    name="witness-$version-$system-$architecture"
    folder="$work/pack/$name"
    archive="$releases/$name.$extension"
    mkdir -p "$folder"
    (
        cd "$source"
        cp "$built" "$folder/$program"
        cp -R README.md CHANGELOG.md LICENSE licenses docs man "$folder/"
        if [ "$system" = macos ]; then cp -R build/kernels "$folder/"; fi
    )
    if [ "$system" = macos ]; then check_macos_program "$folder/$program"; fi
    if [ "$system" = linux ]; then check_linux_program "$folder/$program"; fi
    check_licenses "$folder/licenses"
    check_readme "$folder"
    check_no_local_paths "$folder"
    (cd "$folder" && find . -type f | sed 's#^\./##' | sort | tr '\n' '\0' \
        | xargs -0 shasum -a 256 > "$work/SHA256SUMS")
    mv "$work/SHA256SUMS" "$folder/"

    pack "$folder" "$archive"
    if [ "$system" = "$native" ]; then
        tar -xzf "$archive" -C "$work/home"
        env -i HOME="$work/home" "$work/home/$name/$program" --version | grep -qx "commit $commit" \
            || die "the program in $archive does not run"
    fi
}

for system in $systems; do
    case "$system" in
        macos) [ "$native" = macos ] || die "the archive for macOS is made on a Mac" ;;
        linux | windows) ;;
        *) die "usage: tools/release.sh [macos] [linux] [windows]" ;;
    esac
    release "$system"
done
cd "$releases"
shopt -s nullglob
shasum -a 256 "witness-$version"-*.{tar.gz,zip} | tee SHA256SUMS
