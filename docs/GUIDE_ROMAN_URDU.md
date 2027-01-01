# Complete User Guide | Standard Pro Video Studio 1.0.15

## 1. Start here: you do not need to be a designer or coder
This Studio turns complete video code into editable animation previews and MP4 videos. You can ask an AI assistant or a human coder for the code. Tell them your story in ordinary words; they do the coding. Studio handles the rendering on your computer. All basic editing, rendering, sound generation and the optional bundled Blender engine work locally. Internet is needed only when you use an external AI service or Studio checks official GitHub releases (at startup, periodically or when you click Check for updates).

### Where do you want to go?
- Make a new video: New Projects > Give this text to your coder > + New Project.
- Continue unfinished work: New Projects > Resume Draft.
- Open a finished video: Saved Projects > Editor, Edit in Code or MP4.
- Add your photos or logos: Code screen > Reference Images > Browse Images.
- Edit motion or timing: Code screen > Timeline & Graph.
- Reuse a 3D model: Code screen > Asset Library.
- Create real rendered 3D shots: Code screen > Blender 3D.
- Test voices, feelings, facial expressions or sounds: Code screen > Voice Studio.
- Watch or export: Code screen > Save & Make Video > Preview > Export MP4.
- Learn about updates: Updates & User Guide > Updates.
- Read instructions: Updates & User Guide > User Guide.

## 2. Computer requirements and offline setup
The Studio's minimum target is an 8 GB RAM, 64-bit Windows 10/11 computer with a four-core CPU. 16 GB or more is recommended for larger projects. The lightweight built-in CPU 2D/3D engine does not require a dedicated GPU. Blender's interactive interface has its own GPU/driver requirements, and heavy 3D scenes may need more memory. Rendering can take time even when playback is smooth.
The local workspace includes Node.js, Python/Piper voice models with offline phoneme alignment, FFmpeg/FFprobe and a separately loaded optional Blender pack. The Main PC has a verified local pack. The public source release does not include the offline runtime binaries. For a new PC, download the newest complete Windows x64 setup (v1.0.15) from official GitHub releases; offline packs are included. Check Updates & User Guide after setup. The source workspace currently opens locally at http://127.0.0.1:3000.

### Open the local offline installer version
After installation, open Standard Pro Video Studio using the emerald video-clapperboard icon on your Desktop or Start menu. All existing runtime packs are included in the complete public setup (v1.0.15). The v1.0.11 signed core adds the in-app update progress and Install & Restart workflow; no runtime replacement is needed. The version 1.0.9 full setup uses a bundled Electron desktop window, like a standalone Windows application. It does not require Chrome or Edge for Studio editing and rendering. Older installations need the new full setup once to receive the bundled Electron launcher and updated FFmpeg 9.1 encoder. Signed application-core updates cannot replace the launcher or offline runtime packs. Online links may open your browser only when you choose them. The window X closes the Electron window only, so an ongoing export can finish. Open Studio from the shortcut or tray to return. To actually close Studio, right-click its notification-area tray icon and choose Exit Video Studio; save your work and finish or cancel renders first. For a downloaded update, version 1.0.11 offers Install & Restart in the Updates page. Versions 1.0.9 and 1.0.10 still need tray exit and reopen once to install version 1.0.11; alternatively run the full setup. Your existing projects and activation are retained. Keep the latest official full setup and source-access notices for a clean reinstall.

## 3. The top bar and project modules
The top module bar now uses a neon cyan and violet gradient. Light/Dark changes the rest of the workspace as before; the header and red update notification remain easy to see.
- New Projects shows unfinished projects and the New Project button.
- Saved Projects shows successfully exported projects and last MP4s.
- Updates & User Guide shows the current version, Check for updates, version history and this guide. A red dot next to the module selector means GitHub has a newer release; click it to see release details. If Download Update is shown, click it to fetch and verify the small update. Save all work, then click Install & Restart on version 1.0.11 and later. When updating from versions 1.0.9 and 1.0.10, use tray exit and reopen once. Updates preserve projects, voice and Blender packs, and activation. If you are on version 1.0.3 or earlier, install the new full setup once to enable this feature.
- Back and Forward move between screens. Light/Dark changes the theme and remembers your preference locally.
- Before leaving an edited project, choose Save Draft to preserve unsaved code.

