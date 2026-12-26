Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!ifndef VERSION
!error "VERSION required"
!endif
!ifndef PAYLOAD
!error "PAYLOAD required"
!endif
!ifndef OUTPUT
!error "OUTPUT required"
!endif
Name "Standard Pro Video Studio ${VERSION} (Local evaluation)"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Standard Pro Video Studio"
InstallDirRegKey HKCU "Software\StandardPro\VideoStudio" "InstallDir"
RequestExecutionLevel user
SetCompressor zlib
SetDatablockOptimize on
ShowInstDetails show
ShowUninstDetails show
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Standard Pro Video Studio"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileDescription" "Local offline installer - not cleared for redistribution"
!define MUI_ICON "${PAYLOAD}\studio-mark.ico"
!define MUI_UNICON "${PAYLOAD}\studio-mark.ico"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "This offline package requires 64-bit Windows."
    Abort
  ${EndIf}
FunctionEnd
Function .onVerifyInstDir
  ${If} ${FileExists} "$INSTDIR\*.*"
  ${AndIfNot} ${FileExists} "$INSTDIR\LOCAL-OFFLINE-INSTALLER.txt"
    Abort
  ${EndIf}
FunctionEnd

Section "Video Studio" SecMain
  SetShellVarContext current
  ${If} ${FileExists} "$INSTDIR\StudioLauncher.exe"
    ClearErrors
    ExecWait '"$INSTDIR\StudioLauncher.exe" --is-running' $0
    ${If} ${Errors}
      MessageBox MB_ICONEXCLAMATION "Could not confirm Studio is closed. Setup cannot safely continue."
      Abort
    ${EndIf}
    ${If} $0 != 0
      MessageBox MB_ICONEXCLAMATION "Studio is running. Exit it from the tray and restart setup."
      Abort
    ${EndIf}
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD}\*"
  CreateDirectory "$INSTDIR\projects"
  CreateDirectory "$INSTDIR\output"
  CreateDirectory "$INSTDIR\assets\audio"
  CreateDirectory "$INSTDIR\assets\images"
  WriteRegStr HKCU "Software\StandardPro\VideoStudio" "InstallDir" "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StandardProVideoStudio" "DisplayName" "Standard Pro Video Studio"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StandardProVideoStudio" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StandardProVideoStudio" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StandardProVideoStudio" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StandardProVideoStudio" "DisplayIcon" "$INSTDIR\StudioLauncher.exe,0"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StandardProVideoStudio" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StandardProVideoStudio" "NoRepair" 1
  CreateDirectory "$SMPROGRAMS\Standard Pro Video Studio"
  CreateShortCut "$DESKTOP\Standard Pro Video Studio.lnk" "$INSTDIR\StudioLauncher.exe" "" "$INSTDIR\studio-mark.ico" 0
  CreateShortCut "$SMPROGRAMS\Standard Pro Video Studio\Video Studio.lnk" "$INSTDIR\StudioLauncher.exe" "" "$INSTDIR\studio-mark.ico" 0
  CreateShortCut "$SMPROGRAMS\Standard Pro Video Studio\Uninstall.lnk" "$INSTDIR\Uninstall.exe"
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  ${If} ${FileExists} "$INSTDIR\StudioLauncher.exe"
    ClearErrors
    ExecWait '"$INSTDIR\StudioLauncher.exe" --is-running' $0
    ${If} ${Errors}
      MessageBox MB_ICONEXCLAMATION "Could not confirm Studio is closed. Setup cannot safely continue."
      Abort
    ${EndIf}
    ${If} $0 != 0
      MessageBox MB_ICONEXCLAMATION "Studio is running. Exit it from the tray and restart uninstall."
      Abort
    ${EndIf}
  ${EndIf}
  Delete "$DESKTOP\Standard Pro Video Studio.lnk"
  Delete "$SMPROGRAMS\Standard Pro Video Studio\Video Studio.lnk"
  Delete "$SMPROGRAMS\Standard Pro Video Studio\Uninstall.lnk"
  RMDir "$SMPROGRAMS\Standard Pro Video Studio"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StandardProVideoStudio"
  DeleteRegKey HKCU "Software\StandardPro\VideoStudio"
  ; Delete only bundled files, not arbitrary directory trees. User projects, MP4s,
  ; pictures/audio assets, trust and activation state remain on disk.
  !include "${PAYLOAD}\..\uninstall-files.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd


