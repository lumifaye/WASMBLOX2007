# openrbx.wasm decompilation and build notes

this folder contains the decompiled browser bridge and reconstruction notes for `openrbx.wasm` (`5,722,898` bytes) and `openrbx.js` (`126,947` bytes).

because the underlying 2007 client reconstruction comes from upstream [`OpenRBX-org/OpenRBX`](https://github.com/OpenRBX-org/OpenRBX) (`main` around `bedc488`, licensed under gplv3), 99.7% of `openrbx.wasm` is standard `OpenRBX`, `G3D`, `Mesa-6.5` (`OSMesa`), `lua-5.1.1`, `zlib`, `libpng`, and emscripten libc++/musl code. only one small translation unit (`wasm` functions `14355`, `14359`, and `14362..14401`) implements the custom browser bridge between javascript and `OpenRBX`.

## files in this folder

- `openrbx_bridge.dcmp`: verbatim wabt `1.0.36` `wasm-decompile` output for the browser bridge (`f_dfu`, `f_hfu`, and `rbx_init` through `ShellVerb::doIt`), annotated with a symbol, vtable, and global address map at the top.
- `openrbx_wasm_bridge.cpp`: readable c++20 reconstruction of that translation unit paired against upstream `OpenRBX-org/OpenRBX` headers and types.

## binary profile of `openrbx.wasm`

| property | value |
| --- | --- |
| wasm size | `5,722,898` bytes (stripped, no `name` or dwarf sections) |
| imported functions | `130` (`0..129`, emscripten js exception thunks `env.invoke_*`, `__cxa_*`, gl/posix syscalls, `emscripten_asm_const_int`) |
| defined functions | `15,376` (`130..15505`) |
| indirect call table | `19,274` function pointers in `indirect_function_table` |
| itanium c++ rtti vtables | `4,237` (`_ZTV` / `_ZTI` pairs intact in rodata) |
| initial stack pointer | `g_a = 6090464` (`~5.81 mib`) |
| inline `EM_ASM` (`ASM_CONSTS`) | `756024`: `$0 => { if (Module.onVerb) Module.onVerb(UTF8ToString($0)) }` |
| network version string | `"0, 3, 676, 0"` (`@ 79035`) |

embedded `__FILE__` strings in linear memory confirm the exact source tree modules linked into the binary:

- `Client/Rendering/Mesa-6.5/src/mesa/...` (software `OSMesa` rasterizer)
- `Client/Rendering/g3d/g3dcpp/...` and `Client/Rendering/g3d/glg3dcpp/...` (`G3D` 6.x renderer)
- `Client/App/...`, `Client/Network/...`, `Client/RbxView/...`, `Client/Rendering/AppDraw/...`, and `WebService/ThumbnailGenerator.cpp`

## bridge classes and vtables

five anonymous-namespace classes appear in rodata immediately after `ThumbnailGenerator` (`9OSContext`):

| vtable | mangled `_ZTS` string | base class | role |
| --- | --- | --- | --- |
| `645456` | `N12_GLOBAL__N_112WebUserInputE` | `RBX::UserInputBase` | stores `mousePos` (`G3D::Vector2` at `+24`) and a `512`-byte `SDLKey` state array (`+36..+547`) |
| `645540` | `N12_GLOBAL__N_19WebMetricE` | `RBX::IMetric` | returns an empty `std::string` for `RBX::DataModel::renderPass2d` |
| `645624` | `N12_GLOBAL__N_112LogForwarderE` | `RBX::Listener<RBX::StandardOut, RBX::StandardOutMessage>` | prints `StandardOut` lines to `stderr` with `""`, `"[info] "`, `"[warn] "`, or `"[error] "` |
| `645784` | `N12_GLOBAL__N_19WebWindowE` | `G3D::GWindow` | owns an rgba8 `G3D::GImage` and `OSMesaContext` (`OSMESA_RGBA`), binding via `OSMesaMakeCurrent` |
| `645996` | `N12_GLOBAL__N_19ShellVerbE` | `RBX::Verb` | forwards shell verbs (`Exit`, `ToggleFullScreen`, `Help`, `TogglePlayMode`, `ToggleToolbox`, `LockPlayMode`, `ReportAbuse`) to `Module.onVerb` |

## `State` singleton layout (`624` bytes at `841208`)

| byte offset | type | field |
| --- | --- | --- |
| `+0` | `std::shared_ptr<RBX::DataModel>` | `dataModel` (`8` bytes on `wasm32`) |
| `+8` | `std::vector<std::unique_ptr<RBX::Verb>>` | `extraVerbs` (`12` bytes: camera commands + `ShellVerb` instances) |
| `+20` | `std::unique_ptr<RBX::DocumentVerbs>` | `documentVerbs` (`1,828`-byte verb/tool bundle) |
| `+24` | `std::unique_ptr<WebWindow>` | `window` (`52` bytes) |
| `+28` | `std::unique_ptr<G3D::RenderDevice>` | `renderDevice` (`2,208` bytes) |
| `+32` | `std::unique_ptr<RBX::AdornG3D>` | `adorn` (`32` bytes, `10 mib` `TextureManager`) |
| `+36` | `std::unique_ptr<RBX::View::View>` | `view` (`64` bytes) |
| `+40` | `std::unique_ptr<LogForwarder>` | `logForwarder` (`12` bytes) |
| `+44` | `WebUserInput` | `input` (`548` bytes inline) |
| `+592` | `WebMetric` | `metric` (`4` bytes + `4` bytes padding) |
| `+600` | `double` | `nextStepTime` |
| `+608` | `int` | `totalSteps` |
| `+612` | `bool` | `hideGui` (`1` byte + `3` bytes padding; set to `true` automatically if `renderPass2d` throws) |
| `+616` | `int` | `width` |
| `+620` | `int` | `height` |

four `double` globals immediately after `g_state` store exponential moving averages (`alpha = 0.1`) queried by `rbx_perf(int)`:

- `841216`: `g_perfStepMs` (`metric = 0`)
- `841224`: `g_perfStepsPerFrame` (`metric = 3`)
- `841232`: `g_perfRenderMs` (`metric = 1`)
- `841240`: `g_perfFlipMs` (`metric = 2`)

## exported `rbx_*` c api

| export | wasm func | signature | summary |
| --- | --- | --- | --- |
| `rbx_init` | `14362` | `int (int w, int h, const char* contentPath)` | initializes profiling, class factories, `OSMesa`, `G3D::RenderDevice`, `RBX::AdornG3D`, `RBX::DataModel`, `RBX::View::View`, camera verbs (optional `/verbs.txt`), `DocumentVerbs`, `ShellVerb`s, 2d gui, and `ControllerService`; returns `0` on success or `-1` on error |
| `rbx_frame` | `14368` | `uint8_t* ()` | runs up to `4` fixed `RunService::stepOne` ticks (clamping lag over `0.25 s`), renders 3d world + 3d adorn + optional 2d gui, flips rgba rows vertically in place, sets alpha bytes to `255`, updates perf globals, and returns the pixel buffer pointer |
| `rbx_show_gui` | `14369` | `void (int show)` | sets `g_state->hideGui = (show == 0)` |
| `rbx_perf` | `14370` | `double (int metric)` | returns `step`, `render`, `flip`, or `stepsPerFrame` moving average |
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

## upstream patches needed to build with emscripten

compiling `openrbx_wasm_bridge.cpp` against [`OpenRBX-org/OpenRBX`](https://github.com/OpenRBX-org/OpenRBX) (`bedc488`) requires five targeted adjustments matching what is observed in `openrbx.wasm`:

1. **allow 32-bit `wasm32` targets in `CMakeLists.txt`**: upstream guards `if (NOT CMAKE_SIZEOF_VOID_P EQUAL 8)` with `FATAL_ERROR`. relax that check when `EMSCRIPTEN` is set, and skip `Qt6`, `X11`, `OpenGL::EGL`, `scintilla`, `openal-soft`, `curl`, and `Client/qt/*`.
2. **compile bundled `Client/Rendering/Mesa-6.5` (`OSMesa`)**: compile the core software mesa + `osmesa` sources from `Client/Rendering/Mesa-6.5/src/mesa/` (`main`, `math`, `swrast`, `swrast_setup`, `tnl`, `shader`, `drivers/common`, `drivers/osmesa`) as a static library providing `OSMesaCreateContext`, `OSMesaMakeCurrent`, `OSMesaDestroyContext`, and the `gl*` symbols consumed by `glg3dcpp`.
3. **replace threaded `RunService::runProc` with synchronous `RunService::stepOne`**: `openrbx.wasm` runs without `SharedArrayBuffer` or pthreads. in `Client/App/util/RunStateOwner.cpp` (`wasm` function `2348`, `f_ilc`), guard `RunService::start()` under `__EMSCRIPTEN__` so it does not spawn `std::thread`, and expose:
   ```cpp
   bool RunService::stepOne(std::shared_ptr<DataModel> dataModel, double now)
   {
       DataModel::Lock lock(dataModel);
       if (stopRequested) {
           return false;
       }
       dataModel->step(framePeriod);
       stepTime = now;
       ++stepCount;
       return true;
   }
   ```
4. **stub networking/http and disable openal + bevels**: `rbx_init` sets `RBX::Soundscape::SoundService::soundDisabled = true` (`760996`) and `RBX::ViewBase::enableBevels(false)` (`839956`). asset loading goes through emscripten's in-memory `FS` (`/content/...`) populated by `index.html` and `github-sources.js`.
5. **link with emscripten js exception handling and runtime exports**: `openrbx.js` uses emscripten's js exception-handling thunks (`env.invoke_*`, `-fexceptions` without `-fwasm-exceptions`), modularized output (`var OpenRBX = ...`), memory growth, and filesystem helpers:
   ```bash
   em++ -O2 -std=c++20 -fexceptions \
     openrbx_wasm_bridge.cpp \
     libApp.a libNetwork.a libRbxView.a libAppDraw.a libRenderLib.a \
     libG3D.a libGLG3D.a libOSMesa.a liblua.a libpng.a libzlib.a libjpeg.a \
     -sMODULARIZE=1 \
     -sEXPORT_NAME=OpenRBX \
     -sALLOW_MEMORY_GROWTH=1 \
     -sINITIAL_MEMORY=67108864 \
     -sSTACK_SIZE=5242880 \
     -sFORCE_FILESYSTEM=1 \
     -sDISABLE_EXCEPTION_CATCHING=0 \
     -sEXPORTED_RUNTIME_METHODS='["ccall","cwrap","FS","UTF8ToString","HEAPU8"]' \
     -o openrbx.js
   ```

## reproducing the full raw wabt decompilation locally

wabt `1.0.36` is the last debian/ubuntu release series shipping `wasm-decompile` (wabt `1.0.39+` removed `wasm-decompile` from upstream binary tarballs). to regenerate the full `732,378`-line module dump from `openrbx.wasm`:

```bash
wasm-decompile openrbx.wasm -o openrbx.dcmp
```