## 4. Make your first video in six easy steps
1. Open New Projects and click Give this text to your coder. The complete Studio-specific instructions are copied to your clipboard.
2. Open your preferred AI assistant or send the text to your coder. Paste it. The coder will ask for your story, style, characters, language, length, FPS, aspect ratio, voice and sound preferences.
3. In Studio, click + New Project. Enter a video title and choose FPS, then click Create Project.
4. In the Code screen, replace the placeholder with the complete TypeScript file the coder gives you. Use Ctrl+A then paste; if you have a .txt, .ts or .json file, click Open Code File.
5. Click Save & Make Video. On the first preview of this project, choose Yes only for code you trust. The protected preview opens and you can watch, scrub or edit it.
6. Click Export MP4, select encoding quality, codec and PC performance, review the exact code for native export if requested, then choose Review & Queue Export or Queue Render. On Export Complete, click Download MP4.

### Example request to your coder
"Make a 20-second 3D cartoon in 16:9 Full HD at 24 FPS. Ali and Sara meet in a park and speak Pakistani Urdu. Ali is happy, Sara is curious. Use Roman Urdu captions, no background music, and a bird sound at the start. Make the characters walk naturally, with changing camera angles and matching mouth and facial expressions. Give me the complete Studio-compatible TypeScript code."
You may describe an ad, a story, an explainer or any other original visual idea. You do not have to write code yourself.

## 5. Video quality, FPS and duration
FPS is frames per second: 24 FPS looks cinematic, 25 FPS is also common, 30 FPS looks smooth, and 60 FPS needs more processing. The New Project screen asks for title and FPS; the full video code defines the final actual resolution, aspect ratio, FPS, duration and visual style.
- HD landscape: 1280 x 720.
- Full HD landscape: 1920 x 1080.
- 4K UHD landscape: 3840 x 2160.
- 16:9 landscape for YouTube; 9:16 vertical for Shorts/Reels/Status; 1:1 square; 4:5 portrait.
- Duration means total seconds. All scene durations must add up to the project duration. The engine permits bounded projects up to four hours, but long 4K videos require significant render time and disk space.

## 6. Performance settings for your PC
Open the Preview screen and use the Preview performance selector.
- Eco: 640-pixel longest edge, up to 15 FPS preview presentation. Good for rough checks or a slow computer.
- Balanced: 960-pixel longest edge, up to 30 FPS preview. Default 8 GB target.
- Detail: 1280-pixel longest edge, up to 60 FPS preview. Useful on faster hardware.
These settings change the preview only. The real final MP4 retains the code's actual dimensions, FPS and duration.
In Export MP4 > PC performance, Eco uses 2 encoder threads, Balanced 4, Detail 8. Choosing Eco does not automatically lower final resolution or selected encoding quality; it may take longer. Draft encoding is fastest; Balanced is normal; High is for the final detailed output. Only one render runs at a time.

## 7. Code screen and safe preview
The main Video Code tab is where you write or paste a complete TypeScript video. Show advanced files displays project.config.ts, scenes.ts and subtitles.ts for coders. A valid complete bundle exports projectConfig, scenes and subtitles. Use only the documented Studio helpers imported from ../../studio.
- Open Code File: loads a code file without immediately executing it.
- Save Draft: validates and saves the work without running the preview.
- Save & Make Video: validates, saves and opens the protected video preview.
- Trust pasted code?: first-time in-app permission for the protected preview. Yes opens the preview; No keeps the draft. Subsequent edits in that project do not repeat preview permission.
- Native MP4 export: a separate, exact-code review is required before the unrestricted native renderer executes code. Review only trusted code. Protected preview permission is not unrestricted Windows access.
If a code error appears, copy the exact error to your coder and request a complete corrected file. An invalid save does not silently replace the last valid source.

## 8. Add and edit motion: Timeline & Graph
In the Code screen, click Timeline & Graph.
- Add Motion Track: create a named animated value.
- Glide, Bounce, Zoom, Fade and Hold: ready-made starting motion curves.
- Keyframes: specify time in global seconds, a value and easing.
- Apply to Video Code: inserts the editable motion graph into the current code.
The coder must use motion('track name') in the scene. A track that is not read by scene code does not automatically move an object. On the Preview screen the actual scene cuts, transition types and durations follow the validated video code.

