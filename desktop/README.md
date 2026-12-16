# Desktop scaffold

This directory is the first native desktop host for WASMBLOX2007. It is deliberately
separate from `decompiled/CMakeLists.txt`: the existing build remains an Emscripten
build and continues to produce the browser's `openrbx.js` and `openrbx.wasm`.

## Current state

The SDL2 host currently provides:

- a resizable, high-DPI desktop window;
- an event loop with quit and Escape handling;
- accelerated, vsynced rendering with a software-renderer fallback;
- explicit integration points for engine input and viewport resizing.

**This is scaffolding, not a playable desktop client yet.** The window currently clears
to a placeholder background. It does not initialize OpenRBX, load places, render the
engine, or provide desktop audio/network integration.

## Dependencies

- CMake 3.20 or newer
- A C++17 compiler
- SDL2 development package with CMake package metadata

Examples:

- Windows: install SDL2 through vcpkg (`vcpkg install sdl2`) and configure CMake
  with the vcpkg toolchain file.
- Ubuntu/Debian: `sudo apt install cmake g++ libsdl2-dev`
- macOS: `brew install cmake sdl2`

## Build

From the repository root:

```sh
cmake -S desktop -B build/desktop -DCMAKE_BUILD_TYPE=Release
cmake --build build/desktop --config Release
```

The executable is written to `build/desktop/bin/` (or the configuration-specific
subdirectory used by a multi-config generator).

On Windows with vcpkg:

```powershell
cmake -S desktop -B build/desktop -DCMAKE_TOOLCHAIN_FILE="$env:VCPKG_ROOT/scripts/buildsystems/vcpkg.cmake"
cmake --build build/desktop --config Release
```

## Next integration steps

1. Add a native engine bridge alongside `openrbx_wasm_bridge.cpp`; do not compile
   Emscripten imports or browser-only APIs into the desktop target.
2. Replace the placeholder SDL event handling with a `UserInputBase` implementation
   that translates SDL keyboard, mouse, and controller events.
3. Connect the existing OSMesa framebuffer to an SDL texture initially. This preserves
   the current software-rendering path while avoiding a premature renderer rewrite.
4. Implement native audio and HTTP/platform services rather than reusing
   `wasm_stubs.cpp`.
5. Add a desktop engine smoke test before enabling the native target in CI.

The browser build and its Pages workflow are intentionally unchanged by this scaffold.
