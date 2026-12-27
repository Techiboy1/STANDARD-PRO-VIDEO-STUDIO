# Electron desktop runtime (Windows x64)

The offline installer includes **Electron 45.8.2**, from the official stable release:
https://github.com/electron/electron/releases/tag/v45.8.2

- Exact binary archive: https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip
- Official checksums: https://github.com/electron/electron/releases/download/v45.8.2/SHASUMS256.txt
- Archive byte size: 158,598,101
- Archive SHA-256: 995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3
- SHASUMS256.txt SHA-256: 237eecd4ebdd6734364b87ee292e359ecd78e05182f68e957df123ba54b20a0d
- electron.exe SHA-256: 6c5e608d5ad6aabc47d95d1ff1769187f511c8d25a3c825ea8c06f47a2063391
- Expanded original runtime: 73 files, 375,096,692 bytes.

Electron is MIT-licensed: https://github.com/electron/electron/blob/v45.8.2/LICENSE
The matching source tree: https://github.com/electron/electron/tree/v45.8.2

The exact official distribution is preserved unmodified under runtime/electron, including
LICENSE (SHA-256 5154e165bd6c2cc0cfbcd8916498c7abab0497923bafcd5cb07673fe8480087d)
and LICENSES.chromium.html (SHA-256 438eec3367c72097014af514ec0b7ddb3c8cc0830f7f699ab396931ed96ee888).
Chromium and the bundled third-party components have their own notices and terms;
retain those complete texts and comply with any applicable corresponding-source or
redistribution requirements before making the full installer publicly downloadable.

The desktop host is separate application source under installer/electron-shell.
It uses a sandboxed BrowserWindow, an isolated desktop profile, the current local Node
backend and the existing independently signed update/bootstrap supervisor. Chrome and
Edge are not required by the Studio. No native npm addon is introduced or relinked.
A future Electron runtime or launcher update requires a new full setup, not the existing
allowlisted signed application-core update. The bundled Electron runtime is intentionally
not part of the application core patch or web demo.