## 9. Add photos and artwork: Reference Images
In the Code screen, use the right-side Reference Images panel.
Click Browse Images or drag and drop one or more PNG, JPG or WebP files. Maximum 20 numbered slots, up to 10 MB per input image. Studio normalizes images locally. Slot numbers are stable. Tell your coder which numbered image is the reference for which scene. They can use drawReferenceImage for an optional image or requireReferenceImage for a required slot. Missing required reference images produce an error. An uploaded picture is not automatically interpreted as a new 3D animation.

## 10. Reusable models and graphics: Asset Library
In the Code screen, click Asset Library. Import a local .obj geometry file up to 100 KB. Save it in the reusable library (up to 20 models); click Insert in Code if the scene should use that model. Only geometry is imported, not external textures, scripts or unsupported rig formats.
Studio also includes ready-made code tools:
- 2D worlds: forest, city, room, beach and space; office, store, classroom, kitchen and stage.
- Native stylized 3D characters, animals, world geometry, camera and articulated poses.
- Ten built-in 3D props: phone, laptop, chair, desk, car, tree, house, shop, parcel and lamp.
- Graphic overlays: speech bubble, lower third and callout.
- Motion: walk/run pose, planted-foot contact, turn, jump, landing, grip, wave, expressions, keyframes and easing.
- Camera, lighting, shadows, materials, perspective, fog, particles, transitions and color grading.
Tell the coder what you want to see. They use the correct helpers in the scene code. You do not have to manually model a character. Native 3D is stylized; different code and proper character motion are needed for professional results.

## 11. Real rendered 3D: Blender 3D
In the Code screen, click Blender 3D. Pack Ready means the optional local Blender engine is installed in this workspace.
- Product, Robot, Abstract, Bird and Cutaway Presets: ready-made starting scenes. Custom preset opens editable JSON for any original scene your coder authors using the supported 3D shapes, materials, lighting and keyframes.
- Output: Still creates a PNG image; Clip creates a short moving 3D shot.
- 3D model: sphere, cube, torus or robot. Material: matte, metal or gloss. Lighting: studio, warm or cool. Object/Stage colors control the model and stage.
- Motion: static, orbit (camera moves around the model), turntable (model rotates). Clips are 1, 2 or 4 seconds at 24/30 FPS. Resolution 360p, 480p, 720p, 1080p; 4K is a still-only option in this companion tool.
- Render quality: Draft (fast test), Balanced, High (more samples). Start small on an 8 GB PC.
- Render Blender Shot: create and download a PNG picture or a separate MP4 (talking bird includes the exact local speech). Add a downloaded PNG through Reference Images if needed.
- Render & Add to Video: choose Clip first. This saves actual lossless Blender frame pages inside the current project, ready for main Studio scene code.
- Copy Blender scene instructions: gives your coder the exact generated manifest. They include its page names in requiredImages and use drawBlenderClipFrame in your video scenes. Studio can then render the original Blender motion with captions, voiceovers, effects and transitions. The source resolution remains the actual rendered resolution.
- Paste JSON shot code: an alternative for coders to provide exact safe JSON shot settings. This is different from the main TypeScript video editor. No arbitrary Python or .blend file execution is accepted.
- Cancel render: cancels an in-progress Blender shot. Generated frames stay on disk; only up to four decoded pages are held per frame. Project cache limit is 2 GB, 1536 pages and 6 billion stored pixels. Use up to 48 short shots (1, 2 or 4 seconds) or mix native scenes. Longer, higher-resolution rendering is slower, and the disk limit still applies; generic MP4 import is not yet supported.
Additional controls: Aspect ratio (landscape, vertical or square), Camera framing (wide, medium, close or detail), Dolly (camera moves closer), Truck (camera moves sideways), depth-of-field background blur and facial emotion. If using Bird > Talk, enter the speaker, caption, language, voice and delivery emotion; the tool generates the real audio first and drives the beak or custom named mesh morph from the voice model's actual phoneme timing and audio waveform. Copy Blender scene instructions includes the exact dialogue asset; your coder must reuse it at the scene start, not generate a second voice. The 8 GB project memory check runs before rendering; completed frames and measured remaining time are shown during the render. Custom scenes use the coder's exact camera and object keys. The tool remains bounded, not arbitrary script execution. Blender uses actual CPU Cycles materials, lights, shadows and reflections. It is not loaded when the normal Studio is started. Every complex shot must be deliberately authored and rendered.
- For other cartoons, products, architecture, educational and technical videos, use Custom preset. Ask your coder to define models, shapes or mesh geometry, group joints, animated object transforms, camera shots and light settings in safe Blender JSON. The coder can also create custom facial shape keys, wood/fabric/stone/metal/feather surface details, optical focus and bind the mouth shapes to the actual offline speech waveform using speechRig. This is an authored rig workflow; detailed textures, real-world models and advanced facial acting need good authored assets. It does not generate a complete realistic film from a story alone.
- When using a talking Custom scene, use the exact copied speech file with its matching rendered frames. Do not stretch, loop or recreate the talking clip; render a new one if timing or dialogue changes. Use captions only on that scene in the main timeline. Use ordinary native subtitles/dialogue for other scenes.

