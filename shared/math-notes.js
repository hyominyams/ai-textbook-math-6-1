/* ============================================================================
 * 초등학교 수학 6-1 공통 필기 & 우측 슬라이드 연습장 모듈 (shared/math-notes.js)
 * - 1) 우측 슬라이드 연습장(메모지) 패널 (모눈 / 줄노트 / 백지 전환)
 * - 2) 교과서 본문 위 직접 필기 오버레이 (1280x770 좌표계 · 데스크톱/모바일 완벽 호환)
 * - 3) 필기 중에도 손가락 스와이프로 페이지 넘김 (펜=필기 / 손가락=넘김, 터치=두 손가락 또는 가장자리 스와이프)
 * - 4) 펼침면(장)별 자동 기록 & 복원 (경량 벡터 스트로크 localStorage 저장)
 * ============================================================================ */
(() => {
  if (window.__MATH_NOTES_LOADED__) return;
  window.__MATH_NOTES_LOADED__ = true;

  const LOGICAL_BOOK_W = 1280;
  const LOGICAL_BOOK_H = 770;
  const PAD_W = 420;
  const PAD_H = 680;
  const STORAGE_PREFIX = 'math61_notes_v1:';

  /* ---------- 단원 식별자 추출 ---------- */
  function detectUnitId() {
    const p = location.pathname.toLowerCase();
    const m = p.match(/u0([1-6])/);
    if (m) return 'u0' + m[1];
    const title = document.title || '';
    if (title.includes('각기둥')) return 'u02';
    if (title.includes('소수의 나눗셈')) return 'u03';
    if (title.includes('비와 비율')) return 'u04';
    if (title.includes('그래프')) return 'u05';
    if (title.includes('겉넓이') || title.includes('부피')) return 'u06';
    return 'u01';
  }
  const UNIT_ID = detectUnitId();

  /* ---------- 상태 ---------- */
  const state = {
    spreadId: '0',
    pageMode: false,         // 교과서 본문 직접 필기 ON/OFF
    padOpen: false,          // 우측 연습장 패널 열림 여부
    penDetected: false,      // 애플펜슬/S펜 감지 시 손가락 1개 스와이프 즉시 활성화
    paper: 'grid',           // 'grid' | 'lined' | 'blank'
    tool: 'pen',             // 'pen' | 'hl' | 'er'
    color: '#1e2433',
    size: 'md',              // 'sm' | 'md' | 'lg'
    pageStrokes: [],
    pageRedo: [],
    padStrokes: [],
    padRedo: []
  };

  const COLORS = [
    { id: 'ink',   hex: '#1e2433', label: '검정' },
    { id: 'blue',  hex: '#2563eb', label: '파랑' },
    { id: 'red',   hex: '#dc2626', label: '빨강' },
    { id: 'green', hex: '#059669', label: '초록' },
    { id: 'amber', hex: '#f59e0b', label: '노랑' }
  ];

  const SIZES = {
    pen: { sm: 2.2, md: 3.6, lg: 6.0 },
    hl:  { sm: 14,  md: 20,  lg: 28  },
    er:  { sm: 14,  md: 24,  lg: 38  }
  };

  /* ---------- 인라인 SVG 아이콘 (이모지 금지 규칙 준수) ---------- */
  const SVG = {
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    hl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>',
    eraser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
    redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    pad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
  };

  /* ---------- 스타일 주입 ---------- */
  function injectStyles() {
    const style = document.createElement('style');
    style.id = 'math-notes-style';
    style.textContent = `
      /* 상단 필기 버튼 */
      .mn-top-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .mn-top-btn svg { width: 14px; height: 14px; flex: none; }
      .mn-top-btn.mn-on {
        background: var(--unit-purple, #4F46E5) !important;
        border-color: var(--unit-purple-deep, #3730A3) !important;
        color: #fff !important;
        box-shadow: 0 2px 8px rgba(30, 36, 51, 0.18);
      }

      /* 교과서 본문 위 필기 캔버스 */
      .mn-page-canvas {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 42;
        pointer-events: none;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        transition: opacity 0.15s ease;
      }
      .book.is-cover .mn-page-canvas,
      .book.turning .mn-page-canvas {
        opacity: 0;
        pointer-events: none !important;
      }
      body.mn-page-active .book:not(.is-cover):not(.turning) .mn-page-canvas {
        pointer-events: auto;
        cursor: crosshair;
      }
      body.mn-page-active.mn-tool-er .book:not(.is-cover):not(.turning) .mn-page-canvas {
        cursor: cell;
      }
      /* 모바일 단일 페이지 보기에서 2면 캔버스 좌/우 슬라이스 정합 */
      body.mobile-reader .mn-page-canvas {
        width: 200%;
        height: 100%;
      }
      body.mobile-reader[data-mobile-side="0"] .mn-page-canvas {
        left: 0;
      }
      body.mobile-reader[data-mobile-side="1"] .mn-page-canvas {
        left: -100%;
      }

      /* 본문 필기 모드용 플로팅 미니 툴바 (상단 중앙) */
      .mn-float-bar {
        position: fixed;
        top: 50px;
        left: 50%;
        transform: translateX(-50%) translateY(-10px);
        z-index: 1150;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        background: rgba(255, 255, 255, 0.96);
        backdrop-filter: blur(10px);
        border: 1.5px solid var(--border, #dcd8eb);
        border-radius: 999px;
        box-shadow: 0 10px 28px rgba(30, 36, 51, 0.16);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease, transform 0.18s ease;
        max-width: calc(100vw - 20px);
        overflow-x: auto;
        scrollbar-width: none;
      }
      .mn-float-bar::-webkit-scrollbar { display: none; }
      body.mn-page-active .mn-float-bar {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      .mn-sep {
        width: 1px;
        height: 20px;
        background: var(--border, #dcd8eb);
        flex: none;
        margin: 0 2px;
      }

      /* 공용 도구 버튼 */
      .mn-ico-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        min-width: 30px;
        height: 30px;
        padding: 0 7px;
        border: 1px solid transparent;
        border-radius: 8px;
        background: transparent;
        color: var(--ink-sub, #475066);
        font: 700 11.5px/1 var(--font-main, sans-serif);
        cursor: pointer;
        flex: none;
        transition: background 0.12s, color 0.12s, border-color 0.12s;
      }
      .mn-ico-btn svg { width: 15px; height: 15px; flex: none; }
      .mn-ico-btn:hover { background: var(--paper-soft, #f4f5f9); color: var(--ink, #1e2433); }
      .mn-ico-btn.active {
        background: var(--unit-purple-soft, #EEF2FF);
        border-color: var(--unit-purple, #4F46E5);
        color: var(--unit-purple-deep, #3730A3);
      }
      .mn-ico-btn:disabled { opacity: 0.35; cursor: default; }

      /* 색상 닷 */
      .mn-color-dot {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        border: 2px solid #fff;
        box-shadow: 0 0 0 1.5px rgba(30, 36, 51, 0.2);
        cursor: pointer;
        flex: none;
        transition: transform 0.12s, box-shadow 0.12s;
      }
      .mn-color-dot:hover { transform: scale(1.12); }
      .mn-color-dot.active {
        transform: scale(1.14);
        box-shadow: 0 0 0 2px var(--unit-purple, #4F46E5);
      }

      /* 굵기 버튼 */
      .mn-size-btn {
        width: 26px;
        height: 26px;
        border-radius: 7px;
        border: 1px solid transparent;
        background: transparent;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex: none;
      }
      .mn-size-btn:hover { background: var(--paper-soft, #f4f5f9); }
      .mn-size-btn.active {
        background: var(--unit-purple-soft, #EEF2FF);
        border-color: var(--unit-purple, #4F46E5);
      }
      .mn-size-btn i {
        display: block;
        border-radius: 50%;
        background: var(--ink, #1e2433);
      }

      /* 우측 연습장 슬라이드 탭(손잡이) — 우측 중앙 #nextBtn과 겹치지 않게 상단 22% 배치 */
      .mn-pad-tab {
        position: fixed;
        right: 0;
        top: 22%;
        transform: translateY(-50%);
        z-index: 1180;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 13px 8px;
        background: #fff;
        color: var(--unit-purple-deep, #3730A3);
        border: 1.5px solid var(--unit-purple, #4F46E5);
        border-right: none;
        border-radius: 14px 0 0 14px;
        box-shadow: -4px 6px 20px rgba(30, 36, 51, 0.14);
        cursor: pointer;
        font: 800 12px/1.15 var(--font-main, sans-serif);
        letter-spacing: -0.02em;
        transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.15s, right 0.26s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .mn-pad-tab:hover {
        background: var(--unit-purple-soft, #EEF2FF);
      }
      .mn-pad-tab svg { width: 18px; height: 18px; }
      .mn-pad-tab .mn-tab-label {
        writing-mode: vertical-rl;
        text-orientation: upright;
        letter-spacing: 1px;
      }
      .mn-pad-tab .mn-badge-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--unit-purple, #4F46E5);
        display: none;
      }
      .mn-pad-tab.has-ink .mn-badge-dot { display: block; }
      body.mn-pad-open .mn-pad-tab {
        right: min(440px, 92vw);
        background: var(--unit-purple, #4F46E5);
        color: #fff;
      }
      body.mn-pad-open .mn-pad-tab .mn-badge-dot { background: #fde047; }

      /* 우측 슬라이드 연습장 패널 */
      .mn-pad-drawer {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        width: min(440px, 92vw);
        z-index: 1200;
        background: #fdfdff;
        border-left: 1.5px solid var(--border, #dcd8eb);
        box-shadow: -12px 0 36px rgba(30, 36, 51, 0.18);
        display: flex;
        flex-direction: column;
        transform: translateX(100%);
        transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
        font-family: var(--font-main, sans-serif);
      }
      body.mn-pad-open .mn-pad-drawer {
        transform: translateX(0);
      }

      .mn-pad-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 11px 14px;
        background: var(--unit-purple-soft, #EEF2FF);
        border-bottom: 1px solid var(--border, #dcd8eb);
        flex-shrink: 0;
      }
      .mn-pad-title-wrap {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
      }
      .mn-pad-title {
        font-size: 14px;
        font-weight: 800;
        color: var(--unit-purple-deep, #3730A3);
        white-space: nowrap;
      }
      .mn-pad-spread-badge {
        font-size: 11px;
        font-weight: 700;
        color: #fff;
        background: var(--unit-purple, #4F46E5);
        padding: 2px 8px;
        border-radius: 99px;
        white-space: nowrap;
      }
      .mn-pad-nav {
        display: inline-flex;
        align-items: center;
        gap: 2px;
      }

      /* 연습장 툴바 */
      .mn-pad-tools {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 8px 12px;
        background: #fff;
        border-bottom: 1px solid var(--border, #dcd8eb);
        flex-shrink: 0;
      }
      .mn-tool-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 5px;
      }
      .mn-tool-cluster {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-wrap: nowrap;
      }
      .mn-paper-group {
        display: inline-flex;
        background: var(--paper-soft, #f4f5f9);
        border-radius: 8px;
        padding: 2px;
        gap: 2px;
      }
      .mn-paper-btn {
        border: none;
        background: transparent;
        color: var(--ink-sub, #475066);
        font: 700 11px/1 var(--font-main, sans-serif);
        padding: 5px 8px;
        border-radius: 6px;
        cursor: pointer;
      }
      .mn-paper-btn.active {
        background: #fff;
        color: var(--unit-purple-deep, #3730A3);
        box-shadow: 0 1px 3px rgba(30, 36, 51, 0.12);
      }

      /* 연습장 캔버스 래퍼 + 속지 패턴 */
      .mn-pad-stage {
        position: relative;
        flex: 1;
        min-height: 0;
        overflow: hidden;
        background-color: #fffef9;
      }
      .mn-pad-stage[data-paper="grid"] {
        background-image:
          linear-gradient(to right, rgba(74, 137, 199, 0.22) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(74, 137, 199, 0.22) 1px, transparent 1px),
          linear-gradient(to right, rgba(74, 137, 199, 0.10) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(74, 137, 199, 0.10) 1px, transparent 1px);
        background-size: 100px 100px, 100px 100px, 20px 20px, 20px 20px;
      }
      .mn-pad-stage[data-paper="lined"] {
        background-image:
          linear-gradient(to bottom, transparent 29px, rgba(74, 137, 199, 0.22) 30px);
        background-size: 100% 30px;
      }
      .mn-pad-stage[data-paper="blank"] {
        background-image: none;
      }
      .mn-pad-canvas {
        display: block;
        width: 100%;
        height: 100%;
        touch-action: none;
        cursor: crosshair;
      }
      body.mn-tool-er .mn-pad-canvas { cursor: cell; }

      .mn-pad-foot {
        padding: 7px 14px;
        font-size: 11px;
        color: var(--ink-muted, #6d768d);
        background: #f8f9fc;
        border-top: 1px solid var(--border, #dcd8eb);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-shrink: 0;
      }

      /* 스와이프 안내 토스트 */
      .mn-toast {
        position: fixed;
        bottom: 66px;
        left: 50%;
        transform: translateX(-50%) translateY(8px);
        z-index: 1250;
        background: rgba(30, 36, 51, 0.88);
        color: #fff;
        font: 700 12px/1.3 var(--font-main, sans-serif);
        padding: 7px 14px;
        border-radius: 999px;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease, transform 0.18s ease;
        white-space: nowrap;
      }
      .mn-toast.show {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }

      @media (max-width: 860px) {
        .mn-pad-tab { top: 24%; padding: 10px 6px; font-size: 11px; }
        .mn-float-bar { top: auto; bottom: 56px; }
        .mn-toast { bottom: 112px; }
      }
    `;
    document.head.appendChild(style);
  }

  /* ---------- 저장 / 불러오기 (펼침면별) ---------- */
  function storageKey(spreadId) {
    return `${STORAGE_PREFIX}${UNIT_ID}:${spreadId}`;
  }

  function saveCurrentSpread() {
    const key = storageKey(state.spreadId);
    const hasData = state.pageStrokes.length > 0 || state.padStrokes.length > 0;
    try {
      if (!hasData) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify({
          page: state.pageStrokes,
          pad: state.padStrokes,
          paper: state.paper
        }));
      }
    } catch (err) {
      // localStorage 용량 초과 등 예외 시 조용히 무시
    }
    updateBadgesAndButtons();
  }

  function loadSpread(spreadId) {
    state.spreadId = String(spreadId ?? '0');
    state.pageStrokes = [];
    state.pageRedo = [];
    state.padStrokes = [];
    state.padRedo = [];
    try {
      const raw = localStorage.getItem(storageKey(state.spreadId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.page)) state.pageStrokes = parsed.page;
        if (Array.isArray(parsed.pad)) state.padStrokes = parsed.pad;
        if (parsed.paper && ['grid', 'lined', 'blank'].includes(parsed.paper)) {
          state.paper = parsed.paper;
        }
      }
    } catch (err) {
      // 손상된 데이터 무시
    }
    redrawCanvas(pageCanvas, state.pageStrokes, LOGICAL_BOOK_W, LOGICAL_BOOK_H);
    redrawCanvas(padCanvas, state.padStrokes, PAD_W, PAD_H);
    syncPaperUI();
    updateSpreadLabel();
    updateBadgesAndButtons();
  }

  /* ---------- 캔버스 렌더링 (벡터 스트로크 → 매끄러운 곡선) ---------- */
  function drawStroke(ctx, s) {
    if (!s || !s.p || s.p.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = s.w;
    if (s.t === 'er') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else if (s.t === 'hl') {
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = s.c;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = s.c;
    }

    ctx.beginPath();
    const pts = s.p;
    if (pts.length === 1) {
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[0][0] + 0.1, pts[0][1] + 0.1);
    } else {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2;
        const my = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last[0], last[1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  function redrawCanvas(canvas, strokes, logicalW, logicalH) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scaleX = canvas.width / logicalW;
    const scaleY = canvas.height / logicalH;
    ctx.scale(scaleX, scaleY);
    for (let i = 0; i < strokes.length; i++) {
      drawStroke(ctx, strokes[i]);
    }
    ctx.restore();
  }

  /* ---------- 페이지 넘김 헬퍼 ---------- */
  function turnPage(dir) {
    const btn = document.getElementById(dir > 0 ? 'nextBtn' : 'prevBtn');
    if (btn && !btn.disabled) {
      btn.click();
      return true;
    }
    return false;
  }

  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  /* ---------- 포인터/제스처 엔진 (필기 + 손가락 스와이프 페이지 넘김) ---------- */
  function attachInkSurface(canvas, targetName, logicalW, logicalH) {
    const activeTouches = new Map(); // pointerId -> { x0, y0, x, y }
    let drawing = null;              // { pointerId, stroke }
    let swipeMode = null;            // { startX, startY, lastX, lastY, count }

    function getStrokes() {
      return targetName === 'page' ? state.pageStrokes : state.padStrokes;
    }
    function getRedo() {
      return targetName === 'page' ? state.pageRedo : state.padRedo;
    }

    function toLogical(e) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return [0, 0];
      const x = ((e.clientX - rect.left) / rect.width) * logicalW;
      const y = ((e.clientY - rect.top) / rect.height) * logicalH;
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    }

    function cancelActiveStroke() {
      if (!drawing) return;
      const strokes = getStrokes();
      if (strokes[strokes.length - 1] === drawing.stroke) {
        strokes.pop();
        redrawCanvas(canvas, strokes, logicalW, logicalH);
      }
      drawing = null;
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

      // 스타일러스 펜 감지
      if (e.pointerType === 'pen') {
        state.penDetected = true;
      }

      if (e.pointerType === 'touch') {
        activeTouches.set(e.pointerId, {
          x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY
        });

        // 1) 펜을 사용 중인 기기에서는 손가락 터치를 페이지 넘김 스와이프로 바로 처리
        if (state.penDetected) {
          swipeMode = { startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, count: 1 };
          return;
        }

        // 2) 일반 터치: 두 손가락이 닿으면 즉시 방금 찍힌 점 취소 후 페이지 넘김 스와이프 전환
        if (activeTouches.size >= 2) {
          cancelActiveStroke();
          const pts = [...activeTouches.values()];
          const avgX = pts.reduce((a, b) => a + b.x, 0) / pts.length;
          const avgY = pts.reduce((a, b) => a + b.y, 0) / pts.length;
          swipeMode = { startX: avgX, startY: avgY, lastX: avgX, lastY: avgY, count: 2 };
          return;
        }

        // 3) 본문 캔버스 양쪽 가장자리 28px에서의 한 손가락 스와이프도 페이지 넘김 허용
        if (targetName === 'page') {
          const rect = canvas.getBoundingClientRect();
          const edgeDist = Math.min(e.clientX - rect.left, rect.right - e.clientX);
          if (edgeDist <= 28) {
            swipeMode = { startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, count: 1 };
            return;
          }
        }
      }

      // 필기 시작
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      const pt = toLogical(e);
      const width = SIZES[state.tool][state.size];
      const stroke = {
        t: state.tool,
        c: state.tool === 'hl' && state.color === '#1e2433' ? '#facc15' : state.color,
        w: width,
        p: [pt]
      };
      const strokes = getStrokes();
      strokes.push(stroke);
      getRedo().length = 0;
      drawing = { pointerId: e.pointerId, stroke };
      redrawCanvas(canvas, strokes, logicalW, logicalH);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
        const t = activeTouches.get(e.pointerId);
        t.x = e.clientX;
        t.y = e.clientY;
        if (swipeMode) {
          const pts = [...activeTouches.values()];
          swipeMode.lastX = pts.reduce((a, b) => a + b.x, 0) / pts.length;
          swipeMode.lastY = pts.reduce((a, b) => a + b.y, 0) / pts.length;
          return;
        }
      }

      if (!drawing || drawing.pointerId !== e.pointerId) return;
      const pt = toLogical(e);
      const pts = drawing.stroke.p;
      const prev = pts[pts.length - 1];
      const dx = pt[0] - prev[0];
      const dy = pt[1] - prev[1];
      if (dx * dx + dy * dy < 1.8) return; // 미세 흔들림 필터링으로 용량 절감
      pts.push(pt);
      redrawCanvas(canvas, getStrokes(), logicalW, logicalH);
    });

    function finishPointer(e) {
      if (e.pointerType === 'touch') {
        activeTouches.delete(e.pointerId);
        if (swipeMode && activeTouches.size === 0) {
          const dx = swipeMode.lastX - swipeMode.startX;
          const dy = swipeMode.lastY - swipeMode.startY;
          swipeMode = null;
          if (Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            const moved = turnPage(dx < 0 ? 1 : -1);
            if (moved) showToast(dx < 0 ? '다음 장으로 이동' : '이전 장으로 이동');
          }
          return;
        }
      }

      if (!drawing || drawing.pointerId !== e.pointerId) return;
      drawing = null;
      saveCurrentSpread();
    }

    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', (e) => {
      if (e.pointerType === 'touch') activeTouches.delete(e.pointerId);
      if (drawing && drawing.pointerId === e.pointerId) {
        drawing = null;
        saveCurrentSpread();
      }
      if (activeTouches.size === 0) swipeMode = null;
    });
  }

  /* ---------- DOM 구축 ---------- */
  let pageCanvas, padCanvas, padStage, padTab, padSpreadBadge, toastEl;
  let topInkBtn;
  let floatBar, padDrawer;

  function buildToolControls(targetName) {
    const wrap = document.createDocumentFragment();

    // 펜 / 형광펜 / 지우개
    const tools = [
      { id: 'pen', label: '펜', svg: SVG.pen },
      { id: 'hl',  label: '형광', svg: SVG.hl },
      { id: 'er',  label: '지우개', svg: SVG.eraser }
    ];
    tools.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-ico-btn';
      b.dataset.mnTool = t.id;
      b.title = t.label;
      b.setAttribute('aria-label', t.label);
      b.innerHTML = t.svg;
      b.addEventListener('click', () => setTool(t.id));
      wrap.appendChild(b);
    });

    const sep1 = document.createElement('span');
    sep1.className = 'mn-sep';
    wrap.appendChild(sep1);

    // 색상
    COLORS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-color-dot';
      b.dataset.mnColor = c.hex;
      b.style.background = c.hex;
      b.title = c.label;
      b.setAttribute('aria-label', c.label);
      b.addEventListener('click', () => {
        state.color = c.hex;
        if (state.tool === 'er') state.tool = 'pen';
        syncToolUI();
      });
      wrap.appendChild(b);
    });

    const sep2 = document.createElement('span');
    sep2.className = 'mn-sep';
    wrap.appendChild(sep2);

    // 굵기 3단계
    [
      { id: 'sm', px: 4, label: '얇게' },
      { id: 'md', px: 7, label: '보통' },
      { id: 'lg', px: 11, label: '굵게' }
    ].forEach((sz) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-size-btn';
      b.dataset.mnSize = sz.id;
      b.title = sz.label;
      b.setAttribute('aria-label', sz.label);
      b.innerHTML = `<i style="width:${sz.px}px;height:${sz.px}px"></i>`;
      b.addEventListener('click', () => {
        state.size = sz.id;
        syncToolUI();
      });
      wrap.appendChild(b);
    });

    const sep3 = document.createElement('span');
    sep3.className = 'mn-sep';
    wrap.appendChild(sep3);

    // Undo / Redo / Clear
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'mn-ico-btn';
    undoBtn.dataset.mnAction = `undo-${targetName}`;
    undoBtn.title = '실행 취소';
    undoBtn.setAttribute('aria-label', '실행 취소');
    undoBtn.innerHTML = SVG.undo;
    undoBtn.addEventListener('click', () => doUndo(targetName));
    wrap.appendChild(undoBtn);

    const redoBtn = document.createElement('button');
    redoBtn.type = 'button';
    redoBtn.className = 'mn-ico-btn';
    redoBtn.dataset.mnAction = `redo-${targetName}`;
    redoBtn.title = '다시 실행';
    redoBtn.setAttribute('aria-label', '다시 실행');
    redoBtn.innerHTML = SVG.redo;
    redoBtn.addEventListener('click', () => doRedo(targetName));
    wrap.appendChild(redoBtn);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'mn-ico-btn';
    clearBtn.dataset.mnAction = `clear-${targetName}`;
    clearBtn.title = '이 장 모두 지우기';
    clearBtn.setAttribute('aria-label', '이 장 모두 지우기');
    clearBtn.innerHTML = SVG.trash;
    clearBtn.addEventListener('click', () => doClear(targetName));
    wrap.appendChild(clearBtn);

    return wrap;
  }

  function setTool(toolId) {
    state.tool = toolId;
    document.body.classList.toggle('mn-tool-er', toolId === 'er');
    syncToolUI();
  }

  function syncToolUI() {
    document.querySelectorAll('[data-mn-tool]').forEach((el) => {
      el.classList.toggle('active', el.dataset.mnTool === state.tool);
    });
    document.querySelectorAll('[data-mn-color]').forEach((el) => {
      el.classList.toggle('active', el.dataset.mnColor === state.color && state.tool !== 'er');
    });
    document.querySelectorAll('[data-mn-size]').forEach((el) => {
      el.classList.toggle('active', el.dataset.mnSize === state.size);
    });
  }

  function syncPaperUI() {
    if (padStage) padStage.dataset.paper = state.paper;
    document.querySelectorAll('[data-mn-paper]').forEach((el) => {
      el.classList.toggle('active', el.dataset.mnPaper === state.paper);
    });
  }

  function doUndo(targetName) {
    const strokes = targetName === 'page' ? state.pageStrokes : state.padStrokes;
    const redo = targetName === 'page' ? state.pageRedo : state.padRedo;
    if (!strokes.length) return;
    redo.push(strokes.pop());
    if (targetName === 'page') redrawCanvas(pageCanvas, strokes, LOGICAL_BOOK_W, LOGICAL_BOOK_H);
    else redrawCanvas(padCanvas, strokes, PAD_W, PAD_H);
    saveCurrentSpread();
  }

  function doRedo(targetName) {
    const strokes = targetName === 'page' ? state.pageStrokes : state.padStrokes;
    const redo = targetName === 'page' ? state.pageRedo : state.padRedo;
    if (!redo.length) return;
    strokes.push(redo.pop());
    if (targetName === 'page') redrawCanvas(pageCanvas, strokes, LOGICAL_BOOK_W, LOGICAL_BOOK_H);
    else redrawCanvas(padCanvas, strokes, PAD_W, PAD_H);
    saveCurrentSpread();
  }

  function doClear(targetName) {
    const strokes = targetName === 'page' ? state.pageStrokes : state.padStrokes;
    if (!strokes.length) return;
    strokes.length = 0;
    if (targetName === 'page') {
      state.pageRedo.length = 0;
      redrawCanvas(pageCanvas, strokes, LOGICAL_BOOK_W, LOGICAL_BOOK_H);
    } else {
      state.padRedo.length = 0;
      redrawCanvas(padCanvas, strokes, PAD_W, PAD_H);
    }
    saveCurrentSpread();
    showToast(targetName === 'page' ? '이 장의 본문 필기를 지웠습니다' : '이 장의 연습장을 비웠습니다');
  }

  function togglePageMode(force) {
    const book = document.querySelector('.book');
    const next = typeof force === 'boolean' ? force : !state.pageMode;
    if (next && book && book.classList.contains('is-cover')) {
      showToast('표지에서는 본문으로 이동한 뒤 필기할 수 있습니다');
      return;
    }
    state.pageMode = next;
    document.body.classList.toggle('mn-page-active', state.pageMode);
    if (topInkBtn) {
      topInkBtn.classList.toggle('mn-on', state.pageMode);
      topInkBtn.setAttribute('aria-pressed', String(state.pageMode));
    }
    if (state.pageMode) {
      showToast('본문 필기 ON · 손가락 스와이프로 페이지 넘김');
    }
  }

  function togglePad(force) {
    state.padOpen = typeof force === 'boolean' ? force : !state.padOpen;
    document.body.classList.toggle('mn-pad-open', state.padOpen);
    if (padTab) padTab.setAttribute('aria-expanded', String(state.padOpen));
    if (state.padOpen) {
      resizePadCanvas();
    }
  }

  function resizePadCanvas() {
    if (!padCanvas || !padStage) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = padStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    padCanvas.width = Math.round(rect.width * dpr);
    padCanvas.height = Math.round(rect.height * dpr);
    redrawCanvas(padCanvas, state.padStrokes, PAD_W, PAD_H);
  }

  function updateSpreadLabel() {
    if (!padSpreadBadge) return;
    const active = document.querySelector('.spread.active');
    const nums = active ? [...active.querySelectorAll('.p-num')].map((n) => n.textContent.trim()).filter(Boolean) : [];
    if (nums.length === 2) {
      padSpreadBadge.textContent = `${nums[0]}~${nums[1]}쪽`;
    } else if (nums.length === 1) {
      padSpreadBadge.textContent = `${nums[0]}쪽`;
    } else {
      padSpreadBadge.textContent = state.spreadId === '0' ? '표지' : `${state.spreadId}장`;
    }
  }

  function updateBadgesAndButtons() {
    const hasPad = state.padStrokes.length > 0;
    const hasPage = state.pageStrokes.length > 0;
    if (padTab) padTab.classList.toggle('has-ink', hasPad || hasPage);

    const setDisabled = (action, dis) => {
      document.querySelectorAll(`[data-mn-action="${action}"]`).forEach((b) => { b.disabled = dis; });
    };
    setDisabled('undo-page', state.pageStrokes.length === 0);
    setDisabled('redo-page', state.pageRedo.length === 0);
    setDisabled('clear-page', state.pageStrokes.length === 0);
    setDisabled('undo-pad', state.padStrokes.length === 0);
    setDisabled('redo-pad', state.padRedo.length === 0);
    setDisabled('clear-pad', state.padStrokes.length === 0);
  }

  function mountUI() {
    const book = document.querySelector('.book');
    const topTools = document.querySelector('.top-tools');
    if (!book) return;

    injectStyles();

    // 1. 상단 툴바에 '필기' 토글 버튼 추가
    if (topTools) {
      topInkBtn = document.createElement('button');
      topInkBtn.type = 'button';
      topInkBtn.id = 'mnPageToggle';
      topInkBtn.className = 'hl-toggle-btn mn-top-btn';
      topInkBtn.setAttribute('aria-pressed', 'false');
      topInkBtn.title = '교과서 본문 위 직접 필기';
      topInkBtn.innerHTML = `${SVG.pen}<span>필기</span>`;
      topInkBtn.addEventListener('click', () => togglePageMode());
      topTools.insertBefore(topInkBtn, topTools.firstChild);
    }

    // 2. 교과서 본문 위 직접 필기 캔버스
    pageCanvas = document.createElement('canvas');
    pageCanvas.className = 'mn-page-canvas';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pageCanvas.width = LOGICAL_BOOK_W * dpr;
    pageCanvas.height = LOGICAL_BOOK_H * dpr;
    book.appendChild(pageCanvas);
    attachInkSurface(pageCanvas, 'page', LOGICAL_BOOK_W, LOGICAL_BOOK_H);

    // 스타일러스 펜이 본문에 닿으면 필기 모드가 꺼져 있어도 자동 활성화
    book.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'pen' && !state.pageMode && !book.classList.contains('is-cover')) {
        state.penDetected = true;
        togglePageMode(true);
      }
    }, true);

    // 3. 본문 필기 모드용 상단 플로팅 툴바
    floatBar = document.createElement('div');
    floatBar.className = 'mn-float-bar';
    floatBar.setAttribute('role', 'toolbar');
    floatBar.setAttribute('aria-label', '본문 필기 도구');
    floatBar.appendChild(buildToolControls('page'));

    const closeInkBtn = document.createElement('button');
    closeInkBtn.type = 'button';
    closeInkBtn.className = 'mn-ico-btn';
    closeInkBtn.title = '필기 모드 끄기';
    closeInkBtn.innerHTML = `${SVG.close}<span>닫기</span>`;
    closeInkBtn.addEventListener('click', () => togglePageMode(false));
    floatBar.appendChild(closeInkBtn);
    document.body.appendChild(floatBar);

    // 4. 우측 슬라이드 연습장 손잡이 탭
    padTab = document.createElement('button');
    padTab.type = 'button';
    padTab.id = 'mnPadTab';
    padTab.className = 'mn-pad-tab';
    padTab.setAttribute('aria-expanded', 'false');
    padTab.setAttribute('aria-controls', 'mnPadDrawer');
    padTab.title = '수학 연습장 열기/닫기';
    padTab.innerHTML = `<span class="mn-badge-dot" aria-hidden="true"></span>${SVG.pad}<span class="mn-tab-label">연습장</span>`;
    padTab.addEventListener('click', () => togglePad());
    document.body.appendChild(padTab);

    // 5. 우측 슬라이드 연습장 패널
    padDrawer = document.createElement('aside');
    padDrawer.id = 'mnPadDrawer';
    padDrawer.className = 'mn-pad-drawer';
    padDrawer.setAttribute('aria-label', '수학 연습장');

    const head = document.createElement('div');
    head.className = 'mn-pad-head';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'mn-pad-title-wrap';
    titleWrap.innerHTML = `<span class="mn-pad-title">수학 연습장</span>`;
    padSpreadBadge = document.createElement('span');
    padSpreadBadge.className = 'mn-pad-spread-badge';
    padSpreadBadge.textContent = '표지';
    titleWrap.appendChild(padSpreadBadge);

    const navWrap = document.createElement('div');
    navWrap.className = 'mn-pad-nav';

    const prevMini = document.createElement('button');
    prevMini.type = 'button';
    prevMini.className = 'mn-ico-btn';
    prevMini.title = '이전 장';
    prevMini.setAttribute('aria-label', '이전 장');
    prevMini.innerHTML = SVG.prev;
    prevMini.addEventListener('click', () => turnPage(-1));

    const nextMini = document.createElement('button');
    nextMini.type = 'button';
    nextMini.className = 'mn-ico-btn';
    nextMini.title = '다음 장';
    nextMini.setAttribute('aria-label', '다음 장');
    nextMini.innerHTML = SVG.next;
    nextMini.addEventListener('click', () => turnPage(1));

    const closePadBtn = document.createElement('button');
    closePadBtn.type = 'button';
    closePadBtn.className = 'mn-ico-btn';
    closePadBtn.title = '연습장 닫기';
    closePadBtn.setAttribute('aria-label', '연습장 닫기');
    closePadBtn.innerHTML = SVG.close;
    closePadBtn.addEventListener('click', () => togglePad(false));

    navWrap.append(prevMini, nextMini, closePadBtn);
    head.append(titleWrap, navWrap);

    // 툴바 영역 (2행 구성으로 데스크톱/모바일 모두 잘림 없이 배치)
    const toolsBar = document.createElement('div');
    toolsBar.className = 'mn-pad-tools';

    const row1 = document.createElement('div');
    row1.className = 'mn-tool-row';

    const penCluster = document.createElement('div');
    penCluster.className = 'mn-tool-cluster';
    [
      { id: 'pen', label: '펜', svg: SVG.pen },
      { id: 'hl',  label: '형광', svg: SVG.hl },
      { id: 'er',  label: '지우개', svg: SVG.eraser }
    ].forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-ico-btn';
      b.dataset.mnTool = t.id;
      b.title = t.label;
      b.setAttribute('aria-label', t.label);
      b.innerHTML = t.svg;
      b.addEventListener('click', () => setTool(t.id));
      penCluster.appendChild(b);
    });

    const actCluster = document.createElement('div');
    actCluster.className = 'mn-tool-cluster';
    [
      { action: 'undo-pad', label: '실행 취소', svg: SVG.undo, fn: () => doUndo('pad') },
      { action: 'redo-pad', label: '다시 실행', svg: SVG.redo, fn: () => doRedo('pad') },
      { action: 'clear-pad', label: '이 장 모두 지우기', svg: SVG.trash, fn: () => doClear('pad') }
    ].forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-ico-btn';
      b.dataset.mnAction = a.action;
      b.title = a.label;
      b.setAttribute('aria-label', a.label);
      b.innerHTML = a.svg;
      b.addEventListener('click', a.fn);
      actCluster.appendChild(b);
    });
    row1.append(penCluster, actCluster);

    const row2 = document.createElement('div');
    row2.className = 'mn-tool-row';

    const styleCluster = document.createElement('div');
    styleCluster.className = 'mn-tool-cluster';
    COLORS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-color-dot';
      b.dataset.mnColor = c.hex;
      b.style.background = c.hex;
      b.title = c.label;
      b.setAttribute('aria-label', c.label);
      b.addEventListener('click', () => {
        state.color = c.hex;
        if (state.tool === 'er') state.tool = 'pen';
        syncToolUI();
      });
      styleCluster.appendChild(b);
    });

    const sepPad = document.createElement('span');
    sepPad.className = 'mn-sep';
    styleCluster.appendChild(sepPad);

    [
      { id: 'sm', px: 4, label: '얇게' },
      { id: 'md', px: 7, label: '보통' },
      { id: 'lg', px: 11, label: '굵게' }
    ].forEach((sz) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-size-btn';
      b.dataset.mnSize = sz.id;
      b.title = sz.label;
      b.setAttribute('aria-label', sz.label);
      b.innerHTML = `<i style="width:${sz.px}px;height:${sz.px}px"></i>`;
      b.addEventListener('click', () => {
        state.size = sz.id;
        syncToolUI();
      });
      styleCluster.appendChild(b);
    });

    const paperGroup = document.createElement('div');
    paperGroup.className = 'mn-paper-group';
    [
      { id: 'grid',  label: '모눈' },
      { id: 'lined', label: '줄노트' },
      { id: 'blank', label: '백지' }
    ].forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mn-paper-btn';
      b.dataset.mnPaper = p.id;
      b.textContent = p.label;
      b.addEventListener('click', () => {
        state.paper = p.id;
        syncPaperUI();
        saveCurrentSpread();
      });
      paperGroup.appendChild(b);
    });

    row2.append(styleCluster, paperGroup);
    toolsBar.append(row1, row2);

    // 캔버스 영역
    padStage = document.createElement('div');
    padStage.className = 'mn-pad-stage';
    padStage.dataset.paper = state.paper;
    padCanvas = document.createElement('canvas');
    padCanvas.className = 'mn-pad-canvas';
    padStage.appendChild(padCanvas);
    attachInkSurface(padCanvas, 'pad', PAD_W, PAD_H);

    // 하단 안내
    const foot = document.createElement('div');
    foot.className = 'mn-pad-foot';
    foot.innerHTML = '<span>장마다 자동 저장</span><span>두 손가락(펜 사용 시 한 손가락) 스와이프로 넘김</span>';

    padDrawer.append(head, toolsBar, padStage, foot);
    document.body.appendChild(padDrawer);

    // 토스트
    toastEl = document.createElement('div');
    toastEl.className = 'mn-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);

    // 리사이즈 대응
    new ResizeObserver(() => {
      if (state.padOpen) resizePadCanvas();
    }).observe(padStage);

    // 6. 현재 펼침면(장) 변경 자동 감지
    function syncActiveSpread() {
      const active = document.querySelector('.spread.active');
      const id = active?.dataset.spread ?? '0';
      if (id !== state.spreadId) {
        loadSpread(id);
      } else {
        updateSpreadLabel();
      }
    }

    const observer = new MutationObserver(syncActiveSpread);
    document.querySelectorAll('.spread').forEach((sp) => {
      observer.observe(sp, { attributes: true, attributeFilter: ['class'] });
    });

    // 키보드 단축키 (Ctrl+Z 실행취소, ESC로 필기/연습장 닫기)
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (state.padOpen || state.pageMode) {
          e.preventDefault();
          const target = state.padOpen ? 'pad' : 'page';
          if (e.shiftKey) doRedo(target);
          else doUndo(target);
        }
      } else if (e.key === 'Escape') {
        if (state.padOpen) togglePad(false);
        else if (state.pageMode) togglePageMode(false);
      }
    });

    // 초기 상태 동기화
    syncToolUI();
    const initialActive = document.querySelector('.spread.active');
    loadSpread(initialActive?.dataset.spread ?? '0');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountUI);
  } else {
    mountUI();
  }
})();
