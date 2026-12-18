!ifndef BUILD_UNINSTALLER
  ; The finish-page choice owns interactive desktop shortcut creation.
  !define DO_NOT_CREATE_DESKTOP_SHORTCUT

  !macro customFinishPage
    Var /GLOBAL NyaCatchShortcutError
    Var /GLOBAL NyaCatchLaunchArgs

    Function NyaCatchStartApp
      ${If} ${isUpdated}
        StrCpy $NyaCatchLaunchArgs "--updated"
      ${Else}
        StrCpy $NyaCatchLaunchArgs ""
      ${EndIf}
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$NyaCatchLaunchArgs"
    FunctionEnd

    Function NyaCatchCreateDesktopShortcut
      ${IfNot} ${isNoDesktopShortcut}
        ClearErrors
        CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
        ${If} ${Errors}
          MessageBox MB_OK|MB_ICONEXCLAMATION "$NyaCatchShortcutError"
          Return
        ${EndIf}
        WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
        System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, p 0, p 0)'
      ${EndIf}
    FunctionEnd

    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_TEXT "Run NyaCatch now"
    !define MUI_FINISHPAGE_RUN_FUNCTION NyaCatchStartApp
    ; MUI's second optional checkbox supports a callback without opening a file.
    !define MUI_FINISHPAGE_SHOWREADME
    !define MUI_FINISHPAGE_SHOWREADME_TEXT "Create desktop shortcut"
    !define MUI_FINISHPAGE_SHOWREADME_FUNCTION NyaCatchCreateDesktopShortcut
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW NyaCatchFinishPageShow
    !insertmacro MUI_PAGE_FINISH

    Function NyaCatchFinishPageShow
      StrCpy $NyaCatchShortcutError "Could not create the desktop shortcut. You can still open NyaCatch from the Start menu."
      ; Other installer languages retain the English fallback.
      ${Switch} $LANGUAGE
        ${Case} 2052
          StrCpy $NyaCatchShortcutError "未能创建桌面快捷方式，你仍可从开始菜单打开喵拾。"
          ${NSD_SetText} $mui.FinishPage.Run "现在运行喵拾"
          ${NSD_SetText} $mui.FinishPage.ShowReadme "创建桌面快捷方式"
          ${Break}
        ${Case} 1028
          StrCpy $NyaCatchShortcutError "無法建立桌面捷徑，仍可從開始功能表開啟喵拾。"
          ${NSD_SetText} $mui.FinishPage.Run "立即執行喵拾"
          ${NSD_SetText} $mui.FinishPage.ShowReadme "建立桌面捷徑"
          ${Break}
        ${Case} 1041
          StrCpy $NyaCatchShortcutError "ショートカットを作成できませんでした。スタートメニューから起動できます。"
          ${NSD_SetText} $mui.FinishPage.Run "今すぐNyaCatchを起動する"
          ${NSD_SetText} $mui.FinishPage.ShowReadme "デスクトップにショートカットを作成する"
          ${Break}
        ${Case} 1042
          StrCpy $NyaCatchShortcutError "바탕 화면 바로 가기를 만들 수 없습니다. 시작 메뉴에서 실행할 수 있습니다."
          ${NSD_SetText} $mui.FinishPage.Run "지금 NyaCatch 실행"
          ${NSD_SetText} $mui.FinishPage.ShowReadme "바탕 화면 바로 가기 만들기"
          ${Break}
      ${EndSwitch}
      ${If} ${isNoDesktopShortcut}
        ${NSD_Uncheck} $mui.FinishPage.ShowReadme
        EnableWindow $mui.FinishPage.ShowReadme 0
      ${EndIf}
    FunctionEnd
  !macroend
!endif