### Automatic Cinematic Skill from your normal video code
Ask your coder for one complete Cinematic Skill video file using the copied coder instructions. Paste it into Video Code and click Save & Make Video, exactly as usual. There is no new module or button to learn. Studio reads the special JSON shot plan from the code, renders the requested Blender clips in order, uses the existing offline voice alignment, and inserts the real image pages and matching audio into your editable project. Repeat Save & Make Video reuses identical verified shots; changed shots are rendered again. Save Draft saves only the code, not expensive Blender work. Watch the real progress text. For custom characters, the coder can bind facial morphs to blink, gaze, eyebrow, smile and speech curves. The engine is code-driven; detailed characters and scenes still need carefully authored models and motion. The 8 GB project memory budget limits the total pre-rendered Blender pages; split larger projects or combine selective Blender shots with native scenes. Browser demo cannot perform the local Blender step.

## 12. Test voices and feelings: Voice Studio
In the Code screen, click Voice Studio > Voices & Dialogue.
1. Enter Speaker name (for example, Ali). Select Language: Pakistani Urdu, US English or British English.
2. Select Voice: Male, Female or Cartoon style. Six local neural voices are available; cartoon style changes delivery using the model's controls.
3. Caption on video is what viewers read. Words to speak is what the model says. For Urdu, write spoken words in Urdu script; the caption may be Roman Urdu.
4. Feeling / face: neutral, happy, sad, angry, surprised or curious. This sets facial-expression timing for the named actor and adjusts voice delivery. Pitch changes how high/low it sounds; Speed changes speaking pace; Pause after adds silence between dialogue lines. Optional natural, warm, energetic, deep and cartoon delivery presets provide starting values. Voice clarity adds gentle voice-only EQ and compression.
5. + Add Speaker / Dialogue creates additional lines, up to eight per audition. Keep a speaker's voice and accent consistent; change the speaker name for a different voice.
6. Generate & Listen creates an actual offline voice audition and measures each unpadded voice's duration. Play the sample. Download WAV sample if you want to hear it outside Studio.
7. Copy Voice Instructions copies the exact measured dialogue cues, names, language, spokenText, caption, emotion, pitch/rate and recommended timing. Give that text to your coder with the story. They keep the timings and use mouthForSpeaker and emotionForSpeaker on the correct characters.
8. Copy Voice + Sound Instructions includes the optional sound/music cue settings too. Paste the resulting complete video code from the coder into the main Video Code tab, then Save & Make Video.
If the coder has already provided suitable dialogue in the main video code, Voice Studio is optional. Facial expression follows the speaker's timed emotion and the six bundled aligned voice models supply measured sound timing. Studio maps the timing to lip shapes (closed, open, round, wide or narrow) with acoustic fallback for unmatched sounds and keeps silent characters closed. Generate & Listen shows whether the line used model-timed or acoustic lip sync. Native Piper pronunciation variation, pace, sentence pauses, pitch and EQ improve delivery; these are not a truly emotion-trained human acting model and perfect pronunciation or lip sync cannot be guaranteed.

