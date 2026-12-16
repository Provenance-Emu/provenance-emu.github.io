---
title: "December update: prebuilt cores and one nearby-sharing protocol"
date: 2026-12-16T00:00:00-05:00
draft: false
tags: ["development", "cores", "continuity", "icube", "ifly"]
type: "post"
author: "Joe Mattiello"
authorImage: "images/team/joe.jpg"
authorSocial:
  - icon : "tf-ion-social-github"
    URL : "https://github.com/JoeMatt"
  - icon : "tf-ion-social-twitter"
    URL : "https://twitter.com/joemattiello"
authorDescription: "Joe Mattiello is the lead developer of Provenance, an open-source multi-system emulator for iOS and tvOS with 10+ years of active development."
categories: ["development"]
description: "12 of Provenance's native cores now link prebuilt engines from their own Core-* repos, and Provenance, iCube and iFly share nearby libraries over ContinuityKit 2.0. Where 3.4.0 stands."
image: "images/banners/banner-1.jpg"
---

# December update

Two things changed under {{< brand >}}Provenance{{< /brand >}} since the [October update]({{< relref "october-2026-update.md" >}}): how the native cores get built, and how the three apps find each other on a network. 3.4.0 still isn't out. The last section says why.

## Prebuilt cores

A clean build of Provenance used to compile every emulator engine from source. Stella, Mednafen, PPSSPP, Mupen64Plus and the rest were git submodules built inside the app's own SwiftPM graph, so every clean build, on a laptop or in CI, recompiled C and C++ that rarely changes.

Each engine now lives in its own repo, named `Core-<Name>`, with its own unit tests, a smoke test that boots and runs frames, and an XCFramework release for all 6 Apple platforms. Provenance pins a version with `.package(url:exact:)` and links the binary. 12 cores do this on `develop` today:

`Core-Stella`, `Core-Mednafen`, `Core-ProSystem`, `Core-FCEUX`, `Core-PicoDrive`, `Core-SNES9x`, `Core-Mupen64Plus`, `Core-Gambatte`, `Core-VisualBoyAdvance`, `Core-PPSSPP`, `Core-Gen-Plus-GX`, `Core-TGBDual`.

Only the engine is prebuilt. The Swift and Objective-C wrapper that talks to `PVEmulatorCore` stays in the Provenance repo, because it imports Provenance's own packages by relative path. Source builds still work: each core's `Package.swift` records the engine release and the submodule revision it was built from, and if your checkout's submodule doesn't match, the manifest compiles that engine from source. CI also checks that the release tag exists before it uses one. `PV_SOURCE_CORES=all`, `none` or a list of names overrides it (#3999, #4000).

The build and release workflows are shared from [`Provenance-Emu/.github`](https://github.com/Provenance-Emu/.github), so a fix to the tooling lands once instead of 12 times. A merge to a core's default branch cuts the next patch release on its own.

Not converted yet: mGBA, Atari800, 4DO, Bliss, CrabEmu and ep128emu. Dolphin already comes prebuilt, from iCube's own core releases.

## One nearby-sharing protocol

Provenance, [iCube](https://icube-emu.com) and [iFly](https://ifly-emu.com) each spoke their own dialect for "show me the games on that iPad": `_ifly-continuity._tcp`, `_icube-continuity._tcp`, and Provenance listening for both on top of its own. Three protocols and three trust stores.

[ContinuityKit 2.0.0](https://github.com/Provenance-Emu/ContinuityKit) replaced all three on 2026-12-07 (Provenance #3968, iFly #1066, iCube #255). Every app now advertises `_pvcontinuity._tcp` over Bonjour, the connection is TLS pinned to the device's key, and access is a PIN shown on the host (or the CloudKit proof that both devices belong to the same iCloud account). Any of the three apps can browse the others' libraries and copy a game it can run.

Two things to know before you update:

- Old pairings aren't migrated. Devices pair again once.
- Saves, VMU cards, BIOS files and extras don't move between devices in 2.0. Copies carry game files only. Cross-app saves need shared save rules first, and that work is scheduled after the release.

## Where 3.4.0 stands

The rolling alpha (last built 2026-12-15) has all of the above. What's holding the App Store build is one test pass: install 3.3.1 from the App Store on an iPhone, an iPad and an Apple TV, set it up with real libraries, saves and settings, then update in place to the release candidate and check that nothing was lost. That pass hasn't been run on a device yet, and a failure in it blocks the release. The checklist is [`docs/release-3.4.0-todo.md`](https://github.com/Provenance-Emu/Provenance/blob/develop/docs/release-3.4.0-todo.md).

Until then, [Patreon supporters](https://www.patreon.com/provenance) get TestFlight builds through the [beta page](/beta/), and the sideload build is on [/install/](/install/#downloads).
