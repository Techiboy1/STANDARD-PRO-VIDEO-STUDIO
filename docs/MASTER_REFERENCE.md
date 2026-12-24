# Technical Reference

## Source and execution
The React frontend talks to the guarded Express backend on 127.0.0.1. All non-read API requests require the local Studio request header and pass Host/Origin/Fetch-Metadata validation. The project engine renders Canvas 2D frames through the browser and a separate Node/Canvas/FFmpeg worker. Project code is only executed after exact digest approval; on Windows the owner sees a native default-No confirmation. This is a trust boundary, not an OS sandbox.

## AI code contract
The guided wizard creates `project.config.ts`, `scenes.ts` and `subtitles.ts`. Copy AI Prompt embeds the user's chosen dimensions, FPS and duration. The usual AI response should be one `scenes.ts` module exporting `scenes: SceneDefinition[]`, with each scene's positive duration totaling the configured duration. Only use drawing primitives from `../../studio`, deterministic visual effects and local authorized assets. Do not introduce arbitrary filesystem/network access or dynamic imports. Advanced code tabs expose the other two files. A three-file JSON object with exactly these filenames as keys can also be pasted in Scene Code. Save validates the bundle before performing atomic per-file replacement; caught failures roll back original file contents.

## Resolution and rendering
HD long edge 1280, Full HD 1920, 4K 3840. Landscape is 1280×720 / 1920×1080 / 3840×2160. Portrait rotates dimensions; square and 4:5 use the corresponding long edge. Actual 3D mesh rendering is not implemented; 3D-look uses Canvas perspective, layered lighting and camera effects.

`studio/types.ts` defines the project and scene contracts; `studio/index.ts` exports reusable visual tools. `studio/schema.ts` validates configuration. `scripts/project-loader.ts` restricts imports, safe paths and code trust. `scripts/render-core.ts` draws frames and encodes MP4; `scripts/render-launcher.ts` isolates rendering into a worker. FFprobe validates completed video. A render job can be cancelled, and only one runs at a time. Existing audio may be imported from authorized files. New project audio is off by default. Preview uses browser capabilities and export uses FFmpeg; exact browser/export media parity is not guaranteed without testing each output.

## Project storage and updates
Projects and assets live under the workspace and output MP4 files under `output/`. Those directories, local trust digests and development logs are not part of public source. The Updates page checks one fixed HTTPS GitHub releases endpoint after the user clicks Check for updates. The source version is compared only to stable semantic release tags. No executable download or installation is enabled until a packaging and signed-release process is ready.

## Developer commands
Install once: `npm ci`. Build: `npm run build`. Run production: `npm start`. Typecheck: `npm run lint`. Security and workflow tests: `node --import tsx --test scripts/security.test.ts scripts/workflow.test.ts`. Local-only development: `npm run dev`.
