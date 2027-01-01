# Release Notes

## Version 1.0.15 - 1 January 2027 (cinematic optical quality)
- Native depth-aware optical defocus with visible-subject autofocus on close director shots; lock focus distance or disable lens blur in authored code. Smooth background softening preserves sharp focal detail and opaque silhouettes. Native PBR materials now respond to fill and rim lights.
- Optional offline Blender Cycles quality levels use up to 4/20/64 samples, adaptive sampling on Balanced/High, consistent AgX color management and stable noise sampling. High-quality MP4 clips preserve more detail (H.264 CRF 16). Existing CPU thread limit and denoising retained. No cloud GPU, new model or paid service.
- Actual native 360p/24 FPS moving-camera MP4, Blender draft and high stills and actual draft moving clip verified. Native remains stylized; detailed asset geometry and authored motion remain essential. High Blender renders can be slow on an 8 GB PC.
- Updated User Guide, coder copy and technical reference. Signed core preserves existing runtimes, rigs, voices, projects and activation. New full Windows x64 offline setup contains the unchanged complete packs.

## Version 1.0.14 - 1 January 2027 (cinematic moving cameras)
- Native 3D actor/group tracking, perspective dolly, orbit, truck, crane, follow, handheld and fast sweep; continuous camera rails and guarded rear views in built-in city/room scenes. Existing authored cameras are unchanged.
- Optional Blender sweep, crane and pullback for preset, library and professional cast shots. Updated English User Guide and coder-copy instructions. No additional runtime dependencies or paid services. Native output remains stylized; complex CPU Blender renders may be slow on 8 GB RAM.
- Real native MP4 with dialogue and four moving shots, plus three actual Blender 24 FPS camera clips were verified in workspace QA. Existing offline packs, projects, activation and signed updater are retained.

## Version 1.0.13 - 1 January 2027 (Windows restart reliability)
- Fixed Windows PowerShell returning an erroneous failure for already-exited Electron processes, and handled process-exit races without stopping unrelated processes. Signed update, rollback and runtime-pack protections remain unchanged. If updating from v1.0.11 or v1.0.12 and Studio closes without reopening, open its desktop shortcut once; the staged signed update remains safe.

## Version 1.0.12 - 1 January 2027 (live update workflow maintenance)
- Distinguishes the running installed version from the downloaded or available release; removes duplicate status text and formats release notes safely for readability. The signed Download Update > Install & Restart workflow remains unchanged. All existing projects, runtime packs, voices, rigs and licenses remain intact. New full setups include the same verified runtime packs.

## Version 1.0.11 - 31 December 2026 (Pharmacy-style update flow)
- Visible download byte progress, verified-ready state and direct Install & Restart control on installed Windows desktop; the immutable launcher verifies and applies the signed core. Versions 1.0.9 and 1.0.10 need a final tray exit and reopen to receive this update; later updates use the new button. Existing projects, licenses, runtime and packs remain unchanged.

## Version 1.0.10 - 30 December 2026 (neon module bar and maintenance)
- New premium cyan/violet neon top module bar only, with clear controls in both light and dark mode. Existing workspace colors and red update badge preserved.
- Corrected installed desktop label; updated the guide, README and coder brief to identify the public v1.0.9 full setup and signed v1.0.10 core.
- Existing offline engines, character packs, voices, licenses and projects are unchanged. Fresh installations use the official v1.0.9 setup, then the signed core update.

## Version 1.0.9 - 29 December 2026 (offline encoder and source update)
- Full setup replaces the packaged FFmpeg/FFprobe with the pinned BtbN 9.1 GPL build; existing voices, Blender, rigs, Electron and project features are preserved.
- H.264, HEVC and AAC retained. Older installed engines require the full setup; compatible signed core updates do not change engines.
- Seven reviewed Blender/Piper Python adapters retain explicit GPL-compatible terms; upstream component licenses remain separate.
- Updated English User Guide and coder-copy text.

## Version 1.0.8 - 28 December 2026 (offline Electron desktop setup)
- Full local setup bundles a standalone Electron desktop window, not a conventional Chrome/Edge tab. Upgrading the previous shell requires the full setup once. Compatible signed application-core updates remain separate.
- All existing offline speech, visual and video tools are kept. Exact voice model source and attribution evidence accompanies the local setup; full-binary redistribution clearance remains pending.
- Updated English User Guide and step-by-step coder instructions.

## Version 1.0.7 - 28 December 2026 (signed release maintenance)
- Stable release metadata now clearly rejects missing, duplicate, incomplete or wrong-version signed update assets. Release preflight validates the signed manifest and exact archive before publication.
- Updated version history, User Guide and coder-copy text. The temporary v1.0.6 evaluation installer entry is not a Studio application release and must not be used as an update.
- The new full local setup includes a dedicated app-mode launcher; existing v1.0.4 launchers require the full setup once for this change. Compatible signed core updates preserve runtime packs and customer data.