## 13. Animal sounds, nature, objects and music: Sound Library
In the Code screen, click Voice Studio > Sound Library.
- Sound category: Animal sounds, Nature sounds, Objects and actions, Cartoon and motion.
- Sound effect: select the desired original synthesized effect. For example, dog bark, cow moo, rain, thunder, ocean waves, phone ring, knock, footsteps, whoosh, spring or impact.
- Effect volume and Effect pitch adjust the selected sound.
- Place sound at (seconds): global video time where this sound should begin. Listen Sound lets you hear a short preview.
- Add Sound Cue: saves that timed effect in the current list. Remove deletes only that cue.
- Original background music: none, calm, cinematic, uplifting, energetic or tech. Music level controls volume. Listen Original Music previews the original procedural mood. Choose none for a silent background.
- Copy Sound Instructions: gives the coder exact sound IDs, timing, volume, pitch and music settings.
These 28 sound effects and original music moods are built-in synthesized simulations, not recorded natural audio or copyrighted songs. Do not ask the coder to recreate a protected song. Keep voiceoverVolume, musicVolume, sfxVolume and masterVolume independent. If no voice or music is wanted, the code should keep that scene silent. Arbitrary licensed recordings are not included; imported local audio must be authorized and match the documented audio fields.

## 14. Preview and final MP4 export
After Save & Make Video, watch the Preview. Use Play/Pause, timeline scrubber, previous/next frame, captions/audio toggle and scene buttons. Edit in Code returns to your source; Save as Draft keeps the unfinished work.
Click Export MP4. Choose Draft, Balanced or High encoding quality; H.264 / AVC for broad phone and WhatsApp compatibility, H.265 / HEVC for smaller files but slower processing; choose CPU performance. The displayed resolution, FPS and duration come from the actual reviewed project. Review native code if prompted; render queue progress shows percentage, frames and estimated time. Cancel if necessary. When Export Complete appears, Download MP4. Completed projects appear in Saved Projects. If you change code after exporting, render again for the new version.

## 15. Drafts, saved projects and backup
New Projects > Resume Draft reopens unfinished work. Delete Draft/Project asks for confirmation. Finished projects: Saved Projects > Edit in Code, Editor or MP4. Delete removes the project from the active list with recovery handling; exported MP4s remain protected. Never delete while a project is rendering.
Back up local projects (including their references and generated Blender assets), assets/audio, assets/images and output. Keep owner license keys and private project files out of the public repository. Public source releases are different from customer videos and owner keys.

## 16. Updates and release notes
Open Updates & User Guide > Updates. The current version is the version actually installed and running. Latest release is the available GitHub version; a downloaded update is not installed until Studio restarts. Studio checks official stable GitHub releases on startup and periodically; click Check for updates to refresh. Below the button, Release Notes lists changes by version. User Guide is the second tab. Installed versions 1.0.4 and later can download compatible signed core updates. If Download Update is unavailable, read the status; a release missing signed files will not install. Click Download Update to see the download progress. Save your work and finish all renders, then click Install & Restart and confirm. Studio closes and reopens itself to apply the verified update. Version 1.0.13 fixes an earlier Windows process-cleanup issue. If Studio on 1.0.11 or 1.0.12 closes without reopening, open the desktop shortcut once; the verified update remains pending and safe. Versions 1.0.9 and 1.0.10 need the existing manual tray exit/reopen once to receive version 1.0.11 and its new workflow. Nothing installs silently. The online demo allows browser preview only, not desktop Blender/Voice Studio backend, desktop updates or MP4 export.

## 17. Troubleshooting
- Code syntax error: copy the exact error to the coder. Replace the full code or Open Code File; do not paste an incomplete fragment.
- Preview blank: check project config, durations, scene render functions and required references/assets.
- Voice does not speak: check voice ID, language, proper Urdu spoken text and dialogue length. Use Voice Studio to measure and listen before rendering.
- Mouth or face is wrong: tell the coder to pass the exact named speaker to mouthForSpeaker and emotionForSpeaker and define emotion in the cue.
- Blender Pack unavailable: restart Studio if installed; normal tools still work. The optional offline Blender pack must be present.
- Blender render slow or frame budget exceeded: choose Draft, shorter clip or smaller source resolution. High-resolution source frames cannot be faked by upscaling.
- Final export blocked: review the exact trusted code, ensure no active render, and check messages. Do not bypass review.
- GitHub check fails: retry with internet; local editing and rendering still work.
- PC feels slow: Eco Preview and Eco encoder threads reduce workload without changing code-defined final resolution. Heavy projects may take longer.

