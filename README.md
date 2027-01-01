# Standard Pro Video Studio
![Studio mark](public/studio-mark.svg)

Version 1.0.15 (cinematic optical quality). A local-first Windows, code-driven video creation workspace. Paste authored video code, preview it in the editor, and export MP4 locally.

## Features
- Native 2D and depth-rendered stylized 3D, timed character motion, camera, lighting, motion graphics, timeline and transitions.
- Optional offline Blender Cycles short shots, named professional character rigs and two-character scenes, and disk-backed cinematic shot preparation. Up to 48 short non-overlapping shots per plan; memory and disk limits apply.
- Six supported local English/Urdu male/female neural voices with measured dialogue timing, separate audio, subtitles and original procedural sound effects; voice models/engine are separate local packs.
- Code-driven Full HD / native 4K MP4, reference gallery, drafts and completed projects.
- Red update badge for newer official GitHub releases. Editing and rendering are offline; release checks require internet. Installed Studio can download signed core updates with visible download progress and Install & Restart; the full Windows x64 setup contains the verified offline packs. This release adds native cinematic camera direction and optional Blender camera motion, retaining the corrected restart workflow.

## Run from source
Requires modern Node.js, npm, FFmpeg and FFprobe. For offline speech and optional Blender shots install separately obtained compatible local engine packs. The public repository excludes proprietary owner signing material, activation state, runtime binaries/model checkpoints, personal projects, outputs and private QA files. The desktop verifies signed machine-bound licenses with a public verification key. No private signing key or owner license generator is included.

```powershell
npm ci
npm run build
npm start
```

Open http://127.0.0.1:3000 and activate with an authorized license. The app runs on loopback only. For a fresh installation download the newest complete Windows x64 setup from official GitHub releases (v1.0.15), then check for signed updates inside Studio. Existing v1.0.11 and later installations use Download Update > Install & Restart. If an earlier v1.0.11 or v1.0.12 updater closes but does not reopen, simply open the desktop shortcut once to apply the verified pending update. Versions 1.0.9 and 1.0.10 require one final tray exit/reopen. Unchanged component sources are linked from their v1.0.9 release.

## Browser preview demo
```powershell
npm ci
npm run build:demo
npm run preview:demo -- --port 3001
```
The browser demo is for preview/testing, not desktop MP4 export or offline Blender/voice-pack rendering. It uses browser storage and browser speech where supported. It has no desktop update or activation routes. The linked Vercel project builds this separate demo, not the local backend. Use hosting consistent with its plan terms.

## Make a video
1. New Projects > New Project: choose title and FPS.
2. Use Give this text to your coder, then paste the resulting complete scene code or open its file.
3. Save & Make Video and confirm only code you trust. Use the timeline, preview, Edit in Code, or optional local creative tools.
4. Save as Draft or export MP4 in the licensed desktop app.

See the [English User Guide](docs/GUIDE_ROMAN_URDU.md), [technical reference](docs/MASTER_REFERENCE.md), [release notes](docs/RELEASE_NOTES.md), [voice runtime notes](docs/BUILT_IN_VOICE_RUNTIME.md), and [third-party notices](docs/third-party/).

## Verification
```powershell
npm run lint
node --import tsx --test scripts/*.test.ts
npm run build
npm run build:demo
```
Run the current regression suite before release; the release notes record verified results. Browser-protected preview, selected actual 3D/voice renders and actual MP4 metadata were checked; complex cinematic quality and long-duration workflows vary by code and hardware.

## Security
Never expose the listener to LAN/WAN or run as administrator. Preview is protected; native TypeScript code can execute with the Windows user's privileges. Review it before allowing native export. Only use authorized media and voices. The public source is not a grant of rights to Standard Pro branding or separately licensed assets. Keep third-party attribution and source obligations when redistributing any runtime.

© 2026 Standard Pro.


## Cinematic moving cameras (v1.0.14 camera quality upgrade)
1. Open **New Projects > Give this text to your coder**. Tell your coder the story and say: use moving native 3D cameras that follow the character, with close-ups, wide shots, side tracking, and front/back views.
2. Your coder writes one complete TypeScript file. In **Video Code**, use **Open Code File**, then **Save & Make Video**. Review each shot; the camera movement is part of the code, not a separate button.
3. The coder can add director:{duration:4,motion:'dolly-in',focus:'Ali',framing:'medium',azimuth:12,intensity:1} to drawStoryStage3D. Pick one: static (locked relative to subject), dolly-in, dolly-out, orbit, truck, crane, follow, handheld, sweep. Azimuth 0 is front, 180 is behind. A shorter authored shot moves faster. Wide fits the group; medium/close crop one named actor.
4. For precise camera paths use cinematicRailAt(time, keys), passing its returned camera through camera3D. Do not use director and camera3D together. Existing projects keep their previous camera behavior. This is real perspective camera movement. The city and room director keeps rear shots on the actor side of the fixed backdrop, automatically widening the lens, or reports an impossible shot. Other obstacle placement and character acting still need authored code.
5. Watch the Preview, then choose **Export MP4**. Use short test shots before 4K on 8 GB RAM. All new camera math runs locally without a new dependency. Native rendering remains stylized; Blender remains optional.
**Optional Blender camera upgrade:** Video Code > Blender 3D > Output Clip > Motion. Choose sweep (fast arc around the subject), crane (rise), or pullback (move away). Then Render Blender Shot or Render & Add to Video. Custom scenes use their own camera keys. Start with 360p Draft on 8 GB RAM. Existing presets and previously rendered clips remain unchanged.

## Cinematic optical quality (v1.0.15)
- Native 3D close-up director shots automatically focus on the visible subject at the center of the frame. A bounded, depth-aware smooth lens blur softens distant scenery while preserving focal detail and opaque edges.
- In the same one-file scene code, use `drawStoryStage3D(ctx,width,height,{place:'city',time:sceneTime,actors,director:{duration:4,motion:'dolly-in',focus:'Pico',framing:'close'},lens:{strength:.8,maxBlur:5}})`. Use `lens:false` to disable automatic close-up focus for faster previews or previous styling. With explicit camera use `lens:{focusDistance:4,strength:.8,maxBlur:5}` to lock focus to the chosen camera-space distance. Valid strength 0–1, maxBlur integer 0–12 physical pixels. Auto-focus uses visible center depth; author a fixed distance if an intervening object crosses the frame.
- Custom opaque 3D uses `drawDepthScene3D(...,{camera,lens:{focusDistance:4,strength:.8,maxBlur:5}})`. This screen-space lens does not blur an external 2D sky/plate or implement glass, motion blur, or ray tracing. Native PBR materials now respond to secondary fill and rim light in both native renderers.
- Optional Blender: choose Draft for testing (4 samples), Balanced for more detail (up to 20), High for the cleanest result (up to 64 adaptive Cycles samples, AgX color management and lower-compression H.264). All modes remain CPU-only with two threads and denoising. High may be considerably slower on 8 GB; no paid service or GPU/cloud dependency.
- Continue using existing Studio code, project and MP4 export workflow. Existing packed clips remain intact, and newly generated shots invalidate stale quality caches. These improvements do not create photorealistic human faces or AI-generated actor motion.
