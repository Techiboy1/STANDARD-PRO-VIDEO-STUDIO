import os, pathlib, shutil, stat, subprocess, json, hashlib, sys, re, zipfile
ROOT=pathlib.Path(__file__).resolve().parent.parent
VERSION=json.loads((ROOT/'package.json').read_text(encoding='utf-8-sig'))['version']
if not isinstance(VERSION,str) or not re.fullmatch(r'(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)',VERSION):
    raise SystemExit('Expected a stable semantic version; refuse to package.')
D=ROOT/'installer'; STAGE=D/('build-v'+VERSION); PAYLOAD=STAGE/'payload'
RELEASE=ROOT/'releases'/('v'+VERSION)
# Isolated one-time staging: never overwrite a prior directory or existing installer.
if STAGE.exists(): raise SystemExit('Staging directory already exists; choose a fresh audited stage.')
STAGE.mkdir();PAYLOAD.mkdir();RELEASE.mkdir(parents=True,exist_ok=True)
def validate(p):
    s=p.lstat()
    if p.is_symlink() or (getattr(s,'st_file_attributes',0)&0x400) or not (stat.S_ISDIR(s.st_mode) or stat.S_ISREG(s.st_mode)):raise ValueError('Link or unusual source: '+str(p))
def copy(src,dst):
    validate(src)
    if src.is_file():
        dst.parent.mkdir(parents=True,exist_ok=True)
        if dst.exists():raise ValueError('Duplicate destination: '+str(dst))
        shutil.copy2(src,dst);return
    dst.mkdir(parents=True,exist_ok=True)
    for item in sorted(src.iterdir()):
        # Omit only developer build caches, hidden credentials and Python bytecode.
        name=item.name.lower()
        if name in ('.git','.github','.vite','.vite-temp','.cache','.npmrc','__pycache__','.bin') or name.startswith('.env') or name.endswith(('.pyc','.pyo')):continue
        copy(item,dst/item.name)
def take(rel):copy(ROOT/rel,PAYLOAD/rel)
for rel in ('server.ts','package.json','package-lock.json','tsconfig.json','README.md','dist','studio','templates','node_modules','assets/README.md'):take(rel)
for rel in ('GUIDE_ROMAN_URDU.md','MASTER_REFERENCE.md','RELEASE_NOTES.md','BUILT_IN_VOICE_RUNTIME.md','third-party'):
    take('docs/'+rel)
scripts='blender-assets.ts blender-engine.ts blender-library-shot.py blender-professional-cast.py blender-shot.py character-library.ts cinematic-skill-engine.ts github-updates.ts update-workflow.ts license-crypto.ts license-public-key.ts license-state.ts local-tools.ts native-code-approval.ts project-audio.ts project-loader.ts project-metadata.ts protect-license.ps1 reference-image.ts render-core.ts render-launcher.ts render-settings.ts render-worker.ts security-policy.ts serial-render-queue.ts shared-images.ts speak-windows.ps1 speech-plan.ts speech.ts synthesize-speech.py video-code-input.ts voice-lab-engine.ts'.split()
for name in scripts:take('scripts/'+name)
# Desktop signed-update bootstrap helper is an explicit, non-secret runtime file.
take('installer/studio-updater.mjs')
# Runtime and portable development-free offline packs.
for rel in ('voice-runtime/bin','voice-runtime/python','voice-runtime/packages','voice-runtime/aligned-models','voice-runtime/voice-pack-manifest.json'):take(rel)
for p in (ROOT/'voice-runtime').iterdir():
    if p.is_file() and (p.suffix in ('.onnx','.json') or 'MODEL_CARD' in p.name or 'LICENSE' in p.name): 
        dst=PAYLOAD/'voice-runtime'/p.name
        if not dst.exists():copy(p,dst)
take('engine-packs/blender')
for name in ('rain-safe.blend','forest-bird-safe.blend'):take('engine-packs/character-library/'+name)
node_exe=os.environ.get('STUDIO_NODE_EXE') or shutil.which('node.exe') or shutil.which('node')
if not node_exe:raise ValueError('Set STUDIO_NODE_EXE to the local Node executable.')
copy(pathlib.Path(node_exe),PAYLOAD/'runtime'/'node.exe')
# Validate the exact official Windows x64 Node binary before staging its notices.
node_record=next((line.split()[0] for line in (ROOT/'docs/third-party/Node-v26.13.1-SHASUMS256.txt').read_text(encoding='utf-8').splitlines() if len(line.split())==2 and line.split()[1] in ('win-x64/node.exe','*win-x64/node.exe')),None)
with (PAYLOAD/'runtime/node.exe').open('rb') as f:
    if not node_record or hashlib.file_digest(f,'sha256').hexdigest()!=node_record.lower():raise ValueError('Node runtime does not match verified official v26.13.1 checksum.')
