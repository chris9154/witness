#!/usr/bin/env bash
set -euo pipefail
folder="$1"
mkdir -p "$folder"
folder="$(cd "$folder" && pwd)"
cd "$(dirname "${BASH_SOURCE[0]}")/.."

commit="${COMMIT:-}"
if [ -z "$commit" ] && [ -e .git ]; then
    commit="$(git describe --always --dirty --abbrev=12 --exclude='*')"
fi
stamp="$(tools/stamp.sh)"

fill_in() {
    local name="$1" value="$2" file
    file="$(grep -rl --include='*.blood' "^pub const $name: str = " src)"
    sed "s/^\(pub const $name: str = \)\".*\"/\1\"$value\"/" "$file" > "$folder/$file"
}

rm -rf "$folder/src" "$folder/tests"
cp -R src package.blood package.lock "$folder/"
mkdir -p "$folder/tests"
cp -R tests/data "$folder/tests/"
fill_in COMMIT "$commit"
fill_in KERNELS "$stamp"
