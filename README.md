# OpenRBX Player (browser build)

The OpenRBX engine, a 2007 Roblox reconstruction, compiled to WebAssembly and driven by this page.

## Run it

    python3 serve.py          # then open http://127.0.0.1:8000/

The page cannot be opened straight from disk (browsers refuse to load the WebAssembly module from
file://). Any static web server works; `serve.py` is the smallest one.

Click **Start**, pick a render size, and (optionally) add your own content first. Smaller render sizes
are much faster: the engine draws everything in software on the CPU.

## github pages

pushing to `main` deploys the static site to github pages (`https://lumifaye.github.io/WASMBLOX2007/`) via `.github/workflows/pages.yml`, with `.nojekyll` keeping folders and assets untouched.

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
Left click uses the engine's menu and tools. On touch, drag turns the camera and a tap clicks.

## decompiled bridge

`decompiled/` contains the decompiled browser bridge from `openrbx.wasm`:

- `decompiled/openrbx_bridge.dcmp`: raw wabt `1.0.36` `wasm-decompile` output for the bridge functions (`14355`, `14359`, and `14362..14401`)
- `decompiled/openrbx_wasm_bridge.cpp`: reconstructed c++20 translation unit (`WebWindow`, `WebUserInput`, `WebMetric`, `LogForwarder`, `ShellVerb`, `State`, and the 16 `rbx_*` c exports) paired with upstream `OpenRBX-org/OpenRBX`
- `decompiled/README.md`: memory layout, vtable map, and emscripten build notes

## Licence

OpenRBX is GPLv3 (https://github.com/OpenRBX-org/OpenRBX), not public domain. The patch that makes it
build for the browser is in the source archive that came with this page.
