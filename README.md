# Majlis desktop

Majlis is a rooms app for students: ask to join a room, the owner accepts, you are in.

This repository holds the desktop builds. The app itself is web-first at https://majlisrooms.pages.dev and the Android build is at https://majlisrooms.pages.dev/download/majlis-1.0.0.apk.

## Downloads

Grab the file for your system from the latest release:

- Linux x64: `majlis-linux-x64.tar.gz` (unpack, run `Majlis`)
- Windows x64: `majlis-windows-x64.zip` (unpack, run `Majlis.exe`)

Both are the same app wrapped for the desktop: it opens the live Majlis and works offline-aware with a page that says it needs the internet.

## What has been run

The Linux build was launched here and rendered the live app. The Windows build is packaged but has not been run on Windows. The Android build has not been run on a phone.
## Desktop builds

GitHub Actions builds every installer from this repo; nothing is built on a laptop.

- `windows-2022` produces the NSIS installer.
- `macos-15-intel` produces the dmg (Intel, x64, not universal).
- The Linux deb and AppImage are built locally and uploaded by hand.

Each job proves the artifact instead of trusting the build: it installs, launches the
installed binary with `--selftest`, which loads the live site and checks the app actually
rendered rather than the offline fallback, then uninstalls and checks the app is gone.

Runner notes, learned the hard way:

- `macos-14` is arm64 on this account and is refused instantly: "The configuration
  'macos-14-arm64-us-default' is not supported". Plain `macos-15` is arm64 too.
- `macos-13` never picks up a runner. It queues silently for as long as you let it, and a
  job that will never run looks exactly like a job waiting its turn. If an image has not
  started in about ten minutes, move to the next one instead of waiting.
- The app icon must be at least 512x512 or the mac build fails outright.
