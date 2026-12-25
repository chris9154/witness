#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../src/serve"

{
    printf 'namespace witness.serve.page\n\npub const TEXT: str = "'
    sed -e 's/[\\"]/\\&/g' -e 's/\$/$$/g' page.html
    printf '"\n'
} > page.blood
