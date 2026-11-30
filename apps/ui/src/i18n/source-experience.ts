export const sourceExperienceMessages = {
  zh: {
    seAudioMuted: "网页静音",
    seAudioOn: "网页有声",
    seAudioUnknown: "声音未确认",
    seAudioReadHint: "未能确认网页声音设置，点击重新读取。",
    seAudioEnableHint:
      "软件已将网页静音，点击开启声音；网站播放器可能还有独立的静音开关。",
    seAudioMuteHint: "点击关闭网页声音；此设置与高级设置、独立窗口同步。",
    seResourceSummary: "{{groups}} 组 · {{requests}} 条请求",
    seResourceBadge: "{{groups}} 组资源，来自 {{requests}} 条请求",
    seChooseVariant: "清晰度 / 格式",
    sePlaylist: "播放列表",
    seUnknownQuality: "清晰度未知",
    seRequestsDetails: "原始请求（{{count}}）",
    seUseRequest: "使用此请求",
    seRequestSelected: "已选此请求",
    seAuxiliary: "{{count}} 条分片或辅助请求",
    seAuxiliaryHint: "这些请求可能不是完整媒体，需要时可展开查看。",
    seGroupedHint: "已知同一媒体的请求已合并显示，原始链接和请求头保留。",
    seRemoveGroup: "移除此组（{{count}} 条请求）",
    meChangeLink: "更换链接",
    meOpenSource: "打开原网页",
    meOpenFailed: "无法打开原网页，请复制链接后手动访问。",
    meRetryLater: "稍后重试",
    meIdentified: "媒体已识别",
    meIdentifiedHint: "本次已识别媒体与格式，尚未验证完整下载可用性。",
    meTitle_drm: "内容受 DRM 保护",
    meHint_drm: "此内容带有 DRM 保护，当前无法提取。请更换不受保护的素材。",
    meTitle_timeout: "请求超时",
    meHint_timeout:
      "检查网络和代理后重新解析。重复超时可先确认原网页是否可访问。",
    meTitle_network: "网络连接失败",
    meHint_network: "请在软件设置 → 网络与代理检查连接，再重新解析。",
    meTitle_restricted: "来源访问受限",
    meHint_restricted:
      "请确认原网页是否公开、可访问。网页中的登录不会自动同步到匿名解析。",
    meTitle_unavailable: "链接或媒体已不可用",
    meHint_unavailable:
      "原内容可能已删除、失效或不再公开。请打开原网页核对，或更换新的完整链接。",
    meTitle_unsupported: "未找到可用媒体格式",
    meHint_unsupported:
      "此链接没有返回当前支持的格式。可换用作品详情页或其他素材，不能据此判断整个网站都不支持。",
    meTitle_service: "来源服务暂时异常",
    meHint_service:
      "上游服务响应异常，可稍后重新解析；若反复失败，请展开详情查看原因。",
    meTitle_verification: "媒体验证未完成",
    meHint_verification: "已找到资源，但未能确认媒体信息。检查连接后重新解析。",
    meTitle_unknown: "未能完成操作",
    meHint_unknown:
      "可重新解析或更换链接；若重复失败，请展开详情保留错误信息。",
    "meTitle_rate-limit": "来源请求受限",
    "meHint_rate-limit": "请求过于频繁，请稍后重试。持续重试可能延长限制时间。",
  },
  "zh-TW": {
    seAudioMuted: "網頁靜音",
    seAudioOn: "網頁有聲",
    seAudioUnknown: "聲音未確認",
    seAudioReadHint: "無法確認網頁聲音設定，點擊重新讀取。",
    seAudioEnableHint:
      "軟體已將網頁靜音，點擊開啟；網站播放器可能另有靜音開關。",
    seAudioMuteHint: "點擊關閉網頁聲音；與進階設定、獨立視窗同步。",
    seResourceSummary: "{{groups}} 組 · {{requests}} 個請求",
    seResourceBadge: "{{groups}} 組資源，來自 {{requests}} 個請求",
    seChooseVariant: "畫質 / 格式",
    sePlaylist: "播放清單",
    seUnknownQuality: "畫質未知",
    seRequestsDetails: "原始請求（{{count}}）",
    seUseRequest: "使用此請求",
    seRequestSelected: "已選此請求",
    seAuxiliary: "{{count}} 個分段或輔助請求",
    seAuxiliaryHint: "這些請求可能不是完整媒體，可展開查看。",
    seGroupedHint: "已知同一媒體的請求已合併顯示，保留原始連結與標頭。",
    seRemoveGroup: "移除此組（{{count}} 個請求）",
    meChangeLink: "更換連結",
    meOpenSource: "開啟原網頁",
    meOpenFailed: "無法開啟原網頁，請複製連結後手動存取。",
    meRetryLater: "稍後重試",
    meIdentified: "已識別媒體",
    meIdentifiedHint: "本次已識別媒體與格式，尚未驗證完整下載是否可用。",
    meTitle_drm: "內容受 DRM 保護",
    meHint_drm: "此內容受 DRM 保護，目前無法擷取。請更換不受保護的素材。",
    meTitle_timeout: "請求逾時",
    meHint_timeout:
      "檢查網路與代理後重新解析；重複逾時可先確認原網頁是否能存取。",
    meTitle_network: "網路連線失敗",
    meHint_network: "請至軟體設定 → 網路與代理檢查連線，再重新解析。",
    meTitle_restricted: "來源存取受限",
    meHint_restricted:
      "請確認原網頁是否公開且可存取。網頁登入不會自動同步到匿名解析。",
    meTitle_unavailable: "連結或媒體已無法使用",
    meHint_unavailable:
      "原內容可能已刪除、失效或不再公開。請核對原網頁，或更換新的完整連結。",
    meTitle_unsupported: "找不到可用媒體格式",
    meHint_unsupported:
      "此連結沒有回傳目前支援的格式。可更換作品詳情頁或其他素材，不代表整站不支援。",
    meTitle_service: "來源服務暫時異常",
    meHint_service:
      "上游服務回應異常，可稍後解析；持續失敗時請展開詳情查看原因。",
    meTitle_verification: "媒體驗證未完成",
    meHint_verification: "已找到資源，但尚未確認媒體資訊。請檢查連線後重試。",
    meTitle_unknown: "未能完成操作",
    meHint_unknown: "可重新解析或更換連結；持續失敗時請展開詳情保留錯誤資訊。",
    "meTitle_rate-limit": "來源請求受限",
    "meHint_rate-limit": "請求過於頻繁，請稍後重試。持續重試可能延長限制。",
  },
  en: {
    seAudioMuted: "Page muted",
    seAudioOn: "Page sound on",
    seAudioUnknown: "Sound unconfirmed",
    seAudioReadHint:
      "Sound settings could not be confirmed. Click to read again.",
    seAudioEnableHint:
      "The app muted webpage audio. Click to enable it; the site's player may also have its own mute control.",
    seAudioMuteHint:
      "Mute webpage audio. This preference syncs with Advanced settings and the separate browser window.",
    seResourceSummary: "{{groups}} groups · {{requests}} requests",
    seResourceBadge: "{{groups}} resource groups from {{requests}} requests",
    seChooseVariant: "Quality / format",
    sePlaylist: "Playlist",
    seUnknownQuality: "Quality unknown",
    seRequestsDetails: "Original requests ({{count}})",
    seUseRequest: "Use this request",
    seRequestSelected: "Selected request",
    seAuxiliary: "{{count}} segment or helper requests",
    seAuxiliaryHint:
      "These may be incomplete media requests. Expand to inspect them.",
    seGroupedHint:
      "Known requests for the same media are grouped. Original URLs and headers are retained.",
    seRemoveGroup: "Remove group ({{count}} requests)",
    meChangeLink: "Change link",
    meOpenSource: "Open source page",
    meOpenFailed:
      "Could not open the source page. Copy the link and open it manually.",
    meRetryLater: "Retry later",
    meIdentified: "Media identified",
    meIdentifiedHint:
      "Media and formats were identified. A full download has not been verified.",
    meTitle_drm: "DRM-protected content",
    meHint_drm:
      "This content uses DRM and cannot be extracted here. Choose unprotected media.",
    meTitle_timeout: "Request timed out",
    meHint_timeout:
      "Check your network and proxy, then parse again. If it repeats, check the source page.",
    meTitle_network: "Connection failed",
    meHint_network: "Check Settings → Network and proxy, then parse again.",
    meTitle_restricted: "Source access restricted",
    meHint_restricted:
      "Check that the source page is public and accessible. Website sign-in does not transfer to anonymous parsing.",
    meTitle_unavailable: "Link or media unavailable",
    meHint_unavailable:
      "The content may have expired, been removed or become private. Check the source page or use a fresh full link.",
    meTitle_unsupported: "No usable media format",
    meHint_unsupported:
      "This link returned no supported formats. Try its content page or another item; this does not establish site-wide support.",
    meTitle_service: "Source service unavailable",
    meHint_service:
      "The upstream service returned an error. Retry later, or expand details if the problem persists.",
    meTitle_verification: "Media verification incomplete",
    meHint_verification:
      "A resource was found, but its media information could not be verified. Check the connection and retry.",
    meTitle_unknown: "Could not complete the operation",
    meHint_unknown:
      "Parse again or try another link. If it repeats, expand details and keep the error information.",
    "meTitle_rate-limit": "Source rate limit",
    "meHint_rate-limit":
      "Too many requests. Retry later; repeated attempts may extend the restriction.",
  },
  ja: {
    seAudioMuted: "ページ消音",
    seAudioOn: "ページ音声オン",
    seAudioUnknown: "音声未確認",
    seAudioReadHint: "音声設定を確認できません。クリックして再取得します。",
    seAudioEnableHint:
      "アプリがページ音声を消音しています。クリックで解除します。サイト側にも消音設定がある場合があります。",
    seAudioMuteHint:
      "ページ音声を消音します。詳細設定と別ウィンドウにも同期されます。",
    seResourceSummary: "{{groups}} グループ · {{requests}} 件の要求",
    seResourceBadge: "{{requests}} 件の要求から {{groups}} グループ",
    seChooseVariant: "画質 / 形式",
    sePlaylist: "プレイリスト",
    seUnknownQuality: "画質不明",
    seRequestsDetails: "元の要求（{{count}}）",
    seUseRequest: "この要求を使用",
    seRequestSelected: "選択中の要求",
    seAuxiliary: "分割・補助要求 {{count}} 件",
    seAuxiliaryHint:
      "完全なメディアではない場合があります。展開して確認できます。",
    seGroupedHint:
      "同一と判定できるメディアの要求をまとめています。元のURLとヘッダーは保持されます。",
    seRemoveGroup: "グループを除外（{{count}} 件）",
    meChangeLink: "リンクを変更",
    meOpenSource: "元ページを開く",
    meOpenFailed:
      "元ページを開けません。リンクをコピーして手動で開いてください。",
    meRetryLater: "後で再試行",
    meIdentified: "メディア識別済み",
    meIdentifiedHint:
      "メディアと形式を識別しました。完全なダウンロードは未確認です。",
    meTitle_drm: "DRM保護されたコンテンツ",
    meHint_drm:
      "DRM保護されたコンテンツは抽出できません。保護されていない素材を選んでください。",
    meTitle_timeout: "要求がタイムアウト",
    meHint_timeout:
      "ネットワークとプロキシを確認して再解析してください。続く場合は元ページを確認してください。",
    meTitle_network: "接続に失敗",
    meHint_network:
      "設定 → ネットワークとプロキシを確認して再解析してください。",
    meTitle_restricted: "アクセス制限あり",
    meHint_restricted:
      "元ページが公開されアクセス可能か確認してください。サイトのログインは匿名解析に引き継がれません。",
    meTitle_unavailable: "リンクまたはメディアが無効",
    meHint_unavailable:
      "削除、期限切れ、非公開の可能性があります。元ページを確認するか、新しい完全なリンクを使ってください。",
    meTitle_unsupported: "利用できる形式がありません",
    meHint_unsupported:
      "対応形式を取得できません。作品ページや別の素材を試してください。サイト全体の対応状況を示すものではありません。",
    meTitle_service: "提供元サービスの一時障害",
    meHint_service:
      "提供元でエラーが発生しました。後で再解析し、続く場合は詳細を確認してください。",
    meTitle_verification: "メディアの検証が未完了",
    meHint_verification:
      "リソースは見つかりましたが情報を確認できません。接続を確認して再試行してください。",
    meTitle_unknown: "操作を完了できません",
    meHint_unknown:
      "再解析または別リンクを試してください。続く場合は詳細のエラー情報を保存してください。",
    "meTitle_rate-limit": "要求回数の制限",
    "meHint_rate-limit":
      "要求が多すぎます。時間をおいて再試行してください。連続した試行で制限が延びる場合があります。",
  },
  ko: {
    seAudioMuted: "웹페이지 음소거",
    seAudioOn: "웹페이지 소리 켜짐",
    seAudioUnknown: "소리 상태 미확인",
    seAudioReadHint: "소리 설정을 확인하지 못했습니다. 클릭하여 다시 읽으세요.",
    seAudioEnableHint:
      "앱이 웹페이지를 음소거했습니다. 클릭하여 켜세요. 사이트 플레이어에도 별도 음소거 설정이 있을 수 있습니다.",
    seAudioMuteHint:
      "웹페이지 소리를 끕니다. 고급 설정과 별도 창에도 동기화됩니다.",
    seResourceSummary: "{{groups}}개 그룹 · {{requests}}개 요청",
    seResourceBadge: "{{requests}}개 요청에서 {{groups}}개 리소스 그룹",
    seChooseVariant: "화질 / 형식",
    sePlaylist: "재생목록",
    seUnknownQuality: "화질 미확인",
    seRequestsDetails: "원본 요청 ({{count}})",
    seUseRequest: "이 요청 사용",
    seRequestSelected: "선택한 요청",
    seAuxiliary: "분할 또는 보조 요청 {{count}}개",
    seAuxiliaryHint: "완전한 미디어가 아닐 수 있습니다. 펼쳐서 확인하세요.",
    seGroupedHint:
      "동일한 미디어로 확인된 요청을 묶습니다. 원본 URL과 헤더는 유지됩니다.",
    seRemoveGroup: "그룹 제거 (요청 {{count}}개)",
    meChangeLink: "링크 변경",
    meOpenSource: "원본 페이지 열기",
    meOpenFailed: "원본 페이지를 열 수 없습니다. 링크를 복사하여 직접 여세요.",
    meRetryLater: "나중에 재시도",
    meIdentified: "미디어 식별됨",
    meIdentifiedHint:
      "미디어와 형식을 식별했습니다. 전체 다운로드는 아직 검증되지 않았습니다.",
    meTitle_drm: "DRM 보호 콘텐츠",
    meHint_drm:
      "DRM 보호 콘텐츠는 추출할 수 없습니다. 보호되지 않은 소재를 선택하세요.",
    meTitle_timeout: "요청 시간 초과",
    meHint_timeout:
      "네트워크와 프록시를 확인한 후 다시 분석하세요. 반복되면 원본 페이지를 확인하세요.",
    meTitle_network: "연결 실패",
    meHint_network: "설정 → 네트워크 및 프록시를 확인한 후 다시 분석하세요.",
    meTitle_restricted: "원본 접근 제한",
    meHint_restricted:
      "원본 페이지가 공개되어 접근 가능한지 확인하세요. 사이트 로그인은 익명 분석에 전달되지 않습니다.",
    meTitle_unavailable: "링크 또는 미디어 사용 불가",
    meHint_unavailable:
      "콘텐츠가 만료, 삭제 또는 비공개 처리되었을 수 있습니다. 원본을 확인하거나 새 전체 링크를 사용하세요.",
    meTitle_unsupported: "사용 가능한 형식 없음",
    meHint_unsupported:
      "이 링크에서 지원 형식을 받지 못했습니다. 작품 상세 페이지나 다른 소재를 사용하세요. 사이트 전체의 지원 여부를 뜻하지는 않습니다.",
    meTitle_service: "원본 서비스 일시 오류",
    meHint_service:
      "원본 서비스에서 오류가 발생했습니다. 나중에 다시 분석하고 반복되면 상세 정보를 확인하세요.",
    meTitle_verification: "미디어 검증 미완료",
    meHint_verification:
      "리소스는 찾았지만 미디어 정보를 검증하지 못했습니다. 연결을 확인하고 다시 시도하세요.",
    meTitle_unknown: "작업을 완료할 수 없음",
    meHint_unknown:
      "다시 분석하거나 다른 링크를 사용하세요. 반복되면 상세 오류 정보를 보관하세요.",
    "meTitle_rate-limit": "원본 요청 횟수 제한",
    "meHint_rate-limit":
      "요청이 너무 많습니다. 나중에 재시도하세요. 반복하면 제한이 길어질 수 있습니다.",
  },
} as const;
