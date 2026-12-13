; Registers the app identity Windows uses for toast notifications and taskbar
; grouping. Without this, notifications are attributed to "Electron" and the
; toast/taskbar icon falls back to Electron's logo.
!macro customInstall
  WriteRegStr HKCU "Software\Classes\AppUserModelId\com.marine.seafarerstoolkit" "DisplayName" "Seafarers Toolkit"
  WriteRegStr HKCU "Software\Classes\AppUserModelId\com.marine.seafarerstoolkit" "IconUri" "$INSTDIR\resources\icon.ico"
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Classes\AppUserModelId\com.marine.seafarerstoolkit"
!macroend
