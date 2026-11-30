(function () {
  "use strict";

  const STORAGE_KEY = "xhs_comment_card_studio_v2";
  const browserPreview = window.CommentCardBrowserPreview;
  const miniTool = window.xhs && window.xhs.miniTool;
  let clientVersion = 0;
  let draftStorageReady = false;
  let draftWrite = Promise.resolve();
  let draftRevision = 0;
  let draftWarningShown = false;
  let albumSaving = false;
  const GRADES = ["一年级", "二年级", "三年级", "四年级", "五年级", "六年级", "七年级", "八年级", "九年级"];
  const PERF_FILTERS = [
    { key: "", label: "全部" },
    { key: "优秀", label: "优秀" },
    { key: "进步明显", label: "进步明显" },
    { key: "稳定扎实", label: "稳定扎实" },
    { key: "待努力", label: "待努力" },
    { key: "习惯养成", label: "习惯养成" },
    { key: "毕业寄语", label: "毕业寄语" },
    { key: "通用评语", label: "通用评语" },
  ];
  const TRAIT_FILTERS = [
    { key: "", label: "全部特点" },
    { key: "综合全面", label: "综合全面" },
    { key: "语文突出", label: "语文" },
    { key: "数学突出", label: "数学" },
    { key: "英语突出", label: "英语" },
    { key: "体艺突出", label: "体艺" },
  ];
  const TITLE_PRESETS = [
    "刻苦奋进", "克己向学", "自信表达", "深思钻研", "自律勤学",
    "踏实刻苦", "品学兼优", "向阳成长", "日有所进", "勤勉追赶", "前程似锦", "未来可期",
  ];
  const SMART_TITLES = {
    "优秀": ["品学兼优", "出类拔萃", "自信绽放", "博学善思", "谦逊笃行"],
    "进步明显": ["日有所进", "厚积薄发", "深思钻研", "乘风破浪", "稳步提升"],
    "稳定扎实": ["踏实刻苦", "稳步前行", "勤勉笃实", "行稳致远", "精益求精"],
    "待努力": ["刻苦奋进", "勤勉追赶", "克己向学", "自律勤学", "向前一步"],
    "习惯养成": ["自律勤学", "积小成多", "细致专注", "持之以恒", "踏实笃行"],
    "毕业寄语": ["前程似锦", "扬帆远航", "未来可期", "星辰大海", "鹏程万里"],
    "通用评语": ["向阳成长", "自信表达", "乐学善思", "逐光而行", "心怀热爱"],
  };
  const GENERAL_GRADES = {
    "低年级（1–2 年级）": GRADES.slice(0, 2),
    "中年级（3–4 年级）": GRADES.slice(2, 4),
    "高年级（5–6 年级）": GRADES.slice(4, 6),
    "初中（7–9 年级）": GRADES.slice(6),
    "小学补缺": GRADES.slice(0, 6),
  };
  const EXAMPLE_CARD = {
    id: "__example__",
    baseTitle: "刻苦奋进",
    heading: "期末评语",
    text: "老师看见你越来越愿意主动表达，课堂上专注听讲、认真思考，每次进步都闪闪发光。愿你继续带着这份热爱与坚持，奔赴更精彩的成长！",
    own: {},
  };

  const DEFAULT_COMMON = {
    theme: "sheep",
    year: "2027",
    school: "",
    className: "",
    signature: "",
  };

  const state = {
    library: [],
    byId: new Map(),
    selected: [],
    savedCards: new Map(),
    common: Object.assign({}, DEFAULT_COMMON),
    stageFocusId: null,
    stageCollapsed: false,
    commonExpanded: false,
    gradeOpen: false,
    query: "",
    grade: "",
    performance: "",
    trait: "",
    limit: 30,
    expandedIds: new Set(),
    customCounter: 1,
    clearedBackup: null,
    editor: null,
    lightboxId: null,
    exportState: {
      tab: "single",
      a4PerPage: 6,
      a4CropMarks: true,
      working: false,
      progress: 0,
      total: 0,
      singleItems: [],
      failedItems: [],
      a4Sheets: [],
      runId: 0,
    },
  };

  let toastTimer = null;
  const $ = function (id) { return document.getElementById(id); };

  function escapeHtml(val) {
    return String(val == null ? "" : val).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  const TRAIT_TITLE_BOOST = {
    "语文突出": ["书香润心", "妙笔生花", "声情并茂", "文思泉涌"],
    "数学突出": ["深思钻研", "思维灵动", "严谨善思", "明理笃行"],
    "英语突出": ["自信表达", "侃侃而谈", "乐学善说", "语出惊人"],
    "体艺突出": ["才华横溢", "自信绽放", "活力飞扬", "神采奕奕"],
  };

  function smartTitleFor(row) {
    const basePool = SMART_TITLES[row.performance] || ["向阳成长"];
    const traitPool = row.category === "term" ? TRAIT_TITLE_BOOST[row.trait] : null;
    const pool = traitPool ? traitPool.concat(basePool) : basePool;
    const numericId = parseInt(row.id, 10) || 0;
    const hash = (numericId * 7 + Math.floor(numericId / 10) * 3 + (row.trait ? row.trait.charCodeAt(0) : 0)) % pool.length;
    return pool[hash];
  }

  function resolveBody(text, name) {
    const raw = String(text || "");
    const cleanName = (name || "").trim();
    if (cleanName) {
      return raw
        .replace(/\[姓名\](?=(?:这学期|本学期|课堂上的|平时|现在)?你)/g, function () { return cleanName + "，"; })
        .replace(/\[姓名\]/g, function () { return cleanName; });
    }
    return raw
      .replace(/^\[姓名\][，,：:\s]+/, "")
      .replace(/，\s*\[姓名\](?=你)/g, "，")
      .replace(/\[姓名\](?=(?:这学期|本学期|课堂上的|平时|现在)?你)/g, "")
      .replace(/\[姓名\]/g, "你");
  }

  function getCardRecord(id) {
    if (!id || id === "__example__") return EXAMPLE_CARD;
    const saved = state.savedCards.get(id);
    if (saved) return saved;
    const row = state.byId.get(id);
    if (!row) return EXAMPLE_CARD;
    return {
      id: row.id,
      baseTitle: row.smartTitle,
      heading: row.performance === "毕业寄语" ? "毕业寄语" : "期末评语",
      text: row.body,
      own: {},
    };
  }

  function buildRenderFields(card) {
    const own = card.own || {};
    const name = own.name != null ? own.name : "";
    const rawBody = own.customBody != null ? own.customBody : card.text;
    const resolvedBody = own.customBody != null ? rawBody : resolveBody(rawBody, name);
    return {
      theme: own.theme || state.common.theme,
      year: state.common.year,
      school: state.common.school,
      className: state.common.className,
      signature: state.common.signature,
      heading: card.heading || "期末评语",
      title: (own.title != null && own.title !== "") ? own.title : card.baseTitle,
      name: name,
      body: resolvedBody,
    };
  }

  /* ================== 小工具容器与草稿 ================== */

  function isVisibleMenuRect(rect) {
    return rect && rect.width > 0 && rect.height > 0 && Number.isFinite(rect.bottom) && rect.bottom > 0;
  }

  function applyWindowInfo(info) {
    if (!info) return false;
    const safeTop = info.safeArea && info.safeArea.top;
    const menus = info.menuButtons || {};
    const buttons = isVisibleMenuRect(menus.capsule)
      ? [menus.capsule]
      : [menus.back, menus.me, menus.share].filter(isVisibleMenuRect);
    if (!Number.isFinite(safeTop) && !buttons.length) return false;
    // Both values are relative to the container origin.
    const safeEdge = Number.isFinite(safeTop) ? Math.max(0, safeTop) : 0;
    const overlayTop = buttons.reduce(function (edge, rect) {
      return Math.max(edge, rect.bottom + 8);
    }, safeEdge);
    const root = document.documentElement;
    const capsule = menus.capsule;
    const inlineTitle = isVisibleMenuRect(capsule) && Number.isFinite(safeTop) &&
      Number.isFinite(capsule.left) && capsule.left > 22 && Number.isFinite(capsule.top) &&
      capsule.top >= safeEdge && capsule.bottom > capsule.top;
    let headerTop = overlayTop;
    if (inlineTitle) {
      const padding = Math.min(8, capsule.top - safeEdge);
      headerTop = capsule.top - padding;
      root.style.setProperty("--minitool-title-height", (capsule.bottom - capsule.top + padding * 2) + "px");
      root.style.setProperty("--minitool-capsule-left", capsule.left + "px");
    }
    root.classList.toggle("minitool-inline-title", Boolean(inlineTitle));
    root.style.setProperty("--minitool-window-top", headerTop + "px");
    root.style.setProperty("--minitool-overlay-top", overlayTop + "px");
    return buttons.length > 0;
  }

  function watchWindowLayout() {
    if (clientVersion < 9490 || !miniTool || typeof miniTool.getWindowInfo !== "function") return;
    let frame = 0;
    let requestId = 0;
    let checkStartup = true;
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(async function () {
        frame = 0;
        const current = ++requestId;
        let hasButtons = false;
        try {
          const info = await miniTool.getWindowInfo();
          if (current !== requestId) return;
          hasButtons = applyWindowInfo(info);
        } catch (_) {
          // Keep the last good geometry or the CSS safe area.
        }
        if (checkStartup) {
          checkStartup = false;
          if (!hasButtons && clientVersion >= 9550) setTimeout(schedule, 180);
        }
      });
    }
    schedule();
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
  }

  function readClientVersion(options) {
    const env = options && options.miniToolEnv;
    const raw = env && env.buildVersion;
    const version = Number(raw);
    return /^[1-9]\d{6,}$/.test(String(raw)) && Number.isSafeInteger(version) ? Math.floor(version / 1000) : 0;
  }

  async function getClientVersion() {
    const current = readClientVersion(window.xhs && window.xhs.launchOptions);
    if (current || !miniTool || typeof miniTool.getLaunchOptions !== "function") return current;
    try {
      const options = await miniTool.getLaunchOptions();
      if (options && options.miniToolEnv) applyWindowInfo(options.miniToolEnv.windowInfo);
      return readClientVersion(options);
    } catch (_) {
      return 0;
    }
  }

  function warnDraftUnsaved() {
    if (draftWarningShown || browserPreview) return;
    draftWarningShown = true;
    showToast("草稿暂不能跨次保留，本次编辑仍可导出");
  }

  function persistState() {
    if (!draftStorageReady) { warnDraftUnsaved(); return; }
    const data = JSON.stringify({
      common: state.common,
      selected: state.selected,
      savedCards: Array.from(state.savedCards.entries()),
      customCounter: state.customCounter,
    });
    const revision = ++draftRevision;
    draftWrite = draftWrite.then(async function () {
      if (revision !== draftRevision) return;
      if (browserPreview) { browserPreview.writeDraft(STORAGE_KEY, data); return; }
      const result = await miniTool.setStorage({ key: STORAGE_KEY, data: data });
      if (!result || result.errMsg !== "setStorage:ok") throw new Error("草稿写入未确认");
    }).catch(warnDraftUnsaved);
  }

  async function restoreState() {
    try {
      let raw;
      if (browserPreview) {
        raw = browserPreview.readDraft(STORAGE_KEY);
      } else {
        if (clientVersion < 9460 || !miniTool || typeof miniTool.getStorage !== "function" ||
            typeof miniTool.setStorage !== "function") return;
        const result = await miniTool.getStorage({ key: STORAGE_KEY });
        if (!result || result.errMsg !== "getStorage:ok") throw new Error("草稿读取未确认");
        raw = result.data;
      }
      if (raw == null || raw === "") { draftStorageReady = true; return; }
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object" || (data.savedCards != null && !Array.isArray(data.savedCards))) {
        throw new Error("草稿格式无效");
      }
      const savedCards = new Map(data.savedCards || []);
      if (data && data.common) {
        state.common = Object.assign({}, DEFAULT_COMMON, data.common);
      }
      state.savedCards = savedCards;
      if (Array.isArray(data.selected)) {
        state.selected = data.selected.filter(function (id) {
          return state.byId.has(id) || state.savedCards.has(id);
        });
      }
      if (typeof data.customCounter === "number" && data.customCounter > 0) {
        state.customCounter = data.customCounter;
      }
      if (state.selected.length) {
        state.stageFocusId = state.selected[state.selected.length - 1];
      }
      draftStorageReady = true;
    } catch (_) {
      warnDraftUnsaved();
    }
  }

  /* ================== Toast 与撤销 ================== */

  function showToast(text, options) {
    const opts = options || {};
    clearTimeout(toastTimer);
    $("toast-text").textContent = text;
    $("btn-toast-undo").hidden = !opts.undo;
    $("toast-bar").hidden = false;
    toastTimer = setTimeout(function () {
      $("toast-bar").hidden = true;
    }, opts.undo ? 5000 : 2000);
  }

  /* ================== 模板横滑条渲染 ================== */

  function renderTemplateRail(container, scope, currentId) {
    const isEditor = scope === "editor";
    let html = "";
    if (isEditor) {
      const inheritActive = !currentId || currentId === "inherit";
      html += '<button type="button" class="tpl-item' + (inheritActive ? " is-on" : "") + '" data-tpl="inherit" aria-pressed="' + inheritActive + '">' +
        '<span class="tpl-thumb is-inherit">跟随整批</span>' +
        '<span class="tpl-name">跟随首页</span></button>';
    }
    window.CommentCard.THEMES.forEach(function (theme) {
      const active = currentId === theme.id;
      html += '<button type="button" class="tpl-item' + (active ? " is-on" : "") + '" data-tpl="' + theme.id + '" aria-pressed="' + active + '" aria-label="' + escapeHtml(theme.name) + '">' +
        '<span class="tpl-thumb"><canvas width="180" height="108" data-swatch-theme="' + theme.id + '" aria-hidden="true"></canvas></span>' +
        '<span class="tpl-name">' + escapeHtml(theme.name) + '</span></button>';
    });
    container.innerHTML = html;

    // 绘制迷你真实模板缩略图
    container.querySelectorAll("canvas[data-swatch-theme]").forEach(function (cv) {
      const sample = {
        theme: cv.dataset.swatchTheme,
        year: state.common.year || "2027",
        school: "",
        className: "",
        signature: "",
        heading: "期末评语",
        title: "向阳成长",
        name: "",
        body: "老师看见你的努力与闪光，愿你继续保持热爱，稳步前行。",
      };
      window.CommentCard.draw(cv, sample);
    });
  }

  function updateTemplateRailActive(container, activeId) {
    container.querySelectorAll(".tpl-item").forEach(function (btn) {
      const on = btn.dataset.tpl === activeId;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", String(on));
    });
  }

  /* ================== 首页大舞台与共用印记同步 ================== */

  function getActiveStageId() {
    if (state.stageFocusId && state.selected.includes(state.stageFocusId)) {
      return state.stageFocusId;
    }
    if (state.selected.length) {
      state.stageFocusId = state.selected[state.selected.length - 1];
      return state.stageFocusId;
    }
    return "__example__";
  }

  function syncCommonUI() {
    $("common-signature").value = state.common.signature;
    $("common-year").value = state.common.year;
    $("common-school").value = state.common.school;
    $("common-className").value = state.common.className;

    const pieces = [];
    if (state.common.school || state.common.className) {
      pieces.push([state.common.school, state.common.className].filter(Boolean).join(" "));
    }
    if (state.common.year) pieces.push(state.common.year);
    if (state.common.signature) pieces.push("落款：" + state.common.signature);

    const hasCustom = Boolean(state.common.school || state.common.className || state.common.signature);
    const summaryText = pieces.length
      ? pieces.join(" · ") + (state.common.signature ? "" : " · 无落款")
      : "学年/学校/班级/落款均留空";

    $("common-status-dot").classList.toggle("is-filled", hasCustom);
    $("common-summary-value").textContent = summaryText;
    $("common-summary-value").classList.toggle("has-value", hasCustom);
    $("common-summary-action").textContent = state.commonExpanded ? "收起 ▴" : (hasCustom ? "修改 ▾" : "填写 ▾");
    $("btn-toggle-common").setAttribute("aria-expanded", String(state.commonExpanded));
    $("common-form-body").hidden = !state.commonExpanded;

    $("mini-theme-name").textContent = window.CommentCard.themeOf(state.common.theme).name;
    $("mini-common-text").textContent = summaryText;
  }

  function renderStage(animatePop) {
    const focusId = getActiveStageId();
    const card = getCardRecord(focusId);
    const fields = buildRenderFields(card);

    window.CommentCard.draw($("stage-canvas"), fields);
    window.CommentCard.draw($("mini-canvas"), fields);

    const desk = $("stage-card-desk");
    if (animatePop) {
      desk.classList.remove("is-pulse");
      void desk.offsetWidth;
      desk.classList.add("is-pulse");
    }

    const total = state.selected.length;
    const idx = total ? state.selected.indexOf(focusId) : -1;
    const isExample = focusId === "__example__";

    if (isExample) {
      $("stage-counter").textContent = "示例 · " + window.CommentCard.themeOf(fields.theme).name + " · 勾选评语即刻成卡";
      $("btn-stage-prev").hidden = true;
      $("btn-stage-next").hidden = true;
      $("btn-stage-edit").hidden = true;
    } else {
      const infoParts = ["第 " + (idx + 1) + "/" + total + " 张"];
      if (fields.name) infoParts.push(fields.name);
      if (card.own && card.own.theme) infoParts.push(window.CommentCard.themeOf(fields.theme).name);
      $("stage-counter").textContent = infoParts.join(" · ");
      $("btn-stage-prev").hidden = total <= 1;
      $("btn-stage-next").hidden = total <= 1;
      $("btn-stage-prev").disabled = idx <= 0;
      $("btn-stage-next").disabled = idx >= total - 1;
      $("btn-stage-edit").hidden = false;
      $("btn-stage-edit").textContent = "改这张";
    }

    // 独立模板提示
    const overrideCount = state.selected.filter(function (id) {
      const r = state.savedCards.get(id);
      return r && r.own && r.own.theme;
    }).length;
    $("override-hint").hidden = overrideCount === 0;
    if (overrideCount > 0) {
      $("override-hint-text").textContent = "当前有 " + overrideCount + " 张卡片保留了单独选定的模板";
    }

    // 舞台折叠/展开态
    $("stage-mini").hidden = !state.stageCollapsed;
    $("stage-full").hidden = state.stageCollapsed;

    syncCommonUI();
  }

  /* ================== 底部操作坞同步 ================== */

  function syncDock(bumpCount) {
    const count = state.selected.length;
    $("btn-dock-clear").disabled = count === 0;
    $("btn-dock-bag").disabled = count === 0;
    $("btn-dock-export").disabled = count === 0;

    const badge = $("dock-bag-count");
    badge.textContent = String(count);
    if (bumpCount) {
      badge.classList.remove("is-bump");
      void badge.offsetWidth;
      badge.classList.add("is-bump");
    }
    $("dock-export-text").textContent = count > 0 ? "去导出 " + count + " 张" : "先选评语再导出";
  }

  /* ================== 原地零跳转筛选与列表渲染 ================== */

  function renderFilterControls() {
    // 年级按钮与九宫格
    $("grade-trigger-label").textContent = state.grade || "全部年级";
    $("btn-grade-picker").classList.toggle("is-active", Boolean(state.grade));
    $("btn-grade-picker").setAttribute("aria-expanded", String(state.gradeOpen));
    $("grade-popover").hidden = !state.gradeOpen;

    $("grade-grid").innerHTML = GRADES.map(function (g) {
      const on = state.grade === g;
      return '<button type="button" class="grade-cell' + (on ? " is-on" : "") + '" data-grade="' + escapeHtml(g) + '">' + escapeHtml(g) + '</button>';
    }).join("");

    // 表现/分类横滑胶囊
    $("perf-chip-rail").innerHTML = PERF_FILTERS.map(function (item) {
      const on = state.performance === item.key;
      return '<button type="button" class="f-chip' + (on ? " is-on" : "") + '" data-perf="' + escapeHtml(item.key) + '">' + escapeHtml(item.label) + '</button>';
    }).join("");

    // 学科特点条（选毕业寄语或通用评语时隐藏）
    const hideTrait = state.performance === "毕业寄语" || state.performance === "通用评语";
    $("trait-row").hidden = hideTrait && !hasAnyFilter();
    $("trait-chip-rail").hidden = hideTrait;
    if (!hideTrait) {
      $("trait-chip-rail").innerHTML = TRAIT_FILTERS.map(function (item) {
        const on = state.trait === item.key;
        return '<button type="button" class="f-chip' + (on ? " is-on" : "") + '" data-trait="' + escapeHtml(item.key) + '">' + escapeHtml(item.label) + '</button>';
      }).join("");
    }

    $("btn-reset-filters").hidden = !hasAnyFilter();
    $("btn-clear-search").hidden = !state.query;
  }

  function hasAnyFilter() {
    return Boolean(state.query.trim() || state.grade || state.performance || state.trait);
  }

  function getMatchingRows() {
    const words = state.query.trim().toLowerCase().split(/[\s,，、]+/).filter(Boolean);
    return state.library.filter(function (row) {
      if (state.grade && !row.grades.includes(state.grade)) return false;
      if (state.performance && row.performance !== state.performance) return false;
      if (state.trait && row.trait !== state.trait) return false;
      if (words.length && !words.every(function (w) { return row.searchable.includes(w); })) return false;
      return true;
    });
  }

  function highlightMatches(text, query) {
    const safe = escapeHtml(text);
    const words = query.trim().split(/[\s,，、]+/).filter(Boolean);
    if (!words.length) return safe;
    const escapedWords = words.map(function (w) {
      return escapeHtml(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    });
    const re = new RegExp("(" + escapedWords.join("|") + ")", "gi");
    return safe.replace(re, "<mark>$1</mark>");
  }

  function renderLibraryList() {
    const rows = getMatchingRows();
    $("match-count-pill").textContent = rows.length.toLocaleString("zh-CN") + " 条";

    const container = $("library-list");
    if (!rows.length) {
      container.innerHTML =
        '<div class="empty-state">' +
        '<h3>没找到完全匹配的评语</h3>' +
        '<p>试试减少筛选条件、换个关键词，或直接写一条专属评语。</p>' +
        '<div class="empty-actions">' +
        '<button type="button" class="btn-secondary" id="btn-empty-reset">清除筛选</button>' +
        '<button type="button" class="btn-primary" id="btn-empty-write">自己写一条</button>' +
        '</div></div>';
      return;
    }

    const visible = rows.slice(0, state.limit);
    let html = visible.map(function (row) {
      const selIdx = state.selected.indexOf(row.id);
      const isSelected = selIdx >= 0;
      const saved = state.savedCards.get(row.id);
      const cardName = saved && saved.own && saved.own.name ? saved.own.name : "";
      const cardTitle = (saved && saved.own && saved.own.title) ? saved.own.title : row.smartTitle;
      const bodyRaw = (saved && saved.own && saved.own.customBody != null)
        ? saved.own.customBody
        : resolveBody(row.body, cardName);
      const isExpanded = state.expandedIds.has(row.id);
      const needsExpand = bodyRaw.length > 96;

      const metaTags = [row.grade, row.performance];
      if (row.category === "term" && row.trait) metaTags.push(row.trait);

      return '<article class="c-card' + (isSelected ? " is-selected" : "") + '" data-card-id="' + escapeHtml(row.id) + '">' +
        '<div class="c-card-head">' +
        '<div class="c-card-meta">' +
        '<span class="c-title-tag">「' + escapeHtml(cardTitle) + '」</span>' +
        metaTags.map(function (t) { return '<span class="c-tag">' + escapeHtml(t) + '</span>'; }).join("") +
        '</div>' +
        '<span class="c-pick-badge">' + (isSelected ? "✓ 第 " + (selIdx + 1) + " 张" : "+ 选入") + '</span>' +
        '</div>' +
        '<div class="c-body' + (needsExpand && !isExpanded ? " is-clamped" : "") + '">' + highlightMatches(bodyRaw, state.query) + '</div>' +
        (needsExpand
          ? '<button type="button" class="c-expand-btn" data-expand-id="' + escapeHtml(row.id) + '">' + (isExpanded ? "收起全文 ▴" : "展开全文 ▾") + '</button>'
          : "") +
        (isSelected
          ? '<div class="c-card-foot">' +
            '<span class="c-foot-note">' + (cardName ? "学生：" + escapeHtml(cardName) : "通用无姓名版 · 可直接导出") + '</span>' +
            '<button type="button" class="c-edit-btn" data-edit-id="' + escapeHtml(row.id) + '">✎ 写姓名 / 微调</button>' +
            '</div>'
          : "") +
        '</article>';
    }).join("");

    if (rows.length > state.limit) {
      html += '<button type="button" class="load-more-btn" id="btn-load-more">加载更多评语（已显示 ' + visible.length + ' / ' + rows.length.toLocaleString("zh-CN") + ' 条）</button>';
    }

    container.innerHTML = html;
  }

  function toggleSelectCard(id) {
    const idx = state.selected.indexOf(id);
    if (idx >= 0) {
      state.selected.splice(idx, 1);
      if (state.stageFocusId === id) {
        state.stageFocusId = state.selected.length ? state.selected[Math.max(0, idx - 1)] : null;
      }
    } else {
      state.selected.push(id);
      state.stageFocusId = id;
      state.clearedBackup = null;
    }
    persistState();
    renderLibraryList();
    renderStage(idx < 0);
    syncDock(idx < 0);
  }

  /* ================== 单张实时精修 / 自己写抽屉 ================== */

  function openEditor(id) {
    const isNew = !id || id === "__example__";
    const cardId = isNew ? "custom-" + state.customCounter : id;
    const base = isNew
      ? { id: cardId, baseTitle: "向阳成长", heading: "期末评语", text: "", own: {} }
      : getCardRecord(cardId);
    const existingOwn = base.own || {};
    const name = existingOwn.name || "";
    const title = existingOwn.title != null ? existingOwn.title : base.baseTitle;
    const theme = existingOwn.theme || "inherit";
    const bodyText = existingOwn.customBody != null ? existingOwn.customBody : resolveBody(base.text, name);

    state.editor = {
      isNew: isNew,
      id: cardId,
      base: base,
      name: name,
      title: title,
      theme: theme,
      body: bodyText,
      bodyTouched: existingOwn.customBody != null || isNew,
    };

    const selIdx = state.selected.indexOf(cardId);
    const showPager = !isNew && selIdx >= 0 && state.selected.length > 1;
    $("editor-heading").textContent = isNew ? "自己写评语" : (selIdx >= 0 ? "精修第 " + (selIdx + 1) + " 张" : "精修卡片");
    $("editor-pager").hidden = !showPager;
    if (showPager) {
      $("editor-pager-num").textContent = (selIdx + 1) + "/" + state.selected.length;
      $("btn-editor-prev").disabled = selIdx <= 0;
      $("btn-editor-next").disabled = selIdx >= state.selected.length - 1;
    }

    $("edit-name").value = state.editor.name;
    $("edit-title").value = state.editor.title;
    $("edit-body").value = state.editor.body;
    $("btn-save-editor").textContent = isNew ? "加入卡包" : "保存这张卡";

    renderTemplateRail($("editor-template-rail"), "editor", state.editor.theme);
    renderTitlePresets();
    refreshEditorLivePreview();

    $("editor-overlay").hidden = false;
  }

  function renderTitlePresets() {
    if (!state.editor) return;
    const cur = state.editor.title.trim();
    $("title-presets").innerHTML = TITLE_PRESETS.map(function (word) {
      return '<button type="button" class="word-chip' + (cur === word ? " is-on" : "") + '" data-word="' + escapeHtml(word) + '">' + escapeHtml(word) + '</button>';
    }).join("");
  }

  function refreshEditorLivePreview() {
    const ed = state.editor;
    if (!ed) return;
    const fields = {
      theme: ed.theme === "inherit" ? state.common.theme : ed.theme,
      year: state.common.year,
      school: state.common.school,
      className: state.common.className,
      signature: state.common.signature,
      heading: ed.base.heading || "期末评语",
      title: ed.title.trim() || ed.base.baseTitle || "期末寄语",
      name: ed.name.trim(),
      body: ed.body,
    };

    const layout = window.CommentCard.draw($("editor-canvas"), fields);
    const len = ed.body.trim().length;
    $("edit-char-count").textContent = len + " 字";
    $("btn-save-editor").disabled = len === 0;
    $("btn-restore-body").hidden = ed.isNew || !ed.bodyTouched;

    const statusEl = $("editor-fit-status");
    if (!len) {
      statusEl.textContent = "请输入评语正文";
      statusEl.className = "fit-status is-warn";
    } else if (!layout.fits) {
      statusEl.textContent = "文字超出卡面，请略作精简";
      statusEl.className = "fit-status is-warn";
    } else if (layout.size <= 23) {
      statusEl.textContent = "字数较多，已自动微调字号";
      statusEl.className = "fit-status";
    } else {
      statusEl.textContent = "排版舒适 · 实时预览";
      statusEl.className = "fit-status";
    }
  }

  function commitEditor(keepOpenForNext) {
    const ed = state.editor;
    if (!ed || !ed.body.trim()) return false;

    const own = Object.assign({}, ed.base.own);
    const cleanName = ed.name.trim();
    const cleanTitle = ed.title.trim();

    if (cleanName) own.name = cleanName;
    else delete own.name;

    if (cleanTitle && cleanTitle !== ed.base.baseTitle) own.title = cleanTitle;
    else delete own.title;

    if (ed.theme && ed.theme !== "inherit") own.theme = ed.theme;
    else delete own.theme;

    if (ed.bodyTouched || ed.isNew) {
      own.customBody = ed.body.trim();
    } else {
      delete own.customBody;
    }

    const record = {
      id: ed.id,
      baseTitle: ed.isNew ? (cleanTitle || "期末寄语") : ed.base.baseTitle,
      heading: ed.base.heading || "期末评语",
      text: ed.isNew ? ed.body.trim() : ed.base.text,
      own: own,
    };
    state.savedCards.set(ed.id, record);

    if (ed.isNew) {
      state.selected.push(ed.id);
      state.customCounter += 1;
      state.clearedBackup = null;
    }
    state.stageFocusId = ed.id;
    persistState();

    if (!keepOpenForNext) {
      $("editor-overlay").hidden = true;
      state.editor = null;
      showToast(ed.isNew ? "已加入卡包，当前共 " + state.selected.length + " 张" : "修改已保存");
    }

    renderLibraryList();
    renderStage(true);
    syncDock(ed.isNew);
    if (!$("bag-overlay").hidden) renderBagList();
    if (!$("lightbox-overlay").hidden && state.lightboxId === record.id) openLightbox(record.id);
    return true;
  }

  /* ================== 卡包 & 批量填姓名抽屉 ================== */

  function openBag() {
    $("toast-bar").hidden = true;
    $("batch-names-panel").hidden = true;
    $("btn-toggle-batch-names").classList.remove("is-on");
    renderBagList();
    $("bag-overlay").hidden = false;
  }

  function renderBagList() {
    const count = state.selected.length;
    $("bag-heading").textContent = "已选卡包 (" + count + ")";
    $("btn-bag-clear").disabled = count === 0;
    $("btn-bag-export").disabled = count === 0;
    $("btn-bag-export").textContent = count > 0 ? "导出 " + count + " 张图片" : "请先选评语";

    const listEl = $("bag-list");
    if (!count) {
      listEl.innerHTML =
        '<div class="empty-state"><h3>卡包还是空的</h3><p>回到评语库挑几条喜欢的评语，或自己写一条吧。</p></div>';
      return;
    }

    listEl.innerHTML = state.selected.map(function (id, idx) {
      const card = getCardRecord(id);
      const f = buildRenderFields(card);
      const hasOwnTheme = Boolean(card.own && card.own.theme);
      return '<div class="bag-item" data-bag-id="' + escapeHtml(id) + '">' +
        '<button type="button" class="bag-thumb" data-bag-zoom="' + escapeHtml(id) + '" aria-label="放大预览第 ' + (idx + 1) + ' 张">' +
        '<canvas width="240" height="144" data-bag-canvas="' + escapeHtml(id) + '"></canvas>' +
        '<span class="bag-idx">' + (idx + 1) + '</span>' +
        '</button>' +
        '<div class="bag-item-main">' +
        '<div class="bag-item-top">' +
        '<span class="bag-item-title">' + escapeHtml(f.title) + '</span>' +
        '<span class="bag-theme-pill' + (hasOwnTheme ? " is-own" : "") + '">' + escapeHtml(window.CommentCard.themeOf(f.theme).name) + (hasOwnTheme ? " · 独立" : "") + '</span>' +
        '</div>' +
        '<div class="bag-inline-name">' +
        '<input type="text" maxlength="16" data-inline-name="' + escapeHtml(id) + '" value="' + escapeHtml(f.name) + '" placeholder="填学生姓名（选填，回车跳下一张）" autocomplete="off">' +
        '</div>' +
        '<div class="bag-item-ops">' +
        '<div class="bag-order-ops">' +
        '<button type="button" class="mini-op-btn" data-bag-move="' + idx + ',-1"' + (idx === 0 ? " disabled" : "") + '>↑</button>' +
        '<button type="button" class="mini-op-btn" data-bag-move="' + idx + ',1"' + (idx === count - 1 ? " disabled" : "") + '>↓</button>' +
        '<button type="button" class="mini-op-btn is-accent" data-bag-edit="' + escapeHtml(id) + '">精修</button>' +
        '</div>' +
        '<button type="button" class="mini-op-btn is-danger" data-bag-remove="' + escapeHtml(id) + '">移出</button>' +
        '</div></div></div>';
    }).join("");

    paintBagCanvases();
  }

  function paintBagCanvases() {
    $("bag-list").querySelectorAll("canvas[data-bag-canvas]").forEach(function (cv) {
      const id = cv.dataset.bagCanvas;
      window.CommentCard.draw(cv, buildRenderFields(getCardRecord(id)));
    });
  }

  function parseBatchNames(raw) {
    return String(raw || "")
      .split(/[\r\n,，、;；\s]+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  function updateBatchNamesPreview() {
    const names = parseBatchNames($("batch-names-input").value);
    const total = state.selected.length;
    const applyCount = Math.min(names.length, total);
    $("btn-apply-batch-names").disabled = applyCount === 0;
    if (!names.length) {
      $("batch-preview-count").textContent = "粘贴名单后按顺序填入卡片";
    } else if (names.length > total) {
      $("batch-preview-count").textContent = "识别到 " + names.length + " 人，将填入当前 " + total + " 张卡片";
    } else {
      $("batch-preview-count").textContent = "识别到 " + names.length + " 人，将依次填入第 1–" + applyCount + " 张卡";
    }
  }

  function applyCardInlineName(id, nameVal) {
    const base = getCardRecord(id);
    const own = Object.assign({}, base.own);
    const clean = nameVal.trim();
    if (clean) own.name = clean;
    else delete own.name;
    state.savedCards.set(id, Object.assign({}, base, { own: own }));
    persistState();

    const cv = $("bag-list").querySelector('canvas[data-bag-canvas="' + CSS.escape(id) + '"]');
    if (cv) window.CommentCard.draw(cv, buildRenderFields(getCardRecord(id)));
    if (getActiveStageId() === id) renderStage(false);
    renderLibraryList();
  }

  /* ================== 高清导出中心（单张 PNG / ZIP / A4 拼版 / 小红书相册） ================== */

  function exportFileLabel(id, idx) {
    const f = buildRenderFields(getCardRecord(id));
    const base = (f.name ? f.name + "-" : "") + (f.title || "期末评语");
    return String(idx + 1).padStart(2, "0") + "-" + base.replace(/[\\/:*?"<>|]/g, "_") + ".png";
  }

  function revokeExportUrls() {
    const ex = state.exportState;
    ex.singleItems.forEach(function (it) { if (it.url) URL.revokeObjectURL(it.url); });
    ex.a4Sheets.forEach(function (it) { if (it.url) URL.revokeObjectURL(it.url); });
    ex.singleItems = [];
    ex.failedItems = [];
    ex.a4Sheets = [];
  }

  function openExportCenter() {
    if (!state.selected.length) return;
    $("export-overlay").hidden = false;
    syncExportTabUI();
    runExportGeneration();
  }

  function syncExportTabUI() {
    const tab = state.exportState.tab;
    document.querySelectorAll(".export-tab").forEach(function (btn) {
      const active = btn.dataset.exportTab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    $("a4-controls").hidden = tab !== "a4";
    document.querySelectorAll(".a4-opt").forEach(function (btn) {
      btn.classList.toggle("is-on", Number(btn.dataset.a4Per) === state.exportState.a4PerPage);
    });
    $("a4-crop-marks").checked = state.exportState.a4CropMarks;
  }

  function updateExportProgressDOM(progress, total) {
    const numEl = $("export-progress-num");
    const barEl = $("export-progress-fill");
    if (numEl) numEl.textContent = progress + " / " + total;
    if (barEl) barEl.style.width = (total ? Math.round((progress / total) * 100) : 0) + "%";
  }

  async function runExportGeneration() {
    revokeExportUrls();
    const ex = state.exportState;
    const runId = ++ex.runId;
    const ids = state.selected.slice();
    ex.working = true;
    ex.progress = 0;

    if (ex.tab === "single") {
      ex.total = ids.length;
      renderExportBody();
      const canvas = document.createElement("canvas");
      canvas.width = 1181;
      canvas.height = 709;

      for (let i = 0; i < ids.length; i++) {
        if (runId !== ex.runId) return;
        const id = ids[i];
        const fields = buildRenderFields(getCardRecord(id));
        const layout = window.CommentCard.draw(canvas, fields);
        if (!layout.fits) {
          ex.failedItems.push({ id: id, title: (fields.name ? fields.name + " · " : "") + fields.title, reason: "正文超长" });
        } else {
          const blob = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/png"); });
          if (runId !== ex.runId) return;
          if (blob) {
            ex.singleItems.push({
              id: id,
              filename: exportFileLabel(id, i),
              label: (fields.name ? fields.name + " · " : "") + fields.title,
              blob: blob,
              url: URL.createObjectURL(blob),
            });
          } else {
            ex.failedItems.push({ id: id, title: fields.title, reason: "生成失败" });
          }
        }
        ex.progress = i + 1;
        updateExportProgressDOM(ex.progress, ex.total);
        await new Promise(function (r) { requestAnimationFrame(r); });
      }
      canvas.width = 0;
      canvas.height = 0;
    } else {
      const perPage = ex.a4PerPage;
      const cardsData = ids.map(function (id) { return buildRenderFields(getCardRecord(id)); });
      const pageTotal = Math.ceil(cardsData.length / perPage);
      ex.total = pageTotal;
      renderExportBody();

      const a4Canvas = document.createElement("canvas");
      a4Canvas.width = 2480;
      a4Canvas.height = 3508;

      for (let p = 0; p < pageTotal; p++) {
        if (runId !== ex.runId) return;
        const slice = cardsData.slice(p * perPage, (p + 1) * perPage);
        window.CommentCard.drawA4Sheet(a4Canvas, slice, {
          perPage: perPage,
          cropMarks: ex.a4CropMarks,
          pageIndex: p,
          pageTotal: pageTotal,
        });
        const blob = await new Promise(function (resolve) { a4Canvas.toBlob(resolve, "image/png"); });
        if (runId !== ex.runId) return;
        if (blob) {
          ex.a4Sheets.push({
            page: p + 1,
            count: slice.length,
            filename: "期末评语卡-A4打印-第" + (p + 1) + "页.png",
            blob: blob,
            url: URL.createObjectURL(blob),
          });
        }
        ex.progress = p + 1;
        updateExportProgressDOM(ex.progress, ex.total);
        await new Promise(function (r) { requestAnimationFrame(r); });
      }
      a4Canvas.width = 0;
      a4Canvas.height = 0;
    }

    if (runId !== ex.runId) return;
    ex.working = false;
    renderExportBody();
  }

  function renderExportBody() {
    const ex = state.exportState;
    const body = $("export-body");
    const footer = $("export-footer");
    const canSave = canSavePhotos();

    if (ex.working) {
      const pct = ex.total ? Math.round((ex.progress / ex.total) * 100) : 0;
      body.innerHTML =
        '<div class="export-progress-card">' +
        '<div class="export-progress-num" id="export-progress-num">' + ex.progress + ' / ' + ex.total + '</div>' +
        '<p>' + (ex.tab === "single" ? "正在渲染 300DPI 高清评语卡…" : "正在拼排 A4 高清打印版…") + '</p>' +
        '<div class="progress-track"><span id="export-progress-fill" style="width:' + pct + '%"></span></div>' +
        '</div>';
      footer.innerHTML = '<button type="button" class="btn-primary grow" disabled>正在生成…</button>';
      return;
    }

    if (ex.tab === "single") {
      let html = "";
      if (ex.failedItems.length) {
        html += '<div class="export-fail-list"><h3>有 ' + ex.failedItems.length + ' 张卡片需要调整</h3>' +
          ex.failedItems.map(function (f) {
            return '<div class="fail-row"><span>' + escapeHtml(f.title) + '（' + escapeHtml(f.reason) + '）</span>' +
              '<button type="button" class="link-inline" data-export-fix="' + escapeHtml(f.id) + '">去精简</button></div>';
          }).join("") + '</div>';
      }
      if (ex.singleItems.length) {
        html += '<div class="export-summary-banner' + (ex.failedItems.length ? " has-warn" : "") + '">' +
          '<span>已生成 ' + ex.singleItems.length + ' 张高清 PNG（1181×709px）</span>' +
          '</div>';
        html += '<div class="export-grid">' +
          ex.singleItems.map(function (it, idx) {
            return '<div class="export-card-tile">' +
              '<img src="' + it.url + '" alt="' + escapeHtml(it.label) + '" data-export-zoom="' + escapeHtml(it.id) + '">' +
              '<div class="export-tile-foot">' +
              '<span class="export-tile-name">' + escapeHtml(it.label) + '</span>' +
              '<button type="button" class="export-tile-dl" data-dl-single="' + idx + '"' +
              (canSave || browserPreview ? "" : " disabled") + '>存图</button>' +
              '</div></div>';
          }).join("") + '</div>';
      }
      body.innerHTML = html || '<div class="empty-state"><h3>暂无可导出的图片</h3></div>';

      const n = ex.singleItems.length;
      if (n === 0) {
        footer.innerHTML = '<button type="button" class="btn-secondary grow" data-close="export">返回调整</button>';
      } else if (canSave) {
        footer.innerHTML = '<button type="button" class="btn-primary grow" id="btn-xhs-save-all">一键保存 ' + n + ' 张到相册</button>';
      } else if (browserPreview) {
        footer.innerHTML = '<button type="button" class="btn-primary grow" id="btn-dl-all-single">' +
          (n === 1 ? "下载高清 PNG" : "一键打包下载全部 " + n + " 张（ZIP）") + '</button>';
      } else footer.textContent = "当前客户端无法保存图片到相册";
    } else {
      const sheets = ex.a4Sheets;
      body.innerHTML =
        '<div class="export-summary-banner"><span>共 ' + sheets.length + ' 页 A4 拼版（300DPI 彩打级）</span><span>6×10cm 裁切版</span></div>' +
        '<div class="a4-sheet-list">' +
        sheets.map(function (sh, idx) {
          return '<div class="a4-sheet-card">' +
            '<img src="' + sh.url + '" alt="A4 拼版第 ' + sh.page + ' 页">' +
            '<div class="a4-sheet-foot">' +
            '<span>第 ' + sh.page + ' 页 · 含 ' + sh.count + ' 张卡片</span>' +
            '<button type="button" class="export-tile-dl" data-dl-a4="' + idx + '"' +
            (canSave || browserPreview ? "" : " disabled") + '>' + (browserPreview ? "下载本页 PNG" : "保存本页") + '</button>' +
            '</div></div>';
        }).join("") + '</div>';

      if (canSave) {
        footer.innerHTML = '<button type="button" class="btn-primary grow" id="btn-xhs-save-a4">保存 ' + sheets.length + ' 页 A4 图到相册</button>';
      } else if (browserPreview) {
        footer.innerHTML = '<button type="button" class="btn-primary grow" id="btn-dl-all-a4">' +
          (sheets.length === 1 ? "下载 A4 打印图（PNG）" : "打包下载全部 " + sheets.length + " 页 A4（ZIP）") + '</button>';
      } else footer.textContent = "当前客户端无法保存图片到相册";
    }
  }

  /* ================== 纯前端无依赖 ZIP 打包与下载 ================== */

  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let b = 0; b < 8; b++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  }());

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = (c >>> 8) ^ CRC_TABLE[(c ^ bytes[i]) & 255];
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipBlob(files) {
    const local = [];
    const central = [];
    const utf8 = new TextEncoder();
    let offset = 0;
    let dirSize = 0;
    files.forEach(function (file) {
      const name = utf8.encode(file.name);
      const crc = crc32(file.bytes);
      const head = new Uint8Array(30);
      const h = new DataView(head.buffer);
      h.setUint32(0, 0x04034b50, true);
      h.setUint16(4, 20, true);
      h.setUint16(6, 0x0800, true);
      h.setUint32(14, crc, true);
      h.setUint32(18, file.bytes.length, true);
      h.setUint32(22, file.bytes.length, true);
      h.setUint16(26, name.length, true);

      const item = new Uint8Array(46);
      const d = new DataView(item.buffer);
      d.setUint32(0, 0x02014b50, true);
      d.setUint16(4, 20, true);
      d.setUint16(6, 20, true);
      d.setUint16(8, 0x0800, true);
      d.setUint32(16, crc, true);
      d.setUint32(20, file.bytes.length, true);
      d.setUint32(24, file.bytes.length, true);
      d.setUint16(28, name.length, true);
      d.setUint32(42, offset, true);

      local.push(head, name, file.bytes);
      central.push(item, name);
      offset += head.length + name.length + file.bytes.length;
      dirSize += item.length + name.length;
    });
    const end = new Uint8Array(22);
    const e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, files.length, true);
    e.setUint16(10, files.length, true);
    e.setUint32(12, dirSize, true);
    e.setUint32(16, offset, true);
    return new Blob([].concat(local, central, [end]), { type: "application/zip" });
  }

  async function downloadItemsAsZip(items, zipName) {
    if (!browserPreview || !items.length) return;
    if (items.length === 1) {
      browserPreview.download(items[0].blob, items[0].filename);
      showToast("已开始下载图片");
      return;
    }
    const files = [];
    for (let i = 0; i < items.length; i++) {
      files.push({
        name: items[i].filename,
        bytes: new Uint8Array(await items[i].blob.arrayBuffer()),
      });
    }
    browserPreview.download(buildZipBlob(files), zipName);
    showToast("已打包下载 " + items.length + " 张图片");
  }

  async function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function canSavePhotos() {
    return clientVersion >= 9420 && miniTool && typeof miniTool.saveImageToPhotosAlbum === "function";
  }

  function saveOneImage(item) {
    if (!item) return;
    if (browserPreview) browserPreview.download(item.blob, item.filename);
    else saveBlobsToXhsAlbum([item]);
  }

  async function saveBlobsToXhsAlbum(items) {
    if (!canSavePhotos() || !items.length || albumSaving) return;
    albumSaving = true;
    let ok = 0;
    for (let i = 0; i < items.length; i++) {
      try {
        const data = await blobToDataUrl(items[i].blob);
        let filePath = data;
        if (typeof miniTool.writeTempFile === "function") {
          const tmp = await miniTool.writeTempFile({ data: data });
          if (!tmp || !tmp.filePath) throw new Error("writeTempFile failed");
          filePath = tmp.filePath;
        }
        const res = await miniTool.saveImageToPhotosAlbum({ filePath: filePath });
        if (res && res.errMsg === "saveImageToPhotosAlbum:ok") ok += 1;
      } catch (_) {
        /* 统计成功数 */
      }
    }
    albumSaving = false;
    showToast(ok === items.length ? "已全部保存 " + ok + " 张到相册" : "已保存 " + ok + " / " + items.length + " 张，请检查相册权限");
  }

  /* ================== 全屏高清看图灯箱 ================== */

  function openLightbox(id) {
    state.lightboxId = id || getActiveStageId();
    const card = getCardRecord(state.lightboxId);
    const fields = buildRenderFields(card);
    window.CommentCard.draw($("lightbox-canvas"), fields);

    const idx = state.selected.indexOf(state.lightboxId);
    const inSelected = idx >= 0;
    $("lightbox-title").textContent = (fields.name ? fields.name + " · " : "") + fields.title + "（" + window.CommentCard.themeOf(fields.theme).name + "）";
    $("lightbox-nav").hidden = !inSelected || state.selected.length <= 1;
    if (inSelected) {
      $("lightbox-counter").textContent = (idx + 1) + " / " + state.selected.length;
      $("btn-lb-prev").disabled = idx <= 0;
      $("btn-lb-next").disabled = idx >= state.selected.length - 1;
    }
    $("btn-lb-edit").textContent = inSelected ? "精修这张" : "以此写一张";
    $("btn-lb-download").textContent = browserPreview ? "下载高清 PNG" : "保存到相册";
    $("btn-lb-download").disabled = !browserPreview && !canSavePhotos();
    $("lightbox-overlay").hidden = false;
  }

  /* ================== 事件绑定 ================== */

  function bindEvents() {
    // 桌面尺寸切换与重置
    document.querySelectorAll(".shell-btn[data-size]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll(".shell-btn[data-size]").forEach(function (b) { b.classList.remove("is-on"); });
        btn.classList.add("is-on");
        $("app-frame").classList.toggle("size-375", btn.dataset.size === "375");
      });
    });

    $("btn-reset-all").addEventListener("click", function () {
      state.selected = [];
      state.savedCards = new Map();
      state.common = Object.assign({}, DEFAULT_COMMON);
      state.customCounter = 1;
      state.stageFocusId = null;
      state.stageCollapsed = false;
      state.commonExpanded = false;
      state.query = "";
      state.grade = "";
      state.performance = "";
      state.trait = "";
      state.limit = 30;
      state.expandedIds.clear();
      $("search-input").value = "";
      renderTemplateRail($("home-template-rail"), "home", state.common.theme);
      renderFilterControls();
      renderLibraryList();
      renderStage(true);
      syncDock(false);
      persistState();
      showToast("已重置为初始状态");
    });

    // 顶部自己写
    $("btn-new-custom").addEventListener("click", function () { openEditor(null); });

    // 舞台折叠与展开
    $("btn-collapse-stage").addEventListener("click", function () {
      state.stageCollapsed = true;
      renderStage(false);
    });
    $("btn-expand-stage").addEventListener("click", function () {
      state.stageCollapsed = false;
      renderStage(false);
    });
    $("btn-mini-expand").addEventListener("click", function () {
      state.stageCollapsed = false;
      renderStage(false);
    });
    $("mini-info-trigger").addEventListener("click", function () {
      state.stageCollapsed = false;
      state.commonExpanded = true;
      renderStage(false);
    });

    // 舞台卡片操作：点击放大、左右切卡、精修
    $("stage-card-desk").addEventListener("click", function () { openLightbox(getActiveStageId()); });
    $("btn-stage-zoom").addEventListener("click", function () { openLightbox(getActiveStageId()); });
    $("btn-stage-edit").addEventListener("click", function () {
      const id = getActiveStageId();
      openEditor(id === "__example__" ? null : id);
    });
    $("btn-stage-prev").addEventListener("click", function () {
      const idx = state.selected.indexOf(getActiveStageId());
      if (idx > 0) {
        state.stageFocusId = state.selected[idx - 1];
        renderStage(true);
      }
    });
    $("btn-stage-next").addEventListener("click", function () {
      const idx = state.selected.indexOf(getActiveStageId());
      if (idx >= 0 && idx < state.selected.length - 1) {
        state.stageFocusId = state.selected[idx + 1];
        renderStage(true);
      }
    });

    // 舞台手势左右滑切卡
    let touchStartX = 0;
    $("stage-card-desk").addEventListener("touchstart", function (e) {
      if (e.touches.length === 1) touchStartX = e.touches[0].clientX;
    }, { passive: true });
    $("stage-card-desk").addEventListener("touchend", function (e) {
      if (!touchStartX || state.selected.length <= 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = 0;
      if (Math.abs(dx) < 36) return;
      const idx = state.selected.indexOf(getActiveStageId());
      if (dx < 0 && idx < state.selected.length - 1) {
        state.stageFocusId = state.selected[idx + 1];
        renderStage(true);
      } else if (dx > 0 && idx > 0) {
        state.stageFocusId = state.selected[idx - 1];
        renderStage(true);
      }
    });

    // 首页模板一键切换
    $("home-template-rail").addEventListener("click", function (e) {
      const btn = e.target.closest(".tpl-item[data-tpl]");
      if (!btn) return;
      state.common.theme = btn.dataset.tpl;
      updateTemplateRailActive($("home-template-rail"), state.common.theme);
      persistState();
      renderStage(true);
    });

    // 一键统一所有卡片模板
    $("btn-unify-theme").addEventListener("click", function () {
      state.selected.forEach(function (id) {
        const saved = state.savedCards.get(id);
        if (saved && saved.own && saved.own.theme) {
          delete saved.own.theme;
        }
      });
      persistState();
      renderStage(true);
      showToast("已将全部卡片统一为「" + window.CommentCard.themeOf(state.common.theme).name + "」");
    });

    // 共用印记原位展开/输入
    $("btn-toggle-common").addEventListener("click", function () {
      state.commonExpanded = !state.commonExpanded;
      syncCommonUI();
      if (state.commonExpanded) {
        setTimeout(function () { $("common-signature").focus(); }, 60);
      }
    });

    ["signature", "year", "school", "className"].forEach(function (key) {
      $("common-" + key).addEventListener("input", function (e) {
        state.common[key] = e.target.value;
        persistState();
        renderStage(false);
      });
    });

    document.querySelectorAll(".preset-pill[data-sig]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.common.signature = btn.dataset.sig;
        persistState();
        renderStage(true);
      });
    });

    // 搜索与筛选（全部原地即时生效）
    $("search-input").addEventListener("input", function (e) {
      state.query = e.target.value;
      state.limit = 30;
      renderFilterControls();
      renderLibraryList();
    });
    $("btn-clear-search").addEventListener("click", function () {
      state.query = "";
      $("search-input").value = "";
      state.limit = 30;
      renderFilterControls();
      renderLibraryList();
    });

    $("btn-grade-picker").addEventListener("click", function () {
      state.gradeOpen = !state.gradeOpen;
      renderFilterControls();
    });
    $("btn-grade-clear").addEventListener("click", function () {
      state.grade = "";
      state.gradeOpen = false;
      state.limit = 30;
      renderFilterControls();
      renderLibraryList();
    });
    $("grade-grid").addEventListener("click", function (e) {
      const btn = e.target.closest(".grade-cell[data-grade]");
      if (!btn) return;
      state.grade = state.grade === btn.dataset.grade ? "" : btn.dataset.grade;
      state.gradeOpen = false;
      state.limit = 30;
      renderFilterControls();
      renderLibraryList();
    });

    $("perf-chip-rail").addEventListener("click", function (e) {
      const btn = e.target.closest(".f-chip[data-perf]");
      if (!btn) return;
      state.performance = btn.dataset.perf;
      if (state.performance === "毕业寄语" || state.performance === "通用评语") {
        state.trait = "";
      }
      state.limit = 30;
      renderFilterControls();
      renderLibraryList();
    });

    $("trait-chip-rail").addEventListener("click", function (e) {
      const btn = e.target.closest(".f-chip[data-trait]");
      if (!btn) return;
      state.trait = btn.dataset.trait;
      state.limit = 30;
      renderFilterControls();
      renderLibraryList();
    });

    $("btn-reset-filters").addEventListener("click", function () {
      state.query = "";
      state.grade = "";
      state.performance = "";
      state.trait = "";
      state.gradeOpen = false;
      state.limit = 30;
      $("search-input").value = "";
      renderFilterControls();
      renderLibraryList();
    });

    // 评语列表事件委托
    $("library-list").addEventListener("click", function (e) {
      if (e.target.id === "btn-load-more") {
        state.limit += 30;
        renderLibraryList();
        return;
      }
      if (e.target.id === "btn-empty-reset") {
        $("btn-reset-filters").click();
        return;
      }
      if (e.target.id === "btn-empty-write") {
        openEditor(null);
        return;
      }
      const expandBtn = e.target.closest("[data-expand-id]");
      if (expandBtn) {
        e.stopPropagation();
        const id = expandBtn.dataset.expandId;
        if (state.expandedIds.has(id)) state.expandedIds.delete(id);
        else state.expandedIds.add(id);
        renderLibraryList();
        return;
      }
      const editBtn = e.target.closest("[data-edit-id]");
      if (editBtn) {
        e.stopPropagation();
        openEditor(editBtn.dataset.editId);
        return;
      }
      const cardEl = e.target.closest(".c-card[data-card-id]");
      if (cardEl) {
        toggleSelectCard(cardEl.dataset.cardId);
      }
    });

    // 滚动触底自动加载更多评语
    $("main-scroll").addEventListener("scroll", function () {
      const el = $("main-scroll");
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 240) {
        const total = getMatchingRows().length;
        if (state.limit < total) {
          state.limit += 30;
          renderLibraryList();
        }
      }
    }, { passive: true });

    // 底部操作坞：清空 + 撤销 / 卡包 / 导出
    function clearSelectionWithUndo() {
      if (!state.selected.length) return;
      state.clearedBackup = state.selected.slice();
      state.selected = [];
      state.stageFocusId = null;
      persistState();
      renderLibraryList();
      renderStage(false);
      syncDock(false);
      if (!$("bag-overlay").hidden) renderBagList();
      showToast("已清空 " + state.clearedBackup.length + " 张已选卡片", { undo: true });
    }

    $("btn-dock-clear").addEventListener("click", clearSelectionWithUndo);
    $("btn-bag-clear").addEventListener("click", clearSelectionWithUndo);

    $("btn-toast-undo").addEventListener("click", function () {
      if (!state.clearedBackup || !state.clearedBackup.length) return;
      state.selected = state.clearedBackup.slice();
      state.stageFocusId = state.selected[state.selected.length - 1];
      state.clearedBackup = null;
      persistState();
      renderLibraryList();
      renderStage(true);
      syncDock(true);
      if (!$("bag-overlay").hidden) renderBagList();
      showToast("已恢复所选卡片");
    });

    $("btn-dock-bag").addEventListener("click", openBag);
    $("btn-dock-export").addEventListener("click", openExportCenter);

    // 通用关闭抽屉
    document.querySelectorAll("[data-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.dataset.close;
        $(target + "-overlay").hidden = true;
        if (target === "editor") state.editor = null;
        if (target === "export") revokeExportUrls();
      });
    });

    ["editor", "bag", "export"].forEach(function (name) {
      $(name + "-overlay").addEventListener("click", function (e) {
        if (e.target === $(name + "-overlay")) {
          $(name + "-overlay").hidden = true;
          if (name === "editor") state.editor = null;
          if (name === "export") revokeExportUrls();
        }
      });
    });

    // 单张精修抽屉事件
    $("editor-template-rail").addEventListener("click", function (e) {
      const btn = e.target.closest(".tpl-item[data-tpl]");
      if (!btn || !state.editor) return;
      state.editor.theme = btn.dataset.tpl;
      updateTemplateRailActive($("editor-template-rail"), state.editor.theme);
      refreshEditorLivePreview();
    });

    $("edit-name").addEventListener("input", function (e) {
      if (!state.editor) return;
      state.editor.name = e.target.value;
      if (!state.editor.bodyTouched && !state.editor.isNew) {
        state.editor.body = resolveBody(state.editor.base.text, state.editor.name);
        $("edit-body").value = state.editor.body;
      }
      refreshEditorLivePreview();
    });

    $("edit-title").addEventListener("input", function (e) {
      if (!state.editor) return;
      state.editor.title = e.target.value;
      renderTitlePresets();
      refreshEditorLivePreview();
    });

    $("title-presets").addEventListener("click", function (e) {
      const btn = e.target.closest(".word-chip[data-word]");
      if (!btn || !state.editor) return;
      state.editor.title = btn.dataset.word;
      $("edit-title").value = state.editor.title;
      renderTitlePresets();
      refreshEditorLivePreview();
    });

    $("edit-body").addEventListener("input", function (e) {
      if (!state.editor) return;
      state.editor.body = e.target.value;
      state.editor.bodyTouched = true;
      refreshEditorLivePreview();
    });

    $("btn-restore-body").addEventListener("click", function () {
      if (!state.editor || state.editor.isNew) return;
      state.editor.bodyTouched = false;
      state.editor.body = resolveBody(state.editor.base.text, state.editor.name);
      $("edit-body").value = state.editor.body;
      refreshEditorLivePreview();
    });

    $("btn-save-editor").addEventListener("click", function () { commitEditor(false); });

    $("btn-editor-prev").addEventListener("click", function () {
      if (!state.editor) return;
      const idx = state.selected.indexOf(state.editor.id);
      if (idx > 0 && commitEditor(true)) openEditor(state.selected[idx - 1]);
    });
    $("btn-editor-next").addEventListener("click", function () {
      if (!state.editor) return;
      const idx = state.selected.indexOf(state.editor.id);
      if (idx >= 0 && idx < state.selected.length - 1 && commitEditor(true)) openEditor(state.selected[idx + 1]);
    });

    // 卡包与批量填姓名事件
    $("btn-toggle-batch-names").addEventListener("click", function () {
      const panel = $("batch-names-panel");
      panel.hidden = !panel.hidden;
      $("btn-toggle-batch-names").classList.toggle("is-on", !panel.hidden);
      if (!panel.hidden) {
        updateBatchNamesPreview();
        $("batch-names-input").focus();
      }
    });

    $("batch-names-input").addEventListener("input", updateBatchNamesPreview);

    $("btn-apply-batch-names").addEventListener("click", function () {
      const names = parseBatchNames($("batch-names-input").value);
      const count = Math.min(names.length, state.selected.length);
      if (!count) return;
      for (let i = 0; i < count; i++) {
        const id = state.selected[i];
        const base = getCardRecord(id);
        const own = Object.assign({}, base.own, { name: names[i] });
        state.savedCards.set(id, Object.assign({}, base, { own: own }));
      }
      persistState();
      $("batch-names-panel").hidden = true;
      $("btn-toggle-batch-names").classList.remove("is-on");
      renderBagList();
      renderStage(true);
      renderLibraryList();
      showToast("已为前 " + count + " 张卡片自动填入学生姓名");
    });

    $("btn-clear-all-names").addEventListener("click", function () {
      state.selected.forEach(function (id) {
        const saved = state.savedCards.get(id);
        if (saved && saved.own && saved.own.name) {
          delete saved.own.name;
        }
      });
      persistState();
      renderBagList();
      renderStage(false);
      renderLibraryList();
      showToast("已清空全部学生姓名，恢复通用版");
    });

    $("bag-list").addEventListener("input", function (e) {
      const input = e.target.closest("input[data-inline-name]");
      if (!input) return;
      applyCardInlineName(input.dataset.inlineName, input.value);
    });

    $("bag-list").addEventListener("keydown", function (e) {
      const input = e.target.closest("input[data-inline-name]");
      if (!input || e.key !== "Enter") return;
      e.preventDefault();
      const all = Array.from($("bag-list").querySelectorAll("input[data-inline-name]"));
      const next = all[all.indexOf(input) + 1];
      if (next) next.focus();
      else input.blur();
    });

    $("bag-list").addEventListener("click", function (e) {
      const zoom = e.target.closest("[data-bag-zoom]");
      if (zoom) { openLightbox(zoom.dataset.bagZoom); return; }

      const edit = e.target.closest("[data-bag-edit]");
      if (edit) { openEditor(edit.dataset.bagEdit); return; }

      const rem = e.target.closest("[data-bag-remove]");
      if (rem) {
        toggleSelectCard(rem.dataset.bagRemove);
        renderBagList();
        return;
      }

      const move = e.target.closest("[data-bag-move]");
      if (move && !move.disabled) {
        const parts = move.dataset.bagMove.split(",").map(Number);
        const i = parts[0], dir = parts[1];
        const j = i + dir;
        if (j >= 0 && j < state.selected.length) {
          const tmp = state.selected[i];
          state.selected[i] = state.selected[j];
          state.selected[j] = tmp;
          persistState();
          renderBagList();
          renderLibraryList();
          renderStage(false);
        }
      }
    });

    $("btn-bag-export").addEventListener("click", function () {
      $("bag-overlay").hidden = true;
      openExportCenter();
    });

    // 导出中心事件
    document.querySelectorAll(".export-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (state.exportState.tab === btn.dataset.exportTab) return;
        state.exportState.tab = btn.dataset.exportTab;
        syncExportTabUI();
        runExportGeneration();
      });
    });

    document.querySelectorAll(".a4-opt").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const val = Number(btn.dataset.a4Per);
        if (state.exportState.a4PerPage === val) return;
        state.exportState.a4PerPage = val;
        syncExportTabUI();
        runExportGeneration();
      });
    });

    $("a4-crop-marks").addEventListener("change", function (e) {
      state.exportState.a4CropMarks = e.target.checked;
      runExportGeneration();
    });

    $("export-body").addEventListener("click", function (e) {
      const dlSingle = e.target.closest("[data-dl-single]");
      if (dlSingle) {
        const item = state.exportState.singleItems[Number(dlSingle.dataset.dlSingle)];
        saveOneImage(item);
        return;
      }
      const dlA4 = e.target.closest("[data-dl-a4]");
      if (dlA4) {
        const item = state.exportState.a4Sheets[Number(dlA4.dataset.dlA4)];
        saveOneImage(item);
        return;
      }
      const fixBtn = e.target.closest("[data-export-fix]");
      if (fixBtn) {
        $("export-overlay").hidden = true;
        revokeExportUrls();
        openEditor(fixBtn.dataset.exportFix);
        return;
      }
      const zoomImg = e.target.closest("[data-export-zoom]");
      if (zoomImg) {
        openLightbox(zoomImg.dataset.exportZoom);
      }
    });

    $("export-footer").addEventListener("click", function (e) {
      if (e.target.id === "btn-dl-all-single") {
        downloadItemsAsZip(state.exportState.singleItems, "期末评语卡-" + state.exportState.singleItems.length + "张.zip");
      } else if (e.target.id === "btn-dl-all-a4") {
        downloadItemsAsZip(state.exportState.a4Sheets, "期末评语卡-A4打印-" + state.exportState.a4Sheets.length + "页.zip");
      } else if (e.target.id === "btn-xhs-save-all") {
        saveBlobsToXhsAlbum(state.exportState.singleItems);
      } else if (e.target.id === "btn-xhs-save-a4") {
        saveBlobsToXhsAlbum(state.exportState.a4Sheets);
      } else if (e.target.dataset.close === "export") {
        $("export-overlay").hidden = true;
        revokeExportUrls();
      }
    });

    // 全屏高清看图灯箱事件
    $("btn-close-lightbox").addEventListener("click", function () { $("lightbox-overlay").hidden = true; });
    $("btn-lb-prev").addEventListener("click", function () {
      const idx = state.selected.indexOf(state.lightboxId);
      if (idx > 0) openLightbox(state.selected[idx - 1]);
    });
    $("btn-lb-next").addEventListener("click", function () {
      const idx = state.selected.indexOf(state.lightboxId);
      if (idx >= 0 && idx < state.selected.length - 1) openLightbox(state.selected[idx + 1]);
    });
    $("btn-lb-edit").addEventListener("click", function () {
      const id = state.lightboxId;
      $("lightbox-overlay").hidden = true;
      openEditor(id === "__example__" ? null : id);
    });
    $("btn-lb-download").addEventListener("click", function () {
      const cv = $("lightbox-canvas");
      const id = state.lightboxId || "__example__";
      const idx = Math.max(0, state.selected.indexOf(id));
      cv.toBlob(function (blob) {
        if (blob) {
          saveOneImage({ blob: blob, filename: id === "__example__" ? "期末评语卡-示例.png" : exportFileLabel(id, idx) });
        }
      }, "image/png");
    });

    // ESC 快捷键关闭弹层
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (!$("lightbox-overlay").hidden) { $("lightbox-overlay").hidden = true; return; }
      if (!$("editor-overlay").hidden) { $("editor-overlay").hidden = true; state.editor = null; return; }
      if (!$("export-overlay").hidden) { $("export-overlay").hidden = true; revokeExportUrls(); return; }
      if (!$("bag-overlay").hidden) { $("bag-overlay").hidden = true; return; }
      if (state.gradeOpen) { state.gradeOpen = false; renderFilterControls(); }
    });
  }

  /* ================== 数据引导与初始化 ================== */

  async function loadCommentRows() {
    if (Array.isArray(window.COMMENT_ROWS) && window.COMMENT_ROWS.length) {
      const rows = window.COMMENT_ROWS;
      window.COMMENT_ROWS = null;
      return rows;
    }
    if (browserPreview) return browserPreview.loadRows();
    throw new Error("未找到评语库数据");
  }

  async function boot() {
    try {
      if (!browserPreview) {
        document.documentElement.classList.add("minitool");
        const options = window.xhs && window.xhs.launchOptions;
        if (options && options.miniToolEnv) applyWindowInfo(options.miniToolEnv.windowInfo);
      }
      const rawRows = await loadCommentRows();
      const parsed = rawRows.map(function (row) {
        const id = String(row[0]);
        const stage = row[1];
        const grade = row[2];
        const performance = row[3];
        const trait = row[4];
        const body = row[5];
        let category = "term";
        let grades = [grade];
        if (performance === "毕业寄语") {
          category = "graduation";
          grades = [grade.replace(/^(小学|初中)/, "")];
        } else if (performance === "通用评语") {
          category = "general";
          grades = GENERAL_GRADES[grade] || [grade];
        }
        const item = {
          id: id,
          stage: stage,
          grade: grade,
          performance: performance,
          trait: trait,
          body: body,
          category: category,
          grades: grades,
          searchable: [stage, grade, performance, trait, body].join(" ").toLowerCase(),
        };
        item.smartTitle = smartTitleFor(item);
        return item;
      });

      // 将精选各维度代表评语自然排在最前，首屏一眼看到丰富度
      const featured = [];
      const perfs = ["优秀", "进步明显", "稳定扎实", "待努力", "习惯养成"];
      perfs.forEach(function (perf) {
        ["综合全面", "语文突出", "数学突出"].forEach(function (trait) {
          const hit = parsed.find(function (r) { return r.grade === "三年级" && r.performance === perf && r.trait === trait; });
          if (hit) featured.push(hit);
        });
      });
      const featuredSet = new Set(featured.map(function (r) { return r.id; }));
      state.library = featured.concat(parsed.filter(function (r) { return !featuredSet.has(r.id); }));
      state.byId = new Map(parsed.map(function (r) { return [r.id, r]; }));

      if (!browserPreview) clientVersion = await getClientVersion();
      await restoreState();
      $("library-total-badge").textContent = parsed.length.toLocaleString("zh-CN") + " 条评语 · 8 套模板";

      renderTemplateRail($("home-template-rail"), "home", state.common.theme);
      renderFilterControls();
      renderLibraryList();
      renderStage(false);
      syncDock(false);
      bindEvents();
      if (!browserPreview) watchWindowLayout();
    } catch (err) {
      $("library-list").innerHTML =
        '<div class="empty-state"><h3>评语库加载失败</h3><p>请使用新版 Chrome / Edge 或在小红书 App 内打开。</p></div>';
      console.error(err);
    }
  }

  boot();
}());
