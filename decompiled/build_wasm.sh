#!/usr/bin/env bash
# Build openrbx.js + openrbx.wasm from the self-contained decompiled/ tree.
# Requires Emscripten (emcmake / emcc / em++) and CMake >= 3.25 (Ninja optional).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="${BUILD_DIR:-/tmp/openrbx-wasm-build}"
BUILD_TYPE="${BUILD_TYPE:-Release}"
JOBS="${JOBS:-$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 4)}"

if ! command -v emcmake >/dev/null 2>&1; then
  echo "error: emcmake not found on PATH (source emsdk_env.sh first)" >&2
  exit 1
fi

GEN_ARGS=()
if command -v ninja >/dev/null 2>&1; then
  GEN_ARGS=(-G Ninja)
fi

emcmake cmake -S "${SCRIPT_DIR}" -B "${BUILD_DIR}" \
  "${GEN_ARGS[@]}" \
  -DCMAKE_BUILD_TYPE="${BUILD_TYPE}"

cmake --build "${BUILD_DIR}" -j "${JOBS}"

echo "Built WASM artifacts:"
ls -lh "${BUILD_DIR}/openrbx.js" "${BUILD_DIR}/openrbx.wasm"
echo "To install into the web root: cp \"${BUILD_DIR}/openrbx.js\" \"${BUILD_DIR}/openrbx.wasm\" \"${SCRIPT_DIR}/../\""