# Offline Electron desktop host is pinned independently of the npm dependency lock.
# The customer never downloads it. Extract only the exact official win32-x64
# archive; keep every distribution file and all original Electron/Chromium notices.
ELECTRON_VERSION='45.8.2'
ELECTRON_ARCHIVE_SHA256='995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
ELECTRON_CHECKSUMS_SHA256='237eecd4ebdd6734364b87ee292e359ecd78e05182f68e957df123ba54b20a0d'
electron_archive_name='electron-v'+ELECTRON_VERSION+'-win32-x64.zip'
electron_source=ROOT/'engine-packs'/('electron-official-'+ELECTRON_VERSION)
electron_archive=electron_source/electron_archive_name
electron_checksums=electron_source/'SHASUMS256.txt'
def digest_filefile(p):
    validate(p)
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
if digest_filefile(electron_archive)!=ELECTRON_ARCHIVE_SHA256 or electron_archive.stat().st_size!=158598101:
    raise ValueError('Bundled Electron official archive hash/size mismatch.')
if digest_filefile(electron_checksums)!=ELECTRON_CHECKSUMS_SHA256:
    raise ValueError('Bundled Electron official checksum file mismatch.')
official_record=next((line.split()[0] for line in electron_checksums.read_text(encoding='utf-8').splitlines() if len(line.split())==2 and line.split()[1].lstrip('*')==electron_archive_name),None)
if official_record!=ELECTRON_ARCHIVE_SHA256:raise ValueError('Electron ZIP does not match the official SHA256 record.')
electron_target=PAYLOAD/'runtime'/'electron'
electron_target.mkdir(parents=True,exist_ok=False)
with zipfile.ZipFile(electron_archive) as z:
    seen=set()
    for info in z.infolist():
        p=pathlib.PurePosixPath(info.filename)
        if p.is_absolute() or not p.parts or ':' in info.filename or '\\' in info.filename or any(x in ('.','..') for x in p.parts) or stat.S_ISLNK(info.external_attr>>16):
            raise ValueError('Unsafe official Electron archive entry.')
        key=info.filename.rstrip('/').lower()
        if key in seen:raise ValueError('Duplicate official Electron archive entry.')
        seen.add(key)
    z.extractall(electron_target)
for rel in ('electron.exe','resources.pak','resources/default_app.asar','LICENSE','LICENSES.chromium.html'):
    if not (electron_target/rel).is_file():raise ValueError('Missing official Electron runtime file '+rel)
if digest_filefile(electron_target/'electron.exe')!='6c5e608d5ad6aabc47d95d1ff1769187f511c8d25a3c825ea8c06f47a2063391':
    raise ValueError('Electron executable hash mismatch.')
for name in ('package.json','main.cjs','shell.cjs','policy.cjs'):
    take('installer/electron-shell/'+name)