## 18. Quality, safety and support
Studio renders authored content, not automatic cinema-quality AI footage. Good videos depend on detailed scene code, assets, animation, camera, dialogue and the chosen renderer. Actual 4K native export, local Urdu/English voice timing, optional real Blender shot composition, and representative previews/MP4s have been tested; full arbitrary long projects and every expressive accent are not certified. Keep the loopback Studio local, use authorized assets, and never approve untrusted native code. Public full-installer redistribution review remains pending. Signed compatible core updates are available for installed versions 1.0.4 and later.
Support: Standard Pro by Techi | Call / WhatsApp 03399012829.





### Native Story Stage (no Blender required)

Use this for original clean-outline TV-style cartoons or shaded native 2D animation. The coder can now use named reusable characters, scene motion keys, natural blink/gaze, walk-contact timing and speech-driven mouths through the normal **Video Code** editor. No additional button or download is needed.

1. Click **New Project** and choose your title/FPS.
2. Click **Give this text to your coder** and ask for a Native Story Stage cartoon with appropriate characters, scenes and dialogue.
3. Open the complete code file with **Open Code File**, then click **Save & Make Video**. Review trusted code, preview, and choose **Export MP4**.
4. The code can switch between **drawStoryStage2D** (clean cel or shaded) and **drawStoryStage3D** (native stylized mesh rendering). Define the same character ID and appearance for every scene. Use exact dialogue speaker IDs. The native stage uses offline voices, caption timing and existing music/SFX automatically when authored in projectConfig and subtitles.
5. Optional Blender multicharacter shot: code can define a cast of up to four original crow/parrot/pigeon/chick rigs with distinct colors, positions, expressions, camera focus and motion keyframes. It is optional; native video does not require Blender. One speaking cast actor per shot must match its real speech cue. The same existing one-paste cinematic plan works.

Native 3D is CPU-rendered stylized geometry, not photorealistic or a text-to-video model. Detailed scene assets, motion authoring and human-quality voice acting still determine quality; we do not claim reference-film fidelity. The existing Blender atlas budget and 8 GB target still apply. Native detailed 3D has a bounded object budget; keep shots to one or two detailed birds or small casts on basic PCs.

## Native depth-rendered 3D (no Blender required)

The default Native Story Stage 3D now uses a real opaque per-pixel depth buffer, perspective-correct vertex lighting, near-plane clipping, and a directional shadow map. Native `drawDepthScene3D` is an optional low-level renderer for custom opaque 3D meshes. The original `drawMeshScene3D` painter remains available for legacy/transparent/wireframe content. Native Story Stage supports original detailed batched forest/courtyard/room/beach/space geometry, rounded boxes, distinct bird feather meshes, and separate native 2D animation.

- Use **Give this text to your coder**, request native 3D or optional Blender. The coder returns one complete code file. **Open Code File** > **Save & Make Video** > review > **Export MP4**.
- Example: drawStoryStage3D(ctx,width,height,{place:'city',time:sceneTime,actors,renderer:'depth',detail:'rich',shadows:true,mouthForSpeaker,emotionForSpeaker}). Native depth is default; explicit `detail:'simple'` reduces scene geometry; `shadows:false` disables cast shadows for slower PCs. `renderer:'legacy'` is explicit and uses the older painter (simple set). Use `drawStoryStage2D` for flat or shaded TV-style animation.
- Low-level: drawDepthScene3D(ctx,width,height,objects,{camera:{position:[3,2,6],target:[0,1,0],fov:45}, lightDirection:[-1,2,1],ambient:.35,shadows:true,shadowResolution:512,shadowStrength:.4}). Object materials support opaque colors, smooth mesh normals, roughness, metalness, emissive and optional analytic PBR. Transparent and wireframe objects fail clearly; use legacy painter for those. This is a CPU rasterizer with real depth and shadow maps, not ray tracing, GPU rendering or photorealistic assets.
- The pixel surface follows the actual preview/export canvas; native depth supports up to 4K pixel budget (8.4 million pixels) and 128 opaque objects/50K source vertices/50K faces/100K triangles. High resolution and complex scenes can take longer on 8 GB RAM. 2D and legacy renderers remain unchanged.
- Optional Blender uses real Cycles materials, lighting, shadows and upgraded tapered feather geometry, named cast and exact dialogue timing. One-paste Cinematic Skill still prepares clips automatically. Its existing bounded atlas budget applies; it is not a whole-film unlimited Blender workflow.