## Version 1.0.5 - 27 December 2026 (signed core update)
- First independently signed downloadable Studio core update, for installed v1.0.4 and compatible later versions.
- Update manifest and SHA-256-verified compressed core package published with release; original offline engine, voice and character packs remain installed and unchanged.
- User Guide, release notes and coder-copy brief identify the new version.

## Version 1.0.4 - 27 December 2026 (updater bootstrap)
- Installed Studio now supports independently signed and checksum-verified core updates from official GitHub. Click Download Update, save your work, exit Studio from the tray, and reopen to install.
- Failed or interrupted replacement rolls back the application files; projects, offline engines, voices and activation are not replaced.
- A full local installer includes all offline packs; the small core downloads never reinstall those unchanged packs. Source workspaces and the web demo retain notification-only or demo behavior.

## Version 1.0.3 - 27 December 2026 (source release)
- The Windows installer, app launcher, desktop and Start menu shortcuts, tray and installed-app entry now use the same emerald video-clapperboard icon as the Studio header.
- Updated the English User Guide and Give this text to your coder instructions for this release.
- Existing offline engines, voices, projects, licensing and render capabilities are preserved.
- Official release notification detects a newer published version; no automatic binary download or installation. The full offline installer remains for local evaluation only.

## Version 1.0.2 - 27 December 2026 (source release)
- Native 2D and stylized 3D animation, cinematic rigs, timing, contact-aware walk/run, IK grip, jump/landing, camera movement, lighting, shadows, reflections-inspired shading, particles, fog, color grading, motion layers, transitions and timeline graph.
- Six built-in offline neural voices: Pakistani Urdu, US English and UK English; male/female and cartoon pitch styles. Actual dialogue timing, waveform lip sync, separate voice/music/SFX/master levels, and silent scenes preserved. Original procedural sounds and optional music.
- Optional Voice Studio: measured real local dialog lengths, male/female and cartoon voice audition, emotion face codes, native Piper timing and variation, voice clarity EQ/compression, coder-copy instructions; original Sound Library with 28 synthesized effects, optional music moods and timed cue copying. No emotion-trained voice guarantee.
- Up to 20 reference images, reusable OBJ models, 10 ready-made 3D props, 5 vector environments, speech bubbles, lower thirds, and six extra sound effects (footstep, door, spring, rain, wind, click).
- Optional local Blender 5.3.1 pack: real CPU Cycles 3D stills and short clips; editable safe shot JSON, beginner help and Render & Add to Video for original lossless moving frame assets inside a project. No separate Blender download in the planned bundled installer. 4K still option; dedicated Blender short clips up to Full HD. Native Studio retains 4K MP4.
- Eco, Balanced and Detail preview and encoder CPU choices. Target 8 GB RAM; no forced reduction of final video resolution, FPS or selected quality. Actual 4K 25 FPS MP4 and real Blender 24 FPS orbit tests completed on the Main PC.
- Give this text to your coder copies the Studio-specific brief; Open Code File, one-time protected preview confirmation, separate exact native export review, draft/completed project distinction and correct code/timeline/preview settings.
- Updated beginner-friendly offline English guide and integrated version history on the Updates page. Browser-only demo supports code previews, not MP4 export, native Blender rendering or desktop updates.
- Professional Rain and Forest Bird rigs (optional offline pack), authored two-character dialogue, gaze and hand-contact interaction; license attribution preserved.
- 48 non-overlapping short cinematic shots with disk-backed frame cache; protected preview and native Full HD MP4/audiosync verified with 73 generated pages, 118 regression tests passed.
- Red update notification in the module header when a newer official release is found. Startup and periodic check, manual release link; nothing installs silently.
- Full offline runtime packs and the owner installer are separate from this public source release. No public binary redistribution claim.

## Version 1.0.1 - 25 December 2026 (public source)
- Added the offline Roman Urdu User Guide and release notes.
- Added Light/Dark theme switching, remembered locally.
- Continued emerald brand bar, guided projects, code editor, export, and local security protections.

## Version 1.0.0 - 25 December 2026 (initial public source)
- Guided New Project workflow, title, video style, quality, ratio, duration and FPS.
- 2D and 3D-look canvas animation, HD / Full HD / 4K-class dimensions, code editor, preview timeline, draft, MP4 and saved projects.
- Local audio import and rendering, loopback-only backend, project file validation, consent and separate render worker.
- GitHub source repository and official, on-demand release checks.

## Release and safety status
- Review executable code before native MP4 export. Protected preview does not automatically grant native file access.
- Public installer redistribution requires third-party license and corresponding-source clearance. Compatible signed core updates are enabled for installed version 1.0.4 and later; no automatic full-installer download or silent installation. The browser demo remains separate from licensed desktop rendering.
