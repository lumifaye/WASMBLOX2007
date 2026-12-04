#!/usr/bin/env bash
# Build openrbx.js + openrbx.wasm from the self-contained decompiled/ tree.
# Requires Emscripten (emcmake / emcc / em++) and CMake >= 3.25 (Ninja & ccache optional).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="${BUILD_DIR:-/tmp/openrbx-wasm-build}"
BUILD_TYPE="${BUILD_TYPE:-Release}"
JOBS="${JOBS:-$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 4)}"

if ! command -v emcmake >/dev/null 2>&1; then
  echo "error: emcmake not found on PATH (source emsdk_env.sh first)" >&2
  exit 1
fi

EXTRA_CMAKE_ARGS=()
if command -v ninja >/dev/null 2>&1; then
  EXTRA_CMAKE_ARGS+=(-G Ninja)
fi
if [ "${USE_CCACHE:-1}" != "0" ] && command -v ccache >/dev/null 2>&1; then
  EXTRA_CMAKE_ARGS+=(-DCMAKE_C_COMPILER_LAUNCHER=ccache -DCMAKE_CXX_COMPILER_LAUNCHER=ccache)
fi

emcmake cmake -S "${SCRIPT_DIR}" -B "${BUILD_DIR}" \
  "${EXTRA_CMAKE_ARGS[@]}" \
  -DCMAKE_BUILD_TYPE="${BUILD_TYPE}"

cmake --build "${BUILD_DIR}" -j "${JOBS}"

echo "Built WASM artifacts:"
ls -lh "${BUILD_DIR}/openrbx.js" "${BUILD_DIR}/openrbx.wasm"
echo "To install into the web root: cp \"${BUILD_DIR}/openrbx.js\" \"${BUILD_DIR}/openrbx.wasm\" \"${SCRIPT_DIR}/../\""
