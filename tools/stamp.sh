#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
export LC_ALL=C

sum="$(command -v sha256sum || echo "shasum -a 256")"
folders="src/kernels src/vulkan src/metal src/cpu/reference"
sources="$(find $folders -name '*.blood' ! -name '*_tests.blood' | sort)"
$sum tools/metal.sh $sources | $sum | cut -c1-64