# Exact corresponding source obligations for remaining native bundles are still pending.
license_dir=PAYLOAD/'third-party-notices';license_dir.mkdir()
(LICENSE:=license_dir/'NOTICES.txt').write_text(f"""LOCAL EVALUATION COPY - NOT CLEARED FOR PUBLIC REDISTRIBUTION
Studio {VERSION}
Node.js v26.13.1: https://github.com/nodejs/node/tree/v26.13.1 (MIT and bundled third-party terms; exact official LICENSE and matching binary checksum retained in docs/third-party).
Electron v45.8.2: official pinned Windows x64 distribution; MIT LICENSE and complete LICENSES.chromium.html retain component notices under runtime/electron. Source and SHA-256 provenance documented in docs/third-party/ELECTRON-RUNTIME.md; public redistribution obligations for all bundled components remain subject to review.
Python portable runtime: PSF license packaged under voice-runtime/python/LICENSE.txt.
Bundled npm libraries retain their original package files including license/NOTICE files where provided. Explicit compiled browser MIT/ISC notices are in third-party-notices/browser/; these are separate from unresolved third-party offline binary distribution obligations.
FFmpeg & FFprobe n9.1-63-g97bfcd7fe3-20261227: pinned BtbN Win64 GPL 9.1 build. See docs/third-party/FFMPEG-9.1-SOURCE.md and ffmpeg-build.txt; matching source, recipe and archived dependency-cache hashes verified. Public release requires completion of corresponding-source review.
Blender 5.3.1: GNU GPL-2.0-or-later; original copyright.txt, license directory and COPYING included. https://www.blender.org/about/license/ ; exact corresponding source/build information pending.
Piper TTS 1.9.2: GPL-3.0-or-later. https://github.com/OHF-Voice/piper1-gpl ; package license files retained. Exact corresponding native binary source/build inputs pending.
ONNX Runtime: MIT; numpy, packaging, protobuf and other dependencies retain package metadata and original license files. Alignment output models are derived from original voice models by exposing alignment data from existing network outputs, as documented in the attached alignment manifest.
Original voice cards remain under voice-runtime. Joe voice CC0, LJSpeech public-domain source, Cori dataset CC BY 4.0 (NVIDIA Hi-Fi Multi-Speaker English TTS, and Cori Samuel/LibriVox), Northern English male CC BY-SA 4.0 (OpenSLR 83; retain ShareAlike for derivatives as applicable), Urdu Aegis female MIT and Fasih male MIT as marked in source cards; owner reports obtaining Urdu voice redistribution permission; retain source/model attribution and original model license terms. This installer does not impose additional restrictions on third-party code or assets; restrictions apply only to Standard Pro proprietary portions as permitted.
Rain and Forest Bird derived assets: CC BY 4.0 Blender Foundation/Blender Studio. See docs/third-party/BLENDER-STUDIO-CHARACTER-LICENSES.md for source attribution and modifications. Original archives intentionally excluded.
No customer content, private license signer, activation state, or private update key is contained in this setup. This local package must not be uploaded or shared until corresponding-source obligations and all exact component licenses are cleared. No paid tools used.
""",encoding='utf-8')
for name,expected in [('ffmpeg.exe','5b4bca3d0c71c8372132a493a207c8ab626e5386454ecb1de113cd27b7228bfa'),('ffprobe.exe','4f37245f7bc72b264cec5efdf2e0d9338e888a2712f353822f2c194b0b425e63')]:
    if digest_filefile(PAYLOAD/'voice-runtime/bin'/name)!=expected:raise ValueError('Pinned FFmpeg build mismatch: '+name)
ff=subprocess.run([str(PAYLOAD/'voice-runtime/bin/ffmpeg.exe'),'-version'],capture_output=True,text=True,check=True)
(license_dir/'ffmpeg-build.txt').write_text(ff.stdout,encoding='utf-8')
copy(ROOT/'voice-runtime/packages/piper_tts-1.9.2.dist-info/licenses/COPYING',license_dir/'GPL-3.0.txt')
# Preserve exact local package license/NOTICE text for the compiled browser UI and build helper output.
browser_packages=('react','react-dom','scheduler','lucide-react','zod','tailwindcss','vite','esbuild','esbuild-wasm','@tailwindcss/vite','@vitejs/plugin-react')
for name in browser_packages:
    source=ROOT/'node_modules'/name
    meta=json.loads((source/'package.json').read_text(encoding='utf-8'))
    if meta.get('license') not in ('MIT','ISC'):
        raise ValueError('Review browser dependency license: '+name)
    notices=[f for f in source.iterdir() if f.is_file() and f.name.upper().startswith(('LICENSE','NOTICE','COPYING'))]
    if not notices:raise ValueError('Missing original browser dependency license text: '+name)
    for f in notices:copy(f,license_dir/'browser'/name.replace('/','__')/f.name)
