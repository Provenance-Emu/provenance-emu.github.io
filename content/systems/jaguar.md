---
title: "Play Atari Jaguar Games on iPhone | Provenance"
date: 2026-09-07
description: "Atari Jaguar emulator for iOS — play Jaguar and Jaguar CD games on iPhone, iPad, and Apple TV with Provenance. Free, open-source, powered by Virtual Jaguar."
system: "Atari Jaguar"
shortName: "Jaguar"
supportedFormats: ".j64, .jag, .rom, .abs, .cof, .bin, .prg, .cdi, .cue"
---

Atari's Jaguar was the company's last home console, launched in 1993 and marketed as the first "64-bit" system. Its library is small but has a devoted following, with standout titles like Tempest 2000, Alien vs Predator, and Iron Soldier. {{< brand >}}Provenance{{< /brand >}} emulates the Jaguar, including Jaguar CD titles, through the Virtual Jaguar core.

{{< family-app app="jaguar" text="Virtual Jaguar libretro is the core that powers this emulation, and it has its own site with detailed compatibility and performance data." >}}

The same core also runs as a standalone desktop app on macOS, Windows and Linux, with a game library, shaders, RetroAchievements and link-cable netplay: [the Virtual Jaguar app](https://jaguar.provenance-emu.com/app.html).

## Supported File Formats

- `.j64` — Standard Jaguar cartridge ROM format
- `.jag` — Alternative Jaguar cartridge ROM extension
- `.rom` — Generic ROM extension used by some Jaguar dumps
- `.abs` — Jaguar executable/homebrew format
- `.cof` — Jaguar COFF executable format
- `.bin` — Raw binary cartridge dump
- `.prg` — Jaguar program/homebrew format
- `.cdi` / `.cue` — Jaguar CD disc images, supported where the underlying core provides Jaguar CD emulation

## BIOS

Jaguar CD titles may require BIOS files for full compatibility. See [BIOS Requirements](https://wiki.provenance-emu.com/getting-started/bios-requirements) for details.

## Features

- **Virtual Jaguar Core** — Cartridge and Jaguar CD emulation
- **Save States** — Snapshot and restore progress at any point
- **Controller Support** — Full MFi, Xbox, and PlayStation wireless controller support

## Calibrate Your Display

The [Atari Jaguar 240p Test Suite](https://github.com/JoeMatt/atari_jaguar_240p_test_suite) is a homebrew cart ROM of calibration patterns, lag and scroll tests, audio sweeps and hardware probes. It's a fork of [BitJag's Jaguar port](https://github.com/BitJag/atari_jaguar_240p_test_suite) of [Artemio Urbina's 240p Test Suite](https://github.com/ArtemioUrbina/240pTestSuite), maintained by Joe Mattiello, who also maintains the Virtual Jaguar core. Its CI boots every build in that same core. Grab the `.j64` from [the releases page](https://github.com/JoeMatt/atari_jaguar_240p_test_suite/releases) (v1.3.1 runs in PAL or NTSC) to check scaling, overscan and input lag on your screen.

<div class="jag240p-shots">
  <figure>
    <img src="/images/jaguar-240p/main-menu.webp" width="326" height="241" loading="lazy" alt="The 240p Test Suite main menu on the Atari Jaguar: Test Patterns, Video Tests, Audio Tests, Hardware Tools and Screen Savers.">
    <figcaption>Main menu</figcaption>
  </figure>
  <figure>
    <img src="/images/jaguar-240p/smpte-bars.webp" width="326" height="241" loading="lazy" alt="SMPTE color bars from the 240p Test Suite on the Atari Jaguar.">
    <figcaption>SMPTE color bars</figcaption>
  </figure>
</div>

## iCloud Sync with Provenance Plus

[Provenance Plus](/plus/) syncs your Jaguar save states and library across all your Apple devices via iCloud.

## How to Get Started

1. **Download {{< brand >}}Provenance{{< /brand >}}** from the [App Store](https://apps.apple.com/us/app/provenance-app/id1596862805) — it's free.
2. **Add your Jaguar ROM files** via the Files app or Wi-Fi import.
3. **Start playing** — your Atari Jaguar games appear in your library automatically.

For detailed setup instructions, visit the [Provenance wiki](https://wiki.provenance-emu.com/).
