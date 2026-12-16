# Mobile scaffold

This directory contains the first native mobile host for WASMBLOX2007.

## Android

The Android project is in `android/`. It is a small Kotlin + Android WebView shell that opens the existing WASMBLOX2007 browser build at:

`https://lumifaye.github.io/WASMBLOX2007/`

The engine, renderer, touch controls, avatar editor, and multiplayer currently remain the existing web/WASM implementation. This WebView app is an interim step: **a full native mobile port is planned for soon**, including moving beyond the browser wrapper toward a native mobile engine host. The current scaffold does not yet port the C++ engine to Android or bundle an offline copy of the web build.

### Build

Open `mobile/android/` in Android Studio, allow Gradle sync, then run the `app` configuration on an Android device or emulator.

Requirements:
- Android Studio with Android SDK 35
- JDK 17
- Internet access at runtime (the hosted web build and its content are loaded remotely)

### Current behavior

- Full-screen, edge-to-edge WebView host
- JavaScript and DOM storage enabled for the existing web client
- Hardware-accelerated WebView rendering
- Back button navigates WebView history before exiting
- WebChromeClient support for page UI and browser dialogs

### Not implemented yet

- Offline asset packaging / local WebView asset loading
- Native Android file picker integration for importing places and content
- Native share sheet / intent handling for invite links
- Android lifecycle pause/resume coordination with the WASM game loop
- Native audio focus integration
- iOS host

The existing web client already contains mobile touch-mode detection and controls. This Android wrapper intentionally reuses that path for now rather than introducing a second, divergent control system. The planned native port will replace this temporary WebView-based approach.
