# Local offline Windows installer

This packaging source rebuilds a **local evaluation installer**, not a public redistribution-ready installer. It does not contain a license signer, private key, activation state, customer projects, user assets or MP4 exports.

Prerequisites: existing local x64 Node executable (set STUDIO_NODE_EXE), Python 3.12+ for running the staging script, Windows .NET compiler (optional STUDIO_CSC_EXE override), NSIS 3.x, built app dist directory, and the separately provisioned verified local offline runtime packs. No packages are downloaded automatically. Current release is 1.0.3.

The Windows setup, launcher, shortcuts, tray and installed-app icon use the same emerald clapperboard mark as the Studio header. Regenerate the multi-size ICO with `node installer/generate-icon.mjs` when the SVG changes and run `node --test installer/icon.test.mjs`.

1. Build the desktop UI with the pinned workspace dependencies.
2. Run python installer/stage_installer.py from the workspace. It creates a new isolated stage, copies explicit program/runtime files, validates no personal/owner material, builds the launcher and probes the staged localhost server. It refuses to overwrite an existing stage.
3. Compile using makensis /DVERSION=1.0.3 /DPAYLOAD=<absolute-stage-payload> /DOUTPUT=<absolute-local-setup-exe> installer/StudioSetup.nsi. Use paths to an empty release destination.

The installer installs per Windows user, adds Desktop/Start menu shortcuts, starts a hidden loopback-only local backend and opens the normal Studio interface in the default browser. Exit Studio from its notification-area tray menu before upgrading/uninstalling. The uninstaller removes only the exact packaged files and empty directories, retaining user projects/media/license state.

No source-cleared public binary is produced: FFmpeg GPLv3-linked build, Blender GPL, Piper GPL and exact corresponding sources/build dependencies remain subject to review. Bundled voice/model cards, license notices and verified Blender character CC BY 4.0 attribution must be preserved. Current local notices explicitly record the outstanding clearance gate.
