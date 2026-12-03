# openrbx.wasm decompilation and self-contained wasm build

this folder contains both the decompiled browser bridge for `openrbx.wasm` (`5,722,898` bytes) / `openrbx.js` (`126,947` bytes) and the complete, self-contained `OpenRBX` + `G3D` + `Mesa-6.5` (`OSMesa`) source tree and `CMake` build needed to compile a drop-in `openrbx.js` + `openrbx.wasm` pair with emscripten.

the underlying 2007 client reconstruction comes from upstream [`OpenRBX-org/OpenRBX`](https://github.com/OpenRBX-org/OpenRBX) at commit `4c44c24` (`2026-11-20`, licensed under gplv3; see `openrbx/LICENSE`). 99.7% of `openrbx.wasm` is standard `OpenRBX`, `G3D`, `Mesa-6.5` (`OSMesa` + `GLU`), `lua-5.1.1`, `RakNet 3.0`, `zlib`, `libpng`, `IJG` jpeg, and emscripten libc++/musl code; `openrbx_wasm_bridge.cpp` (`wasm` functions `14355`, `14359`, and `14362..14401`) implements the custom browser bridge between javascript and `OpenRBX`.

## quick build

with emscripten (`emsdk`) activated and `cmake >= 3.25` (plus optional `ninja`) on `PATH`:

```bash
./decompiled/build_wasm.sh
```

by default, artifacts are written to `/tmp/openrbx-wasm-build/openrbx.js` and `/tmp/openrbx-wasm-build/openrbx.wasm` (override with `BUILD_DIR=/path/to/out`). to replace the root web bundle:

```bash
cp /tmp/openrbx-wasm-build/openrbx.js /tmp/openrbx-wasm-build/openrbx.wasm .
```

or run `emcmake` directly:

```bash
emcmake cmake -S decompiled -B /tmp/openrbx-wasm-build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build /tmp/openrbx-wasm-build -j "$(nproc)"
```

## files in this folder

- `CMakeLists.txt`: standalone emscripten `CMake` build compiling `703` translation units across five targets (`mesa_osmesa`, `glu`, `graphics3d`, `glg3d_osmesa`, `openrbx_engine`, and the `openrbx` `.js`/`.wasm` executable) with exact `createOpenRBX` modularized exports for `index.html`.
- `build_wasm.sh`: one-command helper wrapper around `emcmake cmake` and `cmake --build`.
- `openrbx_wasm_bridge.cpp`: reconstructed c++ browser bridge translation unit (`WebWindow`, `WebUserInput`, `WebMetric`, `LogForwarder`, `ShellVerb`, `State`, explicit `FactoryProduct` template instantiations, and the 16 `rbx_*` exports).
- `wasm_stubs.cpp`: minimal link-time stubs for disabled `FMOD Ex` audio, `libcurl` synchronous http, and `sysinfo` under single-threaded wasm.
- `openrbx_bridge.dcmp`: verbatim wabt `1.0.36` `wasm-decompile` output for the browser bridge (`f_dfu`, `f_hfu`, and `rbx_init` through `ShellVerb::doIt`), annotated with symbol, vtable, and global address maps.
- `openrbx/`: trimmed, unpacked [`OpenRBX-org/OpenRBX`](https://github.com/OpenRBX-org/OpenRBX) `4c44c24` source tree (`1,700` files, omitting desktop-only `Qt`, `SDL`, `Win32`, `X11`, and unused third-party bundles) with 13 targeted wasm/clang portability patches committed individually.

## vendored `openrbx/` layout (`OpenRBX` @ `4c44c24`)

- `openrbx/LICENSE`: upstream gnu general public license v3.0.
- `openrbx/Client/App/`: core 2007 engine (`v8datamodel`, `v8world`, `v8kernel`, `v8tree`, `v8xml`, `reflection`, `humanoid`, `gui`, `script`, `security`, `tool`, `util`, and `lua-5.1.1`).
- `openrbx/Client/Network/`: `Players`, `Player`, `Replicator`, `API`, and `raknet30`.
- `openrbx/Client/RbxView/`, `Client/RbxViewBase/`, `Client/RbxGraphics/`, `Client/Rendering/AppDraw/`, `Client/Rendering/RenderLib/`: scene graph, 2d/3d adorners, materials, meshes, and lighting.
- `openrbx/Client/Rendering/g3d/`: `G3D` (`g3dcpp`, `glg3dcpp`, `include`, `IJG`, `png`, `zlib`).
- `openrbx/Client/Rendering/Mesa-6.5/`: software `OSMesa` rasterizer (`array_cache`, `drivers/common`, `drivers/osmesa`, `glapi`, `main`, `math`, `shader`, `swrast`, `swrast_setup`, `tnl`) and `src/glu/sgi`.
- `openrbx/Client/fmod/api/inc/` and `openrbx/3rdparty/curl/include/`: headers paired with `wasm_stubs.cpp`.
- `openrbx/WebService/`: `ThumbnailGenerator.{h,cpp}` (`OSContext` reference implementation).

## upstream wasm portability patches (`13` files)

each edit on top of `OpenRBX` `4c44c24` is isolated in its own commit:

1. `Client/App/include/util/RunStateOwner.h` & `Client/App/util/RunStateOwner.cpp`: declare and implement synchronous `RunService::stepOne(std::shared_ptr<DataModel>, double)` and skip spawning `rbx_runservice` `std::thread` in `RunService::start()` under `__EMSCRIPTEN__`.
2. `Client/App/util/Thread.cpp`: guard `worker_thread` background thread creation and `ThreadPrioritySetter` under `__EMSCRIPTEN__`.
3. `Client/App/util/ContentProvider.cpp`: use `G3D::Crypto::md5` instead of `<openssl/evp.h>` in `MD5HasherImpl` under `__EMSCRIPTEN__`.
4. `Client/Rendering/RenderLib/include/renderlib/Mesh.h`: expose `RBX::Render::Mesh::makeVAR()` and `varDirty` under `__EMSCRIPTEN__` for `rbx_init`.
5. `Client/Network/raknet30/Source/Types.h`: add `defined(__wasm__)` little-endian detection.
6. `Client/Rendering/g3d/include/G3D/platform.h`: map `__EMSCRIPTEN__` to `G3D_LINUX` and skip `<SDL/SDL.h>` / `<GL/glx.h>` when `G3D_OSMESA` is active.
7. `Client/Rendering/g3d/include/G3D/AtomicInt32.h`: use portable C++ fallback operations on non-x86 targets instead of inline x86 `lock xaddl`.
8. `Client/Rendering/g3d/include/G3D/debugAssert.h`: replace x86 `int $3` inline assembly in `rawBreak` with `std::abort()` on non-x86 targets.
9. `Client/Rendering/g3d/include/G3D/System.h` & `Client/Rendering/g3d/g3dcpp/System.cpp`: guard x86 `cpuid` / inline-asm `memcpy`/`memset` and set `_operatingSystemCstr` to `"Emscripten"` instead of calling `popen("uname -a", "r")`.
10. `Client/Rendering/g3d/include/G3D/AABSPTree.h`: fix `++this;` to `++(*this);` for strict Clang C++23 compliance.
11. `Client/Rendering/g3d/include/GLG3D/glheaders.h`: prefix `GLG3D`'s 144 OpenGL extension function-pointer globals (`g3d_gl*`) so static linking against `Mesa-6.5` `glapi.c` avoids `wasm-ld` function-vs-data symbol type mismatches while preserving unprefixed stringized names in `OSMesaGetProcAddress`.

## binary profile of `openrbx.wasm`

| property | value |
| --- | --- |
| original wasm size | `5,722,898` bytes (stripped, no `name` or dwarf sections) |
| rebuilt wasm size | `~5.5 mib` (`emcc -O3 -fexceptions`, `openrbx_engine` linked as `OBJECT` library so static `Reflection`/`FactoryProduct` constructors are retained) |
| module factory | `createOpenRBX` (`-sMODULARIZE=1 -sEXPORT_NAME=createOpenRBX`) |
| inline `EM_ASM` (`ASM_CONSTS`) | `$0 => { if (Module.onVerb) Module.onVerb(UTF8ToString($0)) }` |
| network version string | `"0, 3, 676, 0"` |

## bridge classes and vtables

five anonymous-namespace classes implement the browser host layer in `openrbx_wasm_bridge.cpp`:

| original vtable | mangled `_ZTS` string | base class | role |
| --- | --- | --- | --- |
| `645456` | `N12_GLOBAL__N_112WebUserInputE` | `RBX::UserInputBase` | stores `mousePos` (`G3D::Vector2` at `+24`) and a `512`-byte `SDLKey` state array (`+36..+547`) |
| `645540` | `N12_GLOBAL__N_19WebMetricE` | `RBX::IMetric` | returns an empty `std::string` for `RBX::DataModel::renderPass2d` |
| `645624` | `N12_GLOBAL__N_112LogForwarderE` | `RBX::Listener<RBX::StandardOut, RBX::StandardOutMessage>` | prints `StandardOut` lines to `stdout` (`Module.print` -> `engineLine`) with `""`, `"[info] "`, `"[warn] "`, or `"[error] "` |
| `645784` | `N12_GLOBAL__N_19WebWindowE` | `G3D::GWindow` | owns an rgba8 `G3D::GImage` and `OSMesaContext` (`OSMESA_RGBA`), binding via `OSMesaMakeCurrent` |
| `645996` | `N12_GLOBAL__N_19ShellVerbE` | `RBX::Verb` | forwards shell verbs (`Exit`, `ToggleFullScreen`, `Help`, `TogglePlayMode`, `ToggleToolbox`, `LockPlayMode`, `ReportAbuse`) to `Module.onVerb` |

## exported `rbx_*` c api

| export | wasm func | signature | summary |
| --- | --- | --- | --- |
| `rbx_init` | `14362` | `int (int w, int h, const char* contentPath)` | initializes profiling, class factories, `OSMesa`, `G3D::RenderDevice`, `RBX::AdornG3D`, `RBX::DataModel`, `RBX::View::View`, camera verbs (optional `/verbs.txt`), `DocumentVerbs`, `ShellVerb`s, 2d gui, and `ControllerService`; returns `0` on success or `-1` on error |
| `rbx_frame` | `14368` | `uint8_t* ()` | runs up to `4` fixed `RunService::stepOne` ticks (clamping lag over `0.25 s`), updates shading quality (`100, 100, false, 20`), renders 3d world + 3d adorn + optional 2d gui, flips rgba rows vertically in place, sets alpha bytes to `255`, updates ms perf averages, and returns the pixel buffer pointer |
| `rbx_show_gui` | `14369` | `void (int show)` | sets `g_state->hideGui = (show == 0)` |
| `rbx_perf` | `14370` | `double (int metric)` | returns `step`, `render`, `flip` (ms), or `stepsPerFrame` moving average |
| `rbx_verb_state` | `14371` | `int (const char* name)` | returns `0` if missing, else `(isEnabled ? 3 : 1) \| (isChecked ? 4 : 0)` |
| `rbx_do_verb` | `14373` | `int (const char* name)` | invokes `Verb::doIt(dataModel)` when found and enabled |
| `rbx_width` | `14374` | `int ()` | returns `g_state->width` |
| `rbx_height` | `14375` | `int ()` | returns `g_state->height` |
| `rbx_run_lua` | `14376` | `int (const char* src, const char* name)` | executes lua on `ScriptContext` at identity `RBX::Security::TrustedWebService` (`5`) |
| `rbx_load_place` | `14377` | `int (const char* path)` | resolves `RBX::ContentId::fromAssets(path)` and calls `DataModel::loadContent` |
| `rbx_set_running` | `14378` | `int (int running)` | calls `RunService::run()` or `RunService::pause()` |
| `rbx_is_running` | `14379` | `int ()` | returns `1` if `RunService::isRunState()`, else `0` |
| `rbx_play_solo` | `14380` | `int ()` | impersonates `TrustedWebService`, creates local player `0` if absent, calls `Player::loadCharacter()`, and starts `RunService` |
| `rbx_mouse` | `14381` | `void (int type, int x, int y)` | updates `WebUserInput::mousePos` and dispatches mouse `RBX::UIEvent` to `DataModel::processGui` |
| `rbx_mouse_delta` | `14382` | `void (int dx, int dy)` | tilts/pans `Workspace::getCamera()` (`dy * -0.005236f`, `dx * -0.006981f`) and dispatches `MOUSE_DELTA` |
| `rbx_key` | `14383` | `void (int key, int down, int mods)` | updates `WebUserInput::keys` and dispatches `KEY_DOWN` / `KEY_UP` `RBX::UIEvent` |

## reproducing the raw wabt decompilation locally

wabt `1.0.36` is the last debian/ubuntu release series shipping `wasm-decompile`:

```bash
wasm-decompile openrbx.wasm -o openrbx.dcmp
```
