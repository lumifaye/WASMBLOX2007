# OpenRBX Player (browser build)

The OpenRBX engine, a 2007 Roblox reconstruction, compiled to WebAssembly and driven by this page.

## Run it

    python3 serve.py          # then open http://127.0.0.1:8000/

The page cannot be opened straight from disk (browsers refuse to load the WebAssembly module from
file://). Any static web server works; `serve.py` is the smallest one.

Click **Start**, pick a render size and graphics detail level, and (optionally) add your own content first. Smaller render sizes
are much faster: the engine draws everything in software on the CPU.

## performance

- **wasm simd + native wasm exceptions (`-O3 -flto -msimd128 -fwasm-exceptions -fno-rtti`)**: eliminates JavaScript `invoke_*` exception-trampoline calls across the C++ render/physics loop and shrinks the compiled bundle (`openrbx.js` `85 KB`, `openrbx.wasm` `5.0 MB`).
- **osmesa + mesa `swrast` fast paths**: 16-bit depth buffer (`OSMesaCreateContextExt`), `GL_LINEAR_MIPMAP_NEAREST` brick/sky sampling (halving software texel lookups per pixel), `GL_LEQUAL` flat/smooth RGBA triangle fast-paths, `alphaWrite=true` (`glColorMask(1,1,1,1)`), 16-pixel early-Z chunk skipping + direct `PutRow` span writes in `s_triangle.c`, deferred `DepthRange` skybox rendering (eliminating sky overdraw behind opaque terrain/parts), and SIMD vertical framebuffer flipping (~2.1x–2.5x faster at identical resolution).
- **live resolution, graphics detail & auto fps**: switch between `180p`–`720p` (`rbx_resize`), `Turbo` / `Balanced` / `High` detail (`rbx_set_quality`), and automatic dynamic resolution scaling (`Auto FPS`) live from the debug toolbar without restarting.

## github actions build & pages

every push to `main` (or manual `workflow_dispatch`) runs `.github/workflows/pages.yml` to compile `openrbx.js` and `openrbx.wasm` fresh from `decompiled/` with emscripten `7.0.1`, run a headless node.js 3d render smoke check against the compiled wasm module, upload the `openrbx-wasm-build` workflow artifact, and deploy the compiled web bundle to github pages (`https://lumifaye.github.io/WASMBLOX2007/`).

## Places

Put `.rbxl` / `.rbxm` / `.xml` files in `maps/` and list them in `maps/manifest.json`
(`[{"name": "My map", "file": "my.rbxl", "size": "2.0 MB"}]`), or open custom places directly in the browser:

- pick or drag and drop a local `.rbxl`, `.rbxlx`, `.rbxm`, `.rbxmx`, or `.xml` file on the start screen or in the `Place & content` debug tab (toggle with `` ` ``)
- load a remote place from a direct `https://` or github file url (also supported as `?place=https://...` in the page address)
- load classic 2007 places archived in `MaximumADHD/Roblox_0.3.368.0` (`TabulaRasa.rbxl`, `Crossroads.rbxl`, `HappyHomeInRobloxia.rbxl`, `RobloxHQ.rbxl`)
- paste raw `<roblox>` xml directly into the custom xml loader

note: the 2007 engine parses xml-format place files. modern binary `<roblox!` files are rejected with a clear message; export or save them as xml (`.rbxlx`) first. remote urls outside `raw.githubusercontent.com` must allow cross-origin `fetch` requests.

## Content

Only placeholders are bundled (flat textures; BSD-licensed font and sky from G3D). For the original
look, choose a Roblox `content` folder (or single files such as `comics.fnt`) on the start screen. They
are read in the browser and never uploaded. `fonts/character.rbxm` enables Play Solo.

you can also download classic client content directly from `MaximumADHD`'s github archives (`MaximumADHD/Roblox-2007-Client`, `MaximumADHD/Roblox_0.3.368.0`, `MaximumADHD/Roblox-2008-Client`, or a custom `owner/repo` spec) either on the start screen before booting or live from the `Place & content` panel. built-in presets fetch straight from `raw.githubusercontent.com` so they do not depend on github api rate limits.

## Controls

Right mouse button drag turns the camera; the wheel (or `I` / `O`) zooms; arrow keys / `,` `.` pan.
Left click uses the engine's menu and tools.

On phones and tablets, mobile mode is **auto-detected** on boot (via `userAgentData.mobile`, mobile/iPadOS User-Agent + `maxTouchPoints`, `(pointer: coarse)` + `(hover: none)`, or first touch input — without false-positiving touchscreen desktop laptops) and can also be toggled via **Touch** on the floating HUD:
- **Left thumbstick**: walk and strafe (`W` / `A` / `S` / `D`) once **Play Solo** is running; **tap-to-move (`NewNullTool`) is disabled on mobile** (`rbx_set_mobile_mode`) so orbiting or tapping the screen never walks your character off ledges
- **Jump / Use / − / +**: jump (`Space`), click/use active tool, and zoom in or out
- **Canvas gestures**: drag with one finger to orbit the camera, pinch with two fingers to zoom, and tap UI / equipped HopperBin tools
- **Sound & HUD pills**: full WebAudio `FMOD Ex` sound backend (`SoundService`, character footsteps/jump/`uuhhh` death, explosions, studio clicks, and 3D spatial `Part` sounds) with **Sound** mute pill + master volume slider, plus **Menu**, **Tools**, **Insert**, and **Play Solo**

## decompiled bridge & wasm build

`decompiled/` contains the decompiled browser bridge from `openrbx.wasm` together with the complete, self-contained `OpenRBX` (`4c44c24`) + `G3D` + `Mesa-6.5` (`OSMesa`) source tree and `CMake` build needed to recompile `openrbx.js` + `openrbx.wasm` from source with emscripten:

- `decompiled/build_wasm.sh` & `decompiled/CMakeLists.txt`: one-command standalone `emcmake` / `cmake` build (`./decompiled/build_wasm.sh`) producing a drop-in `openrbx.js` + `openrbx.wasm`
- `decompiled/openrbx_wasm_bridge.cpp` & `decompiled/wasm_stubs.cpp`: reconstructed c++ browser bridge (`WebWindow`, `WebUserInput`, `WebMetric`, `LogForwarder`, `ShellVerb`, `State`, and all 16 `rbx_*` exports) plus minimal `FMOD Ex` / `libcurl` / `sysinfo` wasm stubs
- `decompiled/openrbx/`: trimmed [`OpenRBX-org/OpenRBX`](https://github.com/OpenRBX-org/OpenRBX) `4c44c24` engine, `G3D`, `GLU`, and `Mesa-6.5` `OSMesa` sources (`1,700` files) with 13 targeted wasm portability patches
- `decompiled/openrbx_bridge.dcmp`: raw wabt `1.0.36` `wasm-decompile` output for the bridge functions (`14355`, `14359`, and `14362..14401`)
- `decompiled/README.md`: build instructions, patch list, memory layout, and vtable map

## Licence

OpenRBX is GPLv3 (https://github.com/OpenRBX-org/OpenRBX), not public domain. The patch that makes it
build for the browser is in the source archive that came with this page.