(PAYLOAD/'LOCAL-OFFLINE-INSTALLER.txt').write_text(f"STANDARD PRO VIDEO STUDIO {VERSION}\nLocal offline installer evaluation. Public redistribution pending clearance.\nLaunch from Desktop or Start menu. Studio opens its bundled offline Electron desktop window, with no separate browser, paid service or network setup. Activation requires your own license. Exit the tray app before setup/uninstall. Projects, outputs and assets are preserved on uninstall.\n",encoding='utf-8')
copy(D/'studio-mark.ico',PAYLOAD/'studio-mark.ico')
# Compile the Win32 .NET launcher using Windows' existing compiler, without installing software.
csc=os.environ.get('STUDIO_CSC_EXE') or str(pathlib.Path(os.environ.get('SystemRoot',r'C:\Windows'))/'Microsoft.NET'/'Framework64'/'v4.0.30319'/'csc.exe')
subprocess.run([csc,'/nologo','/target:winexe','/platform:x64','/optimize+','/win32icon:'+str(PAYLOAD/'studio-mark.ico'),'/out:'+str(PAYLOAD/'StudioLauncher.exe'),'/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll',str(D/'StudioLauncher.cs')],check=True)
# Validate that the required runtime exists and no private project or license state enters installer.
for p in ('engine-packs/blender/blender.exe','voice-runtime/python/python.exe','voice-runtime/bin/ffmpeg.exe','voice-runtime/bin/ffprobe.exe','runtime/node.exe','runtime/electron/electron.exe','installer/electron-shell/main.cjs','dist/index.html','dist/studio-preview-sandbox.js','dist/studio-preview-worker.js','scripts/license-public-key.ts','installer/studio-updater.mjs','StudioLauncher.exe'):
    if not (PAYLOAD/p).is_file():raise ValueError('Missing runtime file '+p)
files=[p for p in PAYLOAD.rglob('*') if p.is_file()]
for p in files:
    parts=[s.lower() for s in p.relative_to(PAYLOAD).parts]
    if parts[0] in ('projects','output','.license-owner','.studio-license','.update-owner','.studio-update','desktop-shell-profile','desktop-browser-profile') or any(s in ('.studio-trust.json','standard-pro-video-studio-license-generator.html','studio-private-key.pem','python-path.txt') for s in parts):raise ValueError('Private file in payload '+str(p.relative_to(PAYLOAD)))
    if parts[:2] in (['assets','audio'],['assets','images']):raise ValueError('User asset in payload '+str(p.relative_to(PAYLOAD)))
# Uninstaller removes exact packaged files and empty directories only, never recursive user-data removal.
def nsis_escape(rel):return str(rel).replace('$','$$').replace('"','$\\"')
dirs=sorted([p for p in PAYLOAD.rglob('*') if p.is_dir()],key=lambda p:-len(p.parts))
lines=['Delete "$INSTDIR\\'+nsis_escape(p.relative_to(PAYLOAD))+'"' for p in files]+['RMDir "$INSTDIR\\'+nsis_escape(p.relative_to(PAYLOAD))+'"' for p in dirs]
(STAGE/'uninstall-files.nsh').write_text('\n'.join(lines)+'\n',encoding='utf-8')
# Exact bundled byte count and hashes for core packs.
entries={}
for rel in ['runtime/node.exe','voice-runtime/python/python.exe','voice-runtime/bin/ffmpeg.exe','voice-runtime/bin/ffprobe.exe','engine-packs/blender/blender.exe','engine-packs/character-library/rain-safe.blend','engine-packs/character-library/forest-bird-safe.blend']+[str(p.relative_to(PAYLOAD)) for p in (PAYLOAD/'voice-runtime/aligned-models').glob('*.onnx')]:
    p=PAYLOAD/rel
    with p.open('rb') as f:digest=hashlib.file_digest(f,'sha256').hexdigest()
    entries[rel]={'size':p.stat().st_size,'sha256':digest}
electron_entries={str(p.relative_to(PAYLOAD)):{'size':p.stat().st_size,'sha256':digest_filefile(p)} for p in electron_target.rglob('*') if p.is_file()}
manifest={'electronRuntime':{'version':ELECTRON_VERSION,'officialArchiveSha256':ELECTRON_ARCHIVE_SHA256,'files':electron_entries},'version':VERSION,'files':len(files),'bytes':sum(p.stat().st_size for p in files),'localOnly':True,'corePacks':entries}
(RELEASE/'LOCAL-Installer-Pack-Manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in manifest.items() if k not in ('corePacks','electronRuntime')}),flush=True)
# Smoke test stage server launcher: no system install, no browser, no live app modifications.
probe=subprocess.run([str(PAYLOAD/'StudioLauncher.exe'),'--probe'],timeout=75)
if probe.returncode:raise ValueError('Staged launcher probe failed: '+str(probe.returncode))
print('STAGED LAUNCHER PROBE PASS',flush=True)
# Stage probe can create empty dirs; no activation/trust write is permitted.
for rel in ('.studio-license','.studio-trust.json','.license-owner','.update-owner','.studio-update'):
    if (PAYLOAD/rel).exists():raise ValueError('Unexpected private state from probe')
