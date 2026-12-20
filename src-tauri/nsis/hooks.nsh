; Save the FiveM folder picked on the setup page. The launcher reads this
; value from HKCU\Software\VWLauncher when config.json has no five_m_root.
!macro NSIS_HOOK_PREINSTALL
  ${If} $FiveMRootChosen = 1
  ${AndIf} $FiveMRoot != ""
    WriteRegStr HKCU "Software\VWLauncher" "FiveMRoot" "$FiveMRoot"
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegValue HKCU "Software\VWLauncher" "FiveMRoot"
  DeleteRegKey /ifempty HKCU "Software\VWLauncher"
!macroend

; Modern folder picker using IFileDialog (Vista+). Scrolls to and selects the
; initial folder. Returns the chosen path on the stack, or "" on cancel.
!define /ifndef CLSID_FileOpenDialog {DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7}
!define /ifndef IID_IFileDialog {42F85136-DB7E-439C-85F1-E4075D135FC8}
!define /ifndef IID_IShellItem {43826D1E-E718-42EE-BC55-A1E261C37BFE}

Function BrowseForFolder
  Pop $0
  Push $1
  Push $2
  Push $3
  Push $4
  Push $5

  StrCpy $4 ""

  System::Call "ole32::CoCreateInstance(g '${CLSID_FileOpenDialog}', i 0, i 1, g '${IID_IFileDialog}', *i .r1) i.r2"
  ${If} $2 == 0
    System::Call "$1->9(i 0x60) i.r2"                          ; SetOptions
    ${If} $2 == 0
      ${If} $0 != ""
        System::Call "shell32::SHCreateItemFromParsingName(w r0, i 0, g '${IID_IShellItem}', *i .r3) i.r2"
        ${If} $2 == 0
          System::Call "$1->12(i $3) i.r2"                    ; SetFolder
          System::Call "$3->2()"                              ; Release
        ${EndIf}
      ${EndIf}
      System::Call "$1->17(w 'Select the FiveM folder') i.r2"  ; SetTitle
      System::Call "$1->3(i $hwndparent) i.r2"                ; Show
      ${If} $2 == 0
        System::Call "$1->20(*i .r3) i.r2"                  ; GetResult
        ${If} $2 == 0
          System::Call "$3->5(i 0x80058000, *i .r5) i.r2"  ; GetDisplayName
          ${If} $2 == 0
            System::Call "*$5(&w${NSIS_MAX_STRLEN} .r4)"
            System::Call "ole32::CoTaskMemFree(i $5)"
          ${EndIf}
          System::Call "$3->2()"                            ; Release
        ${EndIf}
      ${EndIf}
    ${EndIf}
    System::Call "$1->2()"                                    ; Release
  ${EndIf}

  StrCpy $0 $4
  Pop $5
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Push $0
FunctionEnd