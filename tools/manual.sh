#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

page="$(LC_ALL=C awk -f tools/manual.awk man/witness.1)"
printf '%s\n' "$page" > docs/manual.md
