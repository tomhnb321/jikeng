/* 边坡与基坑工程刷题 */
(function () {
  "use strict";

  var STORAGE_KEY = "bianpo-jikeng-quiz-v1";
  var esc = QuizRich.esc;
  var renderRich = QuizRich.renderRich;
  var appEl = document.getElementById("app");
  var DATA = window.QUIZ_DATA || { meta: { sets: [] }, questions: [] };
  var QUESTIONS = DATA.questions || [];
  var BY_ID = {};

  var state = {
    view: "home",
    notice: "",
    filterSet: null,
    filterType: null,
    random: false,
    wrongOnly: false,
    order: [],
    index: 0,
    selected: [],
    submitted: false,
    lastResult: null,
    sheet: false,
  };

  var store = {
    answered: {},
    wrong: {},
    lastSession: null,
    autoCheck: false,
    theme: "system",
  };

  function indexQuestions() {
    BY_ID = {};
    for (var i = 0; i < QUESTIONS.length; i++) BY_ID[QUESTIONS[i].id] = QUESTIONS[i];
  }

  function loadStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      store.answered = s.answered || {};
      store.wrong = s.wrong || {};
      store.lastSession = s.lastSession || null;
      store.autoCheck = !!s.autoCheck;
      store.theme = s.theme || "system";
    } catch (e) {}
  }

  function saveStore() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          answered: store.answered,
          wrong: store.wrong,
          lastSession: store.lastSession,
          autoCheck: store.autoCheck,
          theme: store.theme,
        })
      );
    } catch (e) {}
  }

  function appearanceDark() {
    if (store.theme === "dark") return true;
    if (store.theme === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function applyTheme() {
    var root = document.documentElement;
    if (store.theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", store.theme);
    var meta = document.getElementById("theme-color");
    if (meta) meta.setAttribute("content", appearanceDark() ? "#0E0E0E" : "#F7F7F5");
  }

  function typeCount(type) {
    var n = 0;
    for (var i = 0; i < QUESTIONS.length; i++) if (QUESTIONS[i].type === type) n++;
    return n;
  }

  function setCount(setId) {
    var n = 0;
    for (var i = 0; i < QUESTIONS.length; i++) if (QUESTIONS[i].setId === setId) n++;
    return n;
  }

  function bankOk() {
    return QUESTIONS.length === 71 && typeCount("single") === 30 && typeCount("multi") === 31 && typeCount("judge") === 10;
  }

  function setMeta(id) {
    var sets = (DATA.meta && DATA.meta.sets) || [];
    for (var i = 0; i < sets.length; i++) if (sets[i].id === id) return sets[i];
    return { id: id, name: id, topic: "", detail: "" };
  }

  function typeName(type) {
    if (type === "single") return "单选题";
    if (type === "multi") return "多选题";
    if (type === "judge") return "判断题";
    return "全部";
  }

  function typeShort(type) {
    if (type === "single") return "单选";
    if (type === "multi") return "多选";
    return "判断";
  }

  function stats() {
    var ids = Object.keys(store.answered);
    var correct = 0;
    for (var i = 0; i < ids.length; i++) if (store.answered[ids[i]] && store.answered[ids[i]].correct) correct++;
    var answered = ids.length;
    var rate = answered ? Math.round((correct / answered) * 100) + "%" : "—";
    return {
      answered: answered,
      rate: rate,
      wrong: Object.keys(store.wrong).length,
      total: QUESTIONS.length,
    };
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function collect(opts) {
    var ids = [];
    for (var i = 0; i < QUESTIONS.length; i++) {
      var q = QUESTIONS[i];
      if (opts.setId && q.setId !== opts.setId) continue;
      if (opts.type && q.type !== opts.type) continue;
      if (opts.wrongOnly && !store.wrong[q.id]) continue;
      ids.push(q.id);
    }
    return ids;
  }

  function currentQ() {
    return BY_ID[state.order[state.index]] || null;
  }

  function optionByLetter(q, letter) {
    for (var i = 0; i < q.options.length; i++) if (q.options[i].letter === letter) return q.options[i];
    return null;
  }

  function judgeWord(text) {
    if (text === "Right") return "正确";
    if (text === "Wrong") return "错误";
    return "";
  }

  function optionHtml(q, opt) {
    if (q.type === "judge") {
      var word = judgeWord(opt.text);
      if (word) return esc(word);
    }
    return renderRich(opt.text);
  }

  function sameSet(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    return a.slice().sort().join("") === b.slice().sort().join("");
  }

  function sessionLabel() {
    var head;
    if (state.wrongOnly) head = "错题本";
    else if (state.filterSet) head = setMeta(state.filterSet).name;
    else if (state.filterType) head = typeName(state.filterType);
    else head = "全部";
    return head + " · " + (state.random ? "随机" : "顺序");
  }

  function persistSession() {
    store.lastSession = {
      filterSet: state.filterSet,
      filterType: state.filterType,
      random: !!state.random,
      wrongOnly: !!state.wrongOnly,
      order: state.order.slice(),
      index: state.index,
    };
    saveStore();
  }

  function startQuiz(opts) {
    var ids = collect(opts);
    if (opts.random) ids = shuffle(ids);
    if (!ids.length) {
      state.notice = opts.wrongOnly ? "错题本是空的。答错的题会记在这里。" : "这个范围里暂时没有题目。";
      state.view = "home";
      state.sheet = false;
      render();
      return;
    }
    state.notice = "";
    state.view = "quiz";
    state.filterSet = opts.setId || null;
    state.filterType = opts.type || null;
    state.random = !!opts.random;
    state.wrongOnly = !!opts.wrongOnly;
    state.order = ids;
    state.index = 0;
    state.selected = [];
    state.submitted = false;
    state.lastResult = null;
    state.sheet = false;
    if (opts.jumpId) {
      var at = ids.indexOf(opts.jumpId);
      if (at >= 0) state.index = at;
    }
    if (opts.jumpNo && opts.setId) {
      for (var i = 0; i < ids.length; i++) {
        var q = BY_ID[ids[i]];
        if (q && q.number === opts.jumpNo) {
          state.index = i;
          break;
        }
      }
    }
    persistSession();
    render();
    window.scrollTo(0, 0);
  }

  function resumeSession() {
    var s = store.lastSession;
    if (!s || !s.order || !s.order.length) return;
    var order = [];
    for (var i = 0; i < s.order.length; i++) if (BY_ID[s.order[i]]) order.push(s.order[i]);
    if (!order.length) {
      store.lastSession = null;
      saveStore();
      render();
      return;
    }
    state.view = "quiz";
    state.filterSet = s.filterSet || null;
    state.filterType = s.filterType || null;
    state.random = !!s.random;
    state.wrongOnly = !!s.wrongOnly;
    state.order = order;
    state.index = Math.min(s.index || 0, order.length - 1);
    state.selected = [];
    state.submitted = false;
    state.lastResult = null;
    state.sheet = false;
    state.notice = "";
    persistSession();
    render();
    window.scrollTo(0, 0);
  }

  function record(q, correct) {
    store.answered[q.id] = { correct: !!correct, pick: state.selected.slice(), at: Date.now() };
    if (correct) delete store.wrong[q.id];
    else store.wrong[q.id] = true;
    saveStore();
    persistSession();
  }

  function submit() {
    var q = currentQ();
    if (!q || state.submitted || !state.selected.length) return;
    var ok = sameSet(state.selected, q.answer);
    state.submitted = true;
    state.lastResult = { correct: ok };
    record(q, ok);
    render();
  }

  function toggleSelect(letter) {
    var q = currentQ();
    if (!q || state.submitted) return;
    if (q.type === "single" || q.type === "judge") {
      state.selected = [letter];
      if (store.autoCheck) {
        submit();
        return;
      }
      render();
      return;
    }
    var i = state.selected.indexOf(letter);
    if (i >= 0) state.selected.splice(i, 1);
    else state.selected.push(letter);
    state.selected.sort();
    render();
  }

  function go(delta) {
    var n = state.index + delta;
    if (n < 0 || n >= state.order.length) return;
    state.index = n;
    state.selected = [];
    state.submitted = false;
    state.lastResult = null;
    state.sheet = false;
    persistSession();
    render();
    window.scrollTo(0, 0);
  }

  function jump(index) {
    if (index < 0 || index >= state.order.length) return;
    state.index = index;
    state.selected = [];
    state.submitted = false;
    state.lastResult = null;
    state.sheet = false;
    persistSession();
    render();
    window.scrollTo(0, 0);
  }

  function goHome() {
    state.view = "home";
    state.sheet = false;
    render();
    window.scrollTo(0, 0);
  }

  function iconBack() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  }
  function iconSun() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  }
  function iconMoon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3a8 8 0 1 0 5 13 7 7 0 0 1-5-13z"/></svg>';
  }
  function markSvg() {
    return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 24h22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M6 24 L14 11 H27" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 11 V24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  }

  function miniButtons(ariaBase, attrs, disabled) {
    var dis = disabled ? " disabled" : "";
    return (
      '<div class="mini-row">' +
      '<button class="mini" type="button" data-act="start" data-random="0" aria-label="' +
      esc(ariaBase + "顺序练习") +
      '" ' +
      attrs +
      dis +
      ">顺序</button>" +
      '<button class="mini" type="button" data-act="start" data-random="1" aria-label="' +
      esc(ariaBase + "随机练习") +
      '" ' +
      attrs +
      dis +
      ">随机</button></div>"
    );
  }

  function renderHome() {
    var st = stats();
    var sets = (DATA.meta && DATA.meta.sets) || [];
    var resume = store.lastSession && store.lastSession.order && store.lastSession.order.length;
    var resumeIdx = 0;
    var resumeLen = 0;
    if (resume) {
      resumeLen = store.lastSession.order.length;
      resumeIdx = Math.min(store.lastSession.index || 0, resumeLen - 1);
    }
    var html = '<div class="page">';
    html += '<header class="topbar">';
    html += '<div class="mark">' + markSvg() + "</div>";
    html += '<div><h1 class="brand-title">边坡与基坑工程</h1>';
    html += '<div class="brand-sub">学习通客观题 · 共 ' + st.total + " 题</div></div>";
    html += '<div class="topbar-actions"><button class="icon-btn" type="button" data-act="theme" aria-label="切换外观">';
    html += appearanceDark() ? iconSun() : iconMoon();
    html += "</button></div></header>";

    if (!bankOk()) {
      html += '<div class="bank-error">题库题数和预期不一致。当前共 ' + QUESTIONS.length + " 题。</div>";
    }
    if (state.notice) html += '<div class="notice">' + esc(state.notice) + "</div>";

    html += '<div class="stats" data-total="' + st.total + '" data-single="' + typeCount("single") + '" data-multi="' + typeCount("multi") + '" data-judge="' + typeCount("judge") + '">';
    html += '<div class="stat"><div class="n">' + st.answered + '</div><div class="l">已作答</div></div>';
    html += '<div class="stat"><div class="n">' + esc(st.rate) + '</div><div class="l">正确率</div></div>';
    html += '<div class="stat"><div class="n" data-wrong="' + st.wrong + '">' + st.wrong + '</div><div class="l">错题</div></div>';
    html += "</div>";

    if (resume) {
      html +=
        '<button class="resume" type="button" data-act="resume"><div><div class="t">继续上次练习</div><div class="s">第 ' +
        (resumeIdx + 1) +
        " / " +
        resumeLen +
        ' 题</div></div><div class="arrow">→</div></button>';
    }

    html += '<section class="sec"><h2 class="sec-h">练习</h2><div class="mode-grid">';
    html +=
      '<button class="mode-card" type="button" data-act="start" data-random="0" aria-label="全部顺序练习"><div class="t">顺序刷完全部</div><div class="s">按作业2、作业4、作业5的原题序</div></button>';
    html +=
      '<button class="mode-card" type="button" data-act="start" data-random="1" aria-label="全部随机练习"><div class="t">随机打乱</div><div class="s">题序打乱，选项字母与作业一致</div></button>';
    html += "</div></section>";

    html += '<section class="sec"><h2 class="sec-h">错题本</h2><div class="block-card"><div class="block-top"><div><div class="t">做错的题</div></div><span class="count">' + st.wrong + "</span></div>";
    html += '<div class="s">' + (st.wrong ? "可以按原来的题序复习，也可以打乱再做一遍。" : "还没有错题。答错后会记在这里。") + "</div>";
    html += miniButtons("错题本", 'data-wrong="1"', st.wrong === 0);
    html += "</div></section>";

    html += '<section class="sec"><h2 class="sec-h">按题型</h2>';
    html += typeBlock("single", "单选题");
    html += typeBlock("multi", "多选题");
    html += typeBlock("judge", "判断题");
    html += "</section>";

    html += '<section class="sec"><h2 class="sec-h">按作业</h2>';
    for (var i = 0; i < sets.length; i++) {
      var meta = sets[i];
      var n = setCount(meta.id);
      html += '<div class="block-card" data-set-count="' + meta.id + ":" + n + '"><div class="block-top"><div class="t">' + esc(meta.name + " · " + meta.topic) + '</div><span class="count">' + n + "</span></div>";
      html += '<div class="s">' + esc(meta.detail) + "</div>";
      html += miniButtons(meta.name, 'data-set="' + esc(meta.id) + '"', n === 0);
      html += "</div>";
    }
    html += "</section>";

    html +=
      '<button class="toggle-card" type="button" data-act="toggle-auto" aria-pressed="' +
      (store.autoCheck ? "true" : "false") +
      '"><div><div class="t">单选和判断选完即判</div><div class="s">' +
      (store.autoCheck ? "已开启。多选题仍然要提交。" : "关闭时，选出选项后再点确定。") +
      "</div></div></button>";

    html += '<div class="foot"><button class="linkish" type="button" data-act="clear">清空本地进度</button></div>';
    html +=
      '<p class="fine-print">题库是作业2、作业4、作业5的客观题。简答和综述不在这里。<br>作答记录、正确率和错题本只保存在这台设备的浏览器里，不会上传。</p>';
    html += "</div>";
    appEl.innerHTML = html;
    document.body.classList.remove("sheet-open");
  }

  function typeBlock(type, label) {
    var n = typeCount(type);
    return (
      '<div class="block-card"><div class="block-top"><div class="t">' +
      esc(label) +
      '</div><span class="count">' +
      n +
      "</span></div>" +
      miniButtons(label, 'data-type="' + type + '"', n === 0) +
      "</div>"
    );
  }

  function answerBlock(q) {
    if (q.type === "judge") {
      var opt = optionByLetter(q, q.answer[0]);
      var word = opt ? judgeWord(opt.text) || opt.text : "";
      return '<div class="ans-k">正确答案：' + esc(word) + "</div>";
    }
    var html = '<div class="ans-k">正确答案：' + esc(q.answer.join("")) + "</div>";
    for (var i = 0; i < q.answer.length; i++) {
      var letter = q.answer[i];
      var item = optionByLetter(q, letter);
      html += '<div class="ans-item"><b>' + esc(letter) + "</b>" + (item ? renderRich(item.text) : "") + "</div>";
    }
    return html;
  }

  function pickLine(q) {
    if (q.type === "judge") {
      var opt = optionByLetter(q, state.selected[0]);
      var word = opt ? judgeWord(opt.text) || opt.text : state.selected.join("");
      return "你的选择：" + word;
    }
    return "你的选择：" + state.selected.slice().sort().join("");
  }

  function renderQuiz() {
    var q = currentQ();
    var total = state.order.length;
    var i = state.index;
    if (!q) {
      appEl.innerHTML = '<div class="page"><p class="empty">没有题目。</p></div>';
      return;
    }
    var meta = setMeta(q.setId);
    var st = stats();
    var pct = Math.round(((i + 1) / total) * 100);
    var html = '<div class="page page-quiz">';
    html += '<div class="q-nav">';
    html += '<button class="back" type="button" data-act="home" aria-label="返回">' + iconBack() + "</button>";
    html += '<div class="progress-wrap"><div class="progress-meta"><span>' + (i + 1) + " / " + total + "</span><span>" + esc(sessionLabel()) + " · 正确率 " + esc(st.rate) + "</span></div>";
    html += '<div class="progress-bar"><span style="width:' + pct + '%"></span></div></div>';
    html += '<button class="dir-btn" type="button" data-act="sheet" aria-label="打开题目目录">目录</button>';
    html += "</div>";

    html += '<div class="tags">';
    html += '<span class="tag fill">' + typeShort(q.type) + "</span>";
    html += '<span class="tag">' + esc(meta.name) + " · 第 " + q.number + " 题</span>";
    if (store.wrong[q.id] && !state.submitted) html += '<span class="tag bad">上次做错</span>';
    html += "</div>";

    html += '<h1 class="stem" data-qid="' + esc(q.id) + '">' + renderRich(q.stem) + "</h1>";
    if (q.type === "multi") html += '<p class="hint">多选题，选完再提交。少选或多选都算错。</p>';

    html += '<div class="opts" role="group" aria-label="选项">';
    for (var k = 0; k < q.options.length; k++) {
      var opt = q.options[k];
      var cls = "opt";
      var sel = state.selected.indexOf(opt.letter) >= 0;
      if (!state.submitted && sel) cls += " selected";
      if (state.submitted) {
        var isAns = q.answer.indexOf(opt.letter) >= 0;
        if (isAns) cls += " correct";
        else if (sel) cls += " wrong";
      }
      html +=
        '<button class="' +
        cls +
        '" type="button" data-act="opt" data-letter="' +
        esc(opt.letter) +
        '" aria-pressed="' +
        (sel ? "true" : "false") +
        '"' +
        (state.submitted ? " disabled" : "") +
        '><span class="letter' +
        (q.type === "multi" ? " box" : "") +
        '">' +
        esc(opt.letter) +
        '</span><span class="txt">' +
        optionHtml(q, opt) +
        "</span></button>";
    }
    html += "</div>";

    if (state.submitted && state.lastResult) {
      var ok = state.lastResult.correct;
      html += '<div class="feedback ' + (ok ? "ok" : "bad") + '" data-result="' + (ok ? "ok" : "bad") + '">';
      html += '<div class="h">' + (ok ? "回答正确" : "回答错误") + "</div>";
      if (!ok) html += '<div class="pick">' + esc(pickLine(q)) + "</div>";
      html += answerBlock(q);
      html += '<div class="explain"><div class="explain-h">解析</div><div class="explain-b">' + renderRich(q.analysis) + "</div></div>";
      html += "</div>";
    }

    html += '<div class="actions"><div class="actions-inner">';
    if (i > 0) html += '<button class="btn btn-ghost" type="button" data-act="prev">上一题</button>';
    if (!state.submitted) {
      var label = q.type === "multi" ? "提交" : "确定";
      html +=
        '<button class="btn btn-primary" type="button" data-act="submit"' +
        (state.selected.length ? "" : " disabled") +
        ">" +
        label +
        "</button>";
    } else if (i < total - 1) {
      html += '<button class="btn btn-primary" type="button" data-act="next">下一题</button>';
    } else {
      html += '<button class="btn btn-primary" type="button" data-act="home">完成，返回</button>';
    }
    html += "</div></div></div>";

    if (state.sheet) html += renderSheet();
    appEl.innerHTML = html;
    document.body.classList.toggle("sheet-open", state.sheet);
    if (state.sheet) {
      var cur = appEl.querySelector(".cell.current");
      if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" });
    }
  }

  function renderSheet() {
    var html = '<div class="sheet"><button class="sheet-backdrop" type="button" data-act="close-sheet" aria-label="关闭目录"></button><div class="sheet-card" role="dialog" aria-label="题目目录">';
    html += '<div class="sheet-handle"></div><div class="sheet-head"><h2>题目目录</h2><button class="sheet-close" type="button" data-act="close-sheet">关闭</button></div>';
    html += '<div class="legend"><span><i class="ok"></i>答对</span><span><i class="bad"></i>答错</span><span><i class="yet"></i>未做</span></div><div class="qgrid">';
    for (var i = 0; i < state.order.length; i++) {
      var id = state.order[i];
      var q = BY_ID[id];
      var rec = store.answered[id];
      var cls = "cell";
      if (rec && rec.correct) cls += " ok";
      else if (rec && !rec.correct) cls += " bad";
      if (i === state.index) cls += " current";
      var label = q ? setMeta(q.setId).name + "第" + q.number + "题" : id;
      html +=
        '<button class="' +
        cls +
        '" type="button" data-act="jump" data-index="' +
        i +
        '" data-qid="' +
        esc(id) +
        '" aria-label="' +
        esc(label) +
        '">' +
        (i + 1) +
        "</button>";
    }
    html += "</div></div></div>";
    return html;
  }

  function render() {
    if (state.view === "quiz") renderQuiz();
    else renderHome();
  }

  function onClick(e) {
    var t = e.target.closest("[data-act]");
    if (!t || !appEl.contains(t)) return;
    var act = t.getAttribute("data-act");
    if (act === "theme") {
      store.theme = appearanceDark() ? "light" : "dark";
      applyTheme();
      saveStore();
      render();
      return;
    }
    if (act === "start") {
      startQuiz({
        setId: t.getAttribute("data-set"),
        type: t.getAttribute("data-type"),
        random: t.getAttribute("data-random") === "1",
        wrongOnly: t.getAttribute("data-wrong") === "1",
      });
      return;
    }
    if (act === "resume") return resumeSession();
    if (act === "toggle-auto") {
      store.autoCheck = !store.autoCheck;
      saveStore();
      render();
      return;
    }
    if (act === "clear") {
      if (confirm("确定清空这台设备上的作答记录、正确率和错题本？题目不会被删除。")) {
        store.answered = {};
        store.wrong = {};
        store.lastSession = null;
        state.notice = "";
        saveStore();
        render();
      }
      return;
    }
    if (act === "home") return goHome();
    if (act === "opt") return toggleSelect(t.getAttribute("data-letter"));
    if (act === "submit") return submit();
    if (act === "next") return go(1);
    if (act === "prev") return go(-1);
    if (act === "sheet") {
      state.sheet = true;
      render();
      return;
    }
    if (act === "close-sheet") {
      state.sheet = false;
      render();
      return;
    }
    if (act === "jump") return jump(parseInt(t.getAttribute("data-index"), 10));
  }

  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (state.sheet) {
      if (e.key === "Escape") {
        state.sheet = false;
        render();
      }
      return;
    }
    if (state.view !== "quiz") return;
    var q = currentQ();
    if (!q) return;
    if (e.key === "Enter") {
      if (!state.submitted) submit();
      else if (state.index < state.order.length - 1) go(1);
      else goHome();
      return;
    }
    if (e.key === "ArrowLeft") {
      go(-1);
      return;
    }
    if (e.key === "ArrowRight" && state.submitted) {
      if (state.index < state.order.length - 1) go(1);
      else goHome();
      return;
    }
    if (state.submitted) return;
    var letter = String(e.key || "").toUpperCase();
    if (optionByLetter(q, letter)) toggleSelect(letter);
  }

  function bootFromQuery() {
    var params = new URLSearchParams(location.search);
    var qid = params.get("qid");
    var setId = params.get("set");
    var type = params.get("type");
    var quiz = params.get("quiz");
    var no = parseInt(params.get("no") || "", 10);
    if (qid && BY_ID[qid]) {
      var q = BY_ID[qid];
      startQuiz({ setId: q.setId, jumpNo: q.number });
      return true;
    }
    if (setId) {
      startQuiz({ setId: setId, jumpNo: no || null });
      return true;
    }
    if (type === "single" || type === "multi" || type === "judge") {
      startQuiz({ type: type });
      return true;
    }
    if (quiz === "random") {
      startQuiz({ random: true });
      return true;
    }
    if (quiz === "all") {
      startQuiz({});
      return true;
    }
    return false;
  }

  indexQuestions();
  loadStore();
  applyTheme();
  appEl.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
    if (store.theme === "system") {
      applyTheme();
      render();
    }
  });
  if (!bootFromQuery()) render();
})();
