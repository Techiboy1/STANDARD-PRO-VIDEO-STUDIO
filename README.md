# Standard Pro Video Studio

![Studio mark](public/studio-mark.svg)

A local-first, code-driven video creation workspace for Windows. Choose a project title, resolution, aspect ratio, duration and FPS, paste AI-generated scene code, preview it in the editor and export H.264 MP4. Built for Standard Pro by Techi.

## Features
- Guided new project: 2D and **3D-look (2.5D)** animations, HD/Full HD/4K-class pixel dimensions, 16:9, 9:16, 1:1, 4:5.
- Copy a project-specific AI prompt, paste scene code, save a draft or Save & Make Video. Optional configuration and subtitles files remain editable.
- Live local Canvas preview, playback, timeline and Edit in Code. Export using FFmpeg and revisit saved projects.
- Import existing authorized voiceover/audio (WAV, MP3, AAC, M4A, FLAC, OGG), with simple audio-aware preview and export.
- Local-only HTTP listener, safe paths, validation before saves, owner-confirmed exact code trust, separate render worker and verified export.
- On-demand official GitHub release checks. Signed installer/update delivery is a future packaging milestone; no unsigned update executes.

## Run from source
Current source build requires a supported modern Node.js runtime (Node 22.13+ or 24/26; tested Node 26), npm, FFmpeg and FFprobe on PATH. Internet is needed to install dependencies initially and check releases; ordinary creation/rendering stays on the PC. Python is not required by this engine; a future Windows installer may bundle it for supported local AI/media workflows.

```powershell
npm ci
npm run build
npm start
```
Open http://127.0.0.1:3000. Development: `npm run dev`. The one-click Windows installer is not included in this source release yet.

## Make a video
1. **New Projects → + New Project**, select title, style, video quality, ratio, duration and FPS.
2. Copy AI Prompt, add your idea to the AI, and paste the returned scene code. Advanced files are optional.
3. Click **Save & Make Video**. Read the exact Windows code review prompt and approve only code you actually trust. Unapproved code stays saved and cannot execute.
4. Play in the editor, use **Edit in Code** for changes and **Download MP4** to render/export.
5. Download the verified MP4; revisit through **Saved Projects**. Output files are stored locally.

See [Roman Urdu guide](docs/GUIDE_ROMAN_URDU.md) and [technical reference](docs/MASTER_REFERENCE.md).

## Tests
```powershell
npm run lint
node --import tsx --test scripts/security.test.ts scripts/workflow.test.ts
npm run build
node --import tsx scripts/security-http-smoke.ts
node --import tsx scripts/security-render-smoke.ts
```
The render smoke uses a silent synthetic fixture and deletes only its own generated test files.

## Security and limitations
Never expose the listener to LAN/WAN or run as administrator. AI-generated TypeScript is executable software, not an inert video file. Code approval is exact and fail-closed, but trusted code is not isolated from the full privileges of your Windows user. Use only reviewed code and media. There is no true 3D mesh renderer, bundled AI model, cloud generation service or production installer yet. 4K uses more CPU/RAM and render time. Imported audio must be yours or authorized. Local content, outputs, credentials and code trust records are excluded from this public repository.

Project-specific code and media remain on your computer. Source visibility does not itself grant third-party rights in the Standard Pro brand or in private assets. © 2026 Standard Pro.
