const zh = {
  mhContinue: "继续处理",
  mhChecking: "正在检查所选文件能力…",
  mhSize:
    "目标输出尺寸超过某项源素材尺寸。请到目标页调低尺寸或选择原尺寸，再发送。",
  mhTarget_video: "转换视频",
  mhTarget_audio: "提取 / 转换音频",
  mhTarget_image: "转换图片",
  mhTarget_trim: "截取片段",
  mhTarget_merge: "拼接",
  mhTarget_compress: "视频压制",
  mhTarget_frame: "截帧",
  mhTarget_gif: "制作 GIF",
  mhTarget_mux: "换封装",
  mhConfirmTitle: "目标工作台已有素材",
  mhReplaceHint:
    "替换当前源素材并保留输出设置？截取选段会随新源重置；截帧 / GIF 范围按新源校正。只填入草稿，不会启动处理。",
  mhAppendHint:
    "追加会按顺序去重合并（最多 20 项），保留已有素材与输出设置；替换会移除原素材引用。只填入草稿，不会启动处理。",
  mhAppend: "追加合并",
  mhReplace: "替换素材",
  mhSingle: "此目标只接收一个文件，请只选择一项。",
  mhLimit: "合并后超过 20 项，请减少选择或确认替换。未发送任何素材。",
  mhDuplicate: "所选素材已在目标草稿中，没有新增素材。",
  mhSource: "请选择已完成且有输出文件的记录。",
  mhDesktop: "本地文件交接仅支持桌面版。",
  mhSending: "正在检查或保存交接，请稍候。",
  mhLocked: "目标正在提交、处理中或有待确认的提交，请先到目标页处理。",
  mhChanged: "目标草稿已改变，本次未保存。请重新发送。",
  mhInvalid:
    "素材不可用、类型不支持或与目标设置不兼容。请检查目标中的全部素材。",
  mhStorage: "草稿保存失败，未跳转。请修复存储后重试。",
  mhCancelled: "交接已取消。",
  mhMuxMode: "封装页正在合并轨道模式，请先切换到换封装模式。",
  mhSent: "已保存至目标草稿，确认设置后再开始处理。",
};
export const mediaHandoffMessages: Record<
  "zh" | "en" | "zh-TW" | "ja" | "ko",
  Record<keyof typeof zh, string>