## Professional offline character rig library (optional Blender)

The normal code editor can now select actual licensed professionally sculpted characters, not just basic procedural models: Rain (human) and Forest Bird (detailed feathered bird), from Blender Studio. These are bundled reviewed data-only rigs, with real skeleton/face controls and original materials. No paid service, extra download for the customer or external add-on is required when the ready pack is bundled.

1. Click New Project > Give this text to your coder. Ask for a library-character shot and tell the coder the actor name, motion, feeling and dialogue.
2. Open the complete TypeScript file and click Save & Make Video. The same one-paste cinematic plan automatically prepares the real Blender shot.
3. Optional manual creative tool: Blender 3D > Character preset > Offline character rig > Rain or Forest Bird. Choose draft first, camera framing, action and emotion. The fixed source appearance is preserved; color/material controls apply to basic models, not the pre-rigged asset.
4. Talking clips generate local voice first and animate the actual jaw/beak with matching phoneme/waveform timing. Movement presets are authored for this rig; supported gestures include idle, react, wave, walk, talk. One actor per library shot for now. Facial/motion quality is still bounded; human acting and arbitrary interactions are not automatically guaranteed.
5. Each rendered character shot contains a small visible Blender Foundation / CC BY 4.0 creator credit; this is attribution for the free models, not a paid service. Keep this credit in redistributed videos.

The optional Blender engine still uses bounded 1/2/4-second atlas clips. Larger and more detailed rigs take longer on 8 GB RAM. For native cartoons continue to use drawStoryStage2D or drawStoryStage3D. Read the third-party attribution record in the workspace documentation before distributing any installer.

## Professional two-character interaction (one code file)

Use the same **Give this text to your coder** > **Open Code File** > **Save & Make Video** workflow. The optional offline Blender engine can now instantiate two independent professional library characters in the same shot, including two copies of Rain. Rain costumes may be tinted independently while preserving original textures. Forest Bird retains its original materials. No additional paid service or external download is required for the local pack.

- Two unique named actors, rig IDs rain/forest-bird, world position [x,y,z] in meters, scale, yaw in degrees, action and emotion. Keyframes can change position, yaw, body action and emotion at shot-local times. Use named lookAt to turn head/eyes toward another actor. Human rigs also have bounded reach, hug and handshake poses with named target. Handshake actors must name each other and be in handshake action at the same time. Position characters within physically reachable distance; the system reports an explicit error instead of stretching limbs out of range. Finger interlocking, collision/cloth simulation and production-quality choreography are not automatic. Hug uses authored wrist targets, not automatic full contact physics.
- For a human actor use optional costumeColor (six-digit hex) to tint the top material. Bird and human scales are bounded; use standard-sized human models, enlarge the small bird deliberately when needed.
- Use a dialogues array of short, nonoverlapping, exact named actor slots, each with voice/language/text/start/end/emotion. The renderer synthesizes actual audio first and drives only the active rig's jaw/beak using its measured mouth family. A character may wave or walk while speaking. Caption-only subtitles go at the correct global time; no duplicate native speech. One verified combined dialogue WAV per shot remains separate from music/SFX. No claim of perfect lip geometry or real emotion-trained acting.
- Choose optional Blender 3D > Cast preset or provide the exact library-cast JSON in the one-paste cinematic block. Native 2D/native depth 3D remain independent. The current 8 GB-friendly cast is limited to two professional rigs per shot and short 1/2/4-second Blender atlas clips. Rich rigs can be slow; start at 360p Draft. CC BY 4.0 creator credit is rendered automatically for each distinct library model.

## Update notification

A red dot beside the desktop module selector means a newer official GitHub release was found. Click it to open Updates & User Guide; use Check for updates to refresh. Studio checks on startup and every six hours while open. Updates are optional and require internet; creation and export remain offline. Nothing installs automatically. The online demo does not check desktop updates.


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
