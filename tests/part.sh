#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

targets() {
  case "$1" in
    units) echo src tools/packs ;;
    draft) echo tests/program/src/draft tests/program/src/pace_tests.blood ;;
    program) find tests/program/src -mindepth 1 -maxdepth 1 ! -name draft ! -name pace_tests.blood | sort ;;
    all) ;;
    *) echo "usage: tests/part.sh units|draft|program|complete" >&2; exit 2 ;;
  esac
}

run() {
  part="$1"
  shift
  names="$(targets "$part")"
  # shellcheck disable=SC2086
  blood test $names --skip-tag models --skip-tag slow "$@"
}

names() {
  run "$1" --list > "$work/$1"
  grep '(depth ' "$work/$1"
}

if [ "${1-}" = complete ]; then
  work="$(mktemp -d)"
  trap 'rm -r "$work"' EXIT
  names all | sort > "$work/whole"
  for part in units draft program; do names "$part"; done | sort > "$work/parts"
  test -s "$work/whole"
  diff "$work/whole" "$work/parts"
else
  run "${1-}"
fi
