# Local offline Windows installer

This packaging source builds a **local evaluation installer**, not a public redistribution-ready full installer. It includes no license signer, update signer, private keys, activation state, pending updates, project data, user assets or MP4 exports.

Prerequisites: existing local x64 Node executable (set STUDIO_NODE_EXE), Python 3.12+ for running the staging script, Windows .NET compiler (optional STUDIO_CSC_EXE override), NSIS 3.x, built app dist directory, and separately provisioned verified local offline runtime packs. No packages are downloaded automatically. Build version is read from package.json and must be a stable semantic version.

1. Build desktop UI with the pinned workspace dependencies. Ensure version, docs and launcher source match the intended release.
2. Run python installer/stage_installer.py from the workspace. This stages into installer/build-v<VERSION>/payload, copies explicit application/runtime files and the immutable studio-updater.mjs helper, validates private-state exclusions, preserves exact bundled browser license notices, builds the branded launcher and probes the staged localhost server. It refuses to overwrite an existing stage.
3. Compile using makensis /DVERSION=<VERSION> /DPAYLOAD=<absolute-stage-payload> /DOUTPUT=<absolute-local-setup-exe> installer/StudioSetup.nsi. Use an unused release destination under releases/v<VERSION>.

The full installer installs per Windows user, adds Desktop/Start menu shortcuts, starts a hidden loopback-only local backend and opens the normal Studio interface in the default browser. Exit Studio from its notification-area tray menu before upgrading/uninstalling. The uninstaller removes only exact packaged files and empty directories, retaining user-created projects/media/license state.

## Signed core updates (v1.0.4 and later)

Install the full Windows setup once to establish the bundled updater with a pinned public verification key. Update checks and confirmed downloads use the official GitHub release. Core updates carry a separately signed manifest and a SHA-256-checked allowlisted application archive, excluding offline engine/model/runtime packs and private state. The launcher applies a verified queued update while Studio is closed on the next launch; existing runtime packs and customer data remain in place. The signed core patch is separate from the full setup, and cannot be used if the pinned dependency-lock fingerprint requires a different runtime. Do not manually replace the verifier, accept arbitrary download origins, or distribute private signing material.

No source-cleared public full binary is produced: FFmpeg GPLv3-linked build, Blender GPL, Piper GPL and exact corresponding sources/build dependencies remain subject to review. Bundled voice/model cards, license notices and verified Blender character CC BY 4.0 attribution must be preserved. Current local notices explicitly record the outstanding clearance gate.