> = {
  zh,
  en: {
    mhContinue: "Continue processing",
    mhChecking: "Checking selected files…",
    mhSize:
      "The output size exceeds a source's dimensions. Lower it or select original size at the destination, then send again.",
    mhTarget_video: "Convert video",
    mhTarget_audio: "Extract / convert audio",
    mhTarget_image: "Convert image",
    mhTarget_trim: "Trim",
    mhTarget_merge: "Merge",
    mhTarget_compress: "Compress video",
    mhTarget_frame: "Capture frame",
    mhTarget_gif: "Create GIF",
    mhTarget_mux: "Remux",
    mhConfirmTitle: "The destination already has media",
    mhReplaceHint:
      "Replace the source and keep output settings? Trim segments reset for a new source; frame / GIF ranges adjust to fit it. This only saves a draft and starts no processing.",
    mhAppendHint:
      "Append merges in order, removes duplicates and allows up to 20 items. Existing media and output settings are kept. Replace removes old media references. This only saves a draft and starts no processing.",
    mhAppend: "Append",
    mhReplace: "Replace media",
    mhSingle: "This destination accepts one file. Select just one item.",
    mhLimit:
      "The combined draft exceeds 20 items. Select fewer or confirm replacement. Nothing was sent.",
    mhDuplicate:
      "The selected media is already in the destination draft. Nothing was added.",
    mhSource: "Select completed records with output files.",
    mhDesktop: "Local media handoff requires the desktop app.",
    mhSending: "Checking or saving a handoff. Please wait.",
    mhLocked:
      "The destination is submitting, busy or has an uncertain submission. Resolve it there first.",
    mhChanged: "The destination draft changed. Nothing was saved. Send again.",
    mhInvalid:
      "Media is unavailable, unsupported or incompatible with destination settings. Check all destination media.",
    mhStorage:
      "Could not save the draft. No navigation occurred. Fix storage and retry.",
    mhCancelled: "Handoff cancelled.",
    mhMuxMode:
      "The mux page is combining tracks. Switch it to remux mode first.",
    mhSent: "Saved to the destination draft. Review settings before starting.",
  },
  "zh-TW": {
    mhContinue: "繼續處理",
    mhChecking: "正在檢查所選檔案能力…",
    mhSize:
      "目標輸出尺寸超過某項來源尺寸。請至目標頁降低尺寸或選擇原尺寸，再傳送。",
    mhTarget_video: "轉換影片",
    mhTarget_audio: "擷取 / 轉換音訊",
    mhTarget_image: "轉換圖片",
    mhTarget_trim: "截取片段",
    mhTarget_merge: "拼接",
    mhTarget_compress: "影片壓製",
    mhTarget_frame: "擷取影格",
    mhTarget_gif: "製作 GIF",
    mhTarget_mux: "更換封裝",
    mhConfirmTitle: "目標工作台已有素材",
    mhReplaceHint:
      "取代來源並保留輸出設定？新來源會重設截取片段；影格 / GIF 範圍會依新來源校正。僅儲存草稿，不會開始處理。",
    mhAppendHint:
      "追加會依順序去重合併（最多 20 項），保留現有素材與輸出設定；取代會移除原素材參照。僅儲存草稿，不會開始處理。",
    mhAppend: "追加合併",
    mhReplace: "取代素材",
    mhSingle: "此目標只接受一個檔案，請只選一項。",
    mhLimit: "合併後超過 20 項，請減少選取或確認取代。未傳送任何素材。",
    mhDuplicate: "所選素材已在目標草稿中，沒有新增素材。",
    mhSource: "請選擇已完成且有輸出檔案的紀錄。",
    mhDesktop: "本機檔案交接僅支援桌面版。",
    mhSending: "正在檢查或儲存交接，請稍候。",
    mhLocked: "目標正在提交、處理中或有待確認的提交，請先至目標頁處理。",
    mhChanged: "目標草稿已變更，本次未儲存。請重新傳送。",
    mhInvalid:
      "素材無法使用、類型不支援或與目標設定不相容。請檢查目標中的全部素材。",
    mhStorage: "草稿儲存失敗，未跳轉。請修復儲存後重試。",
    mhCancelled: "交接已取消。",
    mhMuxMode: "封裝頁正在合併軌道模式，請先切換至更換封裝。",
    mhSent: "已儲存至目標草稿，確認設定後再開始處理。",
  },
  ja: {
    mhContinue: "続けて処理",
    mhChecking: "選択ファイルを確認中…",
    mhSize:
      "出力サイズが素材のサイズを超えています。移動先でサイズを下げるか元のサイズを選択してから再送してください。",
    mhTarget_video: "動画を変換",
    mhTarget_audio: "音声を抽出 / 変換",
    mhTarget_image: "画像を変換",
    mhTarget_trim: "区間を切り出す",
    mhTarget_merge: "結合",
    mhTarget_compress: "動画を圧縮",
    mhTarget_frame: "フレームを抽出",
    mhTarget_gif: "GIF を作成",
    mhTarget_mux: "コンテナを変更",
    mhConfirmTitle: "移動先には素材があります",
    mhReplaceHint:
      "出力設定を保って素材を置換しますか？新しい素材では切り出し区間をリセットし、フレーム / GIF 範囲を補正します。下書きのみを保存し、処理は開始しません。",
    mhAppendHint:
      "追加は順序を保ち重複を除いて結合します（最大20件）。既存素材と出力設定を保持します。置換は元の素材参照を削除します。下書きのみを保存し、処理は開始しません。",
    mhAppend: "追加して結合",
    mhReplace: "素材を置換",
    mhSingle:
      "この移動先は1ファイルのみ受け付けます。1件だけ選択してください。",
    mhLimit:
      "結合後は20件を超えます。選択を減らすか置換を確認してください。何も送信していません。",
    mhDuplicate: "選択素材は移動先の下書きにあります。追加はありません。",
    mhSource: "出力ファイルのある完了済み履歴を選択してください。",
    mhDesktop: "ローカル素材の連携にはデスクトップ版が必要です。",
    mhSending: "連携を確認または保存中です。お待ちください。",
    mhLocked:
      "移動先が送信中、処理中、または送信結果未確定です。先に移動先で解決してください。",
    mhChanged:
      "移動先の下書きが変わりました。保存していません。再送してください。",
    mhInvalid:
      "素材が利用不可、非対応、または移動先の設定と互換性がありません。移動先の全素材を確認してください。",
    mhStorage:
      "下書きを保存できず移動していません。保存先を修復して再試行してください。",
    mhCancelled: "連携を取り消しました。",
    mhMuxMode:
      "封装ページはトラック結合モードです。先にコンテナ変更に切り替えてください。",
    mhSent:
      "移動先の下書きに保存しました。設定を確認してから処理を開始してください。",
  },
  ko: {
    mhContinue: "계속 처리",
    mhChecking: "선택한 파일 확인 중…",
    mhSize:
      "출력 크기가 일부 소스 크기를 초과합니다. 대상에서 크기를 줄이거나 원본 크기를 선택한 후 다시 보내세요.",
    mhTarget_video: "동영상 변환",
    mhTarget_audio: "오디오 추출 / 변환",
    mhTarget_image: "이미지 변환",
    mhTarget_trim: "구간 자르기",
    mhTarget_merge: "이어 붙이기",
    mhTarget_compress: "동영상 압축",
    mhTarget_frame: "프레임 추출",
    mhTarget_gif: "GIF 만들기",
    mhTarget_mux: "컨테이너 변경",
    mhConfirmTitle: "대상 작업 공간에 미디어가 있습니다",
    mhReplaceHint:
      "출력 설정을 유지하고 소스를 교체할까요? 새 소스의 자르기 구간은 초기화되고 프레임 / GIF 범위는 조정됩니다. 초안만 저장하며 처리는 시작하지 않습니다.",
    mhAppendHint:
      "추가는 순서를 유지하고 중복을 제거하여 합칩니다(최대 20개). 기존 미디어와 출력 설정을 유지합니다. 교체는 원래 미디어 참조를 제거합니다. 초안만 저장하며 처리는 시작하지 않습니다.",
    mhAppend: "추가하여 합치기",
    mhReplace: "미디어 교체",
    mhSingle: "이 대상은 파일 하나만 받습니다. 한 항목만 선택하세요.",
    mhLimit:
      "합친 초안이 20개를 초과합니다. 선택을 줄이거나 교체를 확인하세요. 전송하지 않았습니다.",
    mhDuplicate:
      "선택한 미디어가 대상 초안에 이미 있습니다. 추가하지 않았습니다.",
    mhSource: "출력 파일이 있는 완료 기록을 선택하세요.",
    mhDesktop: "로컬 파일 연결은 데스크톱 앱에서만 지원합니다.",
    mhSending: "연결을 확인하거나 저장 중입니다. 잠시 기다리세요.",
    mhLocked:
      "대상이 제출 또는 처리 중이거나 제출 결과가 불확실합니다. 먼저 대상 페이지에서 해결하세요.",
    mhChanged: "대상 초안이 변경되어 저장하지 않았습니다. 다시 보내세요.",
    mhInvalid:
      "미디어를 사용할 수 없거나 지원되지 않거나 대상 설정과 호환되지 않습니다. 대상의 모든 미디어를 확인하세요.",
    mhStorage:
      "초안을 저장하지 못해 이동하지 않았습니다. 저장소를 복구한 후 다시 시도하세요.",
    mhCancelled: "연결을 취소했습니다.",
    mhMuxMode:
      "컨테이너 페이지가 트랙 결합 모드입니다. 먼저 컨테이너 변경 모드로 전환하세요.",
    mhSent: "대상 초안에 저장했습니다. 설정을 확인한 후 처리를 시작하세요.",
  },
};
