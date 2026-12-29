
    /* =========================================================================
       1. 런처 버전 및 앱별 시그니처 컬러 팔레트
       ========================================================================= */
    const LAUNCHER_VERSION = 'v4.5.16';
    document.getElementById('settings-launcher-version').textContent = LAUNCHER_VERSION;

    const APP_COLOR_PALETTE = {
      coral: {
        label: '코랄 오렌지',
        swatch: '#f97316',
        rgb: '249, 115, 22',
        iconBg: 'linear-gradient(135deg, #fb923c 0%, #ea580c 100%)',
        lightText: '#c2410c',
        darkText: '#fb923c'
      },
      sky: {
        label: '로켓 블루',
        swatch: '#0ea5e9',
        rgb: '14, 165, 233',
        iconBg: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
        lightText: '#0369a1',
        darkText: '#38bdf8'
      },
      violet: {
        label: '바이올렛',
        swatch: '#8b5cf6',
        rgb: '139, 92, 246',
        iconBg: 'linear-gradient(135deg, #a78bfa 0%, #7c3aed 100%)',
        lightText: '#6d28d9',
        darkText: '#a78bfa'
      },
      emerald: {
        label: '에메랄드',
        swatch: '#10b981',
        rgb: '16, 185, 129',
        iconBg: 'linear-gradient(135deg, #34d399 0%, #059669 100%)',
        lightText: '#047857',
        darkText: '#34d399'
      },
      amber: {
        label: '앰버 골드',
        swatch: '#f59e0b',
        rgb: '245, 158, 11',
        iconBg: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
        lightText: '#b45309',
        darkText: '#fbbf24'
      },
      teal: {
        label: '틸 민트',
        swatch: '#14b8a6',
        rgb: '20, 184, 166',
        iconBg: 'linear-gradient(135deg, #2dd4bf 0%, #0d9488 100%)',
        lightText: '#0f766e',
        darkText: '#2dd4bf'
      },
      indigo: {
        label: '인디고',
        swatch: '#6366f1',
        rgb: '99, 102, 241',
        iconBg: 'linear-gradient(135deg, #818cf8 0%, #4f46e5 100%)',
        lightText: '#4338ca',
        darkText: '#818cf8'
      },
      rose: {
        label: '로즈 레드',
        swatch: '#f43f5e',
        rgb: '244, 63, 94',
        iconBg: 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
        lightText: '#be123c',
        darkText: '#fb7185'
      },
      slate: {
        label: '슬레이트',
        swatch: '#64748b',
        rgb: '100, 116, 139',
        iconBg: 'linear-gradient(135deg, #64748b 0%, #334155 100%)',
        lightText: '#334155',
        darkText: '#94a3b8'
      }
    };

    const DEFAULT_APPS = [
      {
        id: 'beurer',
        name: 'BeurerDesk',
        category: 'BRAND HUB',
        accentColor: 'coral',
        subtitle: '보이러 관리 · Product & N-Delivery Hub',
        desc: '보이러 제품 라인업, N배송 출고 및 재고 데이터를 통합 관리합니다.',
        version: 'CHECKING...',
        versionManual: false,
        lastUpdated: '',
        iconType: 'beurer',
        rawUrl: toRawGitHubUrl(deskGitHubSources.beurer)
      },
      {
        id: 'coupang',
        name: 'CoupangDesk',
        category: 'LOGISTICS',
        accentColor: 'sky',
        subtitle: '쿠팡 관리 · Rocket Delivery & Inventory',
        desc: '쿠팡 로켓배송 발주 변환 및 재고 소진 예측을 수행합니다.',
        version: 'CHECKING...',
        versionManual: false,
        lastUpdated: '',
        iconType: 'coupang',
        rawUrl: toRawGitHubUrl(deskGitHubSources.coupang)
      },
      {
        id: 'ad',
        name: 'AdDesk',
        category: 'MARKETING',
        accentColor: 'violet',
        subtitle: '광고 관리 · Coupang Ads & ROAS Tracker',
        desc: '캠페인별 광고비 집행 내역과 매출 효율(ROAS) 지표를 추적합니다.',
        version: 'V2.6',
        versionManual: false,
        lastUpdated: '',
        iconType: 'ad',
        rawUrl: toRawGitHubUrl(deskGitHubSources.ad)
      },
      {
        id: 'margin',
        name: 'MarginDesk',
        category: 'FINANCE',
        accentColor: 'emerald',
        subtitle: '마진 관리 · Margin & Cost Simulator',
        desc: '상품별 원가, 수수료, 배송비를 반영한 순이익 및 마진율을 계산합니다.',
        version: 'CHECKING...',
        versionManual: false,
        lastUpdated: '',
        iconType: 'margin',
        rawUrl: toRawGitHubUrl(deskGitHubSources.margin)
      },
      {
        id: 'qna',
        name: 'CareDesk',
        category: 'CS HUB',
        accentColor: 'amber',
        subtitle: '문의 관리 · Customer Q&A Response Hub',
        desc: '고객 문의 내역 분류, 템플릿 응답 및 처리 현황을 관리합니다.',
        version: 'V2.6',
        versionManual: false,
        lastUpdated: '',
        iconType: 'qna',
        rawUrl: toRawGitHubUrl(deskGitHubSources.qna)
      },
      {
        id: 'balju',
        name: 'OrderDesk',
        category: 'SUPPLY',
        accentColor: 'teal',
        subtitle: '발주 관리 · Purchase Order & Supply Chain',
        desc: '공급처별 발주서 생성, 입고 일정 및 발주 수량을 관리합니다.',
        version: 'V4.3',
        versionManual: false,
        lastUpdated: '',
        iconType: 'balju',
        rawUrl: toRawGitHubUrl(deskGitHubSources.balju)
      },
      {
        id: 'report',
        name: 'SalesDesk',
        category: 'ANALYTICS',
        accentColor: 'indigo',
        subtitle: '매출 분석기 · Sales & Channel Analytics',
        desc: '거래처·품목그룹·기간별 매출 추이 분석 및 정제 엑셀·PPT 보고서를 생성합니다.',
        version: 'CHECKING...',
        versionManual: false,
        lastUpdated: '',
        iconType: 'report',
        rawUrl: toRawGitHubUrl(deskGitHubSources.report)
      },
      {
        id: 'folder',
        name: 'DocDesk',
        category: 'FILE HUB',
        accentColor: 'rose',
        subtitle: '문서 관리 · Local File & Document Hub',
        desc: '개인 PC의 작업 폴더 경로를 지정하고 폴더 내 문서·자료를 통합 관리합니다.',
        version: 'CHECKING...',
        versionManual: false,
        lastUpdated: '',
        iconType: 'folder',
        excludeFromBackup: true,
        rawUrl: toRawGitHubUrl(deskGitHubSources.folder)
      }
    ];

    const DEFAULT_QUICK_LINKS = [
      { label: 'GITHUB REPO', url: 'https://github.com/gemiyeol-web', primary: true },
      { label: 'COUPANG WING', url: 'https://wing.coupang.com', primary: false },
      { label: 'SMARTSTORE', url: 'https://sell.smartstore.naver.com', primary: false },
      { label: "네이버 메일", url: "https://mail.naver.com", primary: false }
    ];

    const DEFAULT_SETTINGS = {
      theme: 'light',
      updateMode: 'auto',
      notifyUpdates: true,
      sandboxMode: false,
      keepInTray: true,
      autostart: false,
      viewMode: 'grid',
      sharedExcelEnabled: true,
      sharedExcelInputMappings: {},
      sharedExcelTargetMappings: {},
      sharedExcelExcludeKeywords: [],
      fastCacheLaunch: true,
      promptSavePath: true,
      restoreLastTabs: false,
      autoSleepInactive: false,
      autoSleepMinutes: 30,
      lastSessionTabs: [],
      lastActiveViewId: 'dashboard',
      quickLinks: DEFAULT_QUICK_LINKS
    };

    /* 공용 엑셀 원본 보관소(Raw Excel Vault) 도메인 슬롯 정의 */
    const SHARED_EXCEL_SLOTS = {
      delivery: {
        id: 'delivery',
        label: '납품자료',
        badge: '공용 납품',
        apps: ['report', 'balju'],
        positiveKeywords: ['납품', '매출', '출고', '판매', '거래처', '정산', 'delivery', 'sales', 'report', 'shipment'],
        negativeKeywords: ['재고', '보유', '현재고', '가용', '창고', 'stock', 'inventory']
      },
      inventory: {
        id: 'inventory',
        label: '재고자료',
        badge: '공용 재고',
        apps: ['balju', 'coupang'],
        positiveKeywords: ['재고', '보유', '현재고', '가용', '창고', '수량', 'stock', 'inventory', 'inv', 'warehouse'],
        negativeKeywords: ['납품', '매출', 'delivery', 'sales']
      }
    };

    const SVG_ICONS = {
      beurer: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v3.5M12 18.5V22M4.93 4.93l2.48 2.48M16.59 16.59l2.48 2.48M2 12h3.5M18.5 12H22M4.93 19.07l2.48-2.48M16.59 7.41l2.48-2.48"/><circle cx="12" cy="12" r="4" fill="rgba(255,255,255,0.22)"/></svg>',
      coupang: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" fill="rgba(255,255,255,0.18)"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
      ad: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2.5" fill="rgba(255,255,255,0.18)"/><line x1="8" y1="17" x2="8" y2="11"/><line x1="12" y1="17" x2="12" y2="7"/><line x1="16" y1="17" x2="16" y2="13"/></svg>',
      margin: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2.5" width="16" height="19" rx="2" fill="rgba(255,255,255,0.18)"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="10" y2="11"/><line x1="14" y1="11" x2="16" y2="11"/><line x1="8" y1="14.5" x2="10" y2="14.5"/><line x1="14" y1="14.5" x2="16" y2="14.5"/><line x1="8" y1="18" x2="16" y2="18"/></svg>',
      qna: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="rgba(255,255,255,0.2)"/></svg>',
      balju: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" fill="rgba(255,255,255,0.18)"/><rect x="9" y="3" width="6" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg>',
      report: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83" fill="rgba(255,255,255,0.18)"/><path d="M22 12A10 10 0 0 0 12 2v10z" fill="rgba(255,255,255,0.34)"/></svg>',
      folder: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="rgba(255,255,255,0.22)"/><line x1="9" y1="14" x2="15" y2="14"/></svg>',
      custom: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2" fill="rgba(255,255,255,0.2)"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>'
    };

    /* 로컬 스토리지 및 파일 키 상수 */
    const CUSTOM_DIR_KEY = 'zalnet_custom_data_dir';
    const CUSTOM_DOWNLOAD_DIR_KEY = 'zalnet_custom_download_dir';
    const SETTINGS_KEY = 'zalnet_launcher_settings_v1';
    const LAUNCHER_CONFIG_KEY = 'zalnet_launcher_apps_v1';
    const HTML_CACHE_PREFIX = 'zalnet_app_html_snapshot_';
    const LAST_AUTO_BACKUP_TIME_KEY = 'zalnet_last_auto_backup_time';
    const EXPLICITLY_RESET_APPS_KEY = 'zalnet_explicitly_reset_apps_v1';
    const SHARED_EXCEL_META_KEY = 'zalnet_shared_excel_meta_v1';
    const SHARED_EXCEL_IDB_NAME = 'zalnet_launcher_shared_excel_vault';
    const SHARED_EXCEL_IDB_STORE = 'files';
    const WEB_PERSIST_IDB_NAME = 'zalnet_launcher_web_persist_v1';
    const WEB_PERSIST_IDB_STORE = 'kv';

    /* 런타임 상태 (앱별 엄격 격리 캐시) */
    let appsList = [];
    let launcherSettings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    let activeViewId = 'dashboard';
    const runningAppIds = new Set();
    let openTabOrder = [];
    const blobUrls = {};
    const storageCache = {};
    const idbCache = {};
    const sandboxCache = {};
    const sandboxIdbCache = {};
    const pendingForceIdbRestore = new Set();
    const saveTimers = {};
    const idbSaveTimers = {};
    const loadedSnapshotsCache = {};
    const appUpdateAvailable = {};
    const openingAppLocks = new Set();
    const updatingAppLocks = new Set();
    const pendingSnapshotRequests = new Map();
    const pendingHydratePayloads = {};
    const pendingDiskIdbSigs = {};
    const corruptReadGuard = new Set();
    const existingDiskIdbAppIds = new Set();
    const applyingSharedExcelLocks = new Set();
    const IDB_SYNC_SIG_KEY = 'zalnet_idb_disk_sig_v1';
    let armedBannerExpireTimer = null;
    let sharedExcelMeta = { delivery: null, inventory: null };
    const sharedExcelMemoryPayloads = {};
    let pendingClassification = null;
    let pendingTargetSelection = null;
    let armedExcelBannerState = null;
    const pendingExcelBridgeRequests = new Map();

    