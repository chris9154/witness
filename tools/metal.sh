#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

modules="vocoder flow turbo nano t3 t3f32 draft t3_batch t3_batchf32 proof smoke"
kernels="$PWD/build/kernels"

rm -rf "$kernels"
if ! xcrun metal --version > /dev/null 2>&1; then
    echo "Built without the kernels for the Mac's GPU: Xcode's Metal compiler is missing." >&2
    echo "Install Xcode, run xcodebuild -downloadComponent MetalToolchain, and build again." >&2
    exit 0
fi

gpus="${METAL_GPUS:-$(xcrun metal-arch | sed 's/applegpu_//')}"
if [ "$gpus" = none ]; then gpus=""; fi
work="$(mktemp -d "$PWD/build/metal.XXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir "$work/kernels"

write_pipelines() {
    local library="$1" functions
    functions="$(xcrun metal-nm "$library" | awk '$2 == "T" {
        printf "%s{\"compute_function\": \"alias:k#%s\"}", separator, $3
        separator = ", "
    }')"
    printf '{"libraries": {"paths": [{"label": "k", "path": "%s"}]}, ' "$library"
    printf '"pipelines": {"compute_pipelines": [%s]}}\n' "$functions"
}

compile_module() {
    local module="$1" library="$work/kernels/$1.metallib" gpu
    build/witness --metal-text "$module" > "$work/$module.metal"
    xcrun metal -std=metal3.2 -O3 -fno-fast-math -ffp-contract=off -Wall \
        -o "$library" "$work/$module.metal"
    write_pipelines "$library" > "$work/$module.mtlp-json"
    for gpu in $gpus; do
        xcrun metal-tt "$library" "$work/$module.mtlp-json" \
            -target air64-apple-macos15.0 -arch "applegpu_$gpu" \
            -o "$work/kernels/$module.applegpu_$gpu.metallib"
    done
}

jobs=()
for module in $modules; do
    compile_module "$module" &
    jobs+=($!)
done
for job in "${jobs[@]}"; do wait "$job"; done

{
    grep -rh '^pub const KERNELS: str = ' build/source/src \
        | sed 's/.*"\(.*\)"/witness-kernels \1/'
    (cd "$work/kernels" && shasum -a 256 ./*.metallib | sed 's# \./# #')
    echo "# Metal, $(xcrun metal --version | head -n 1)"
} > "$work/MANIFEST"
mv "$work/MANIFEST" "$work/kernels/"
mv "$work/kernels" "$kernels"
