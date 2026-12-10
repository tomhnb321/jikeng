/* 显示层排版：下标、上标、矢跨比分数。不改题库原文。 */
(function () {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var SUPER_DIGIT = {
    "\u2070": "0",
    "\u00b9": "1",
    "\u00b2": "2",
    "\u00b3": "3",
    "\u2074": "4",
    "\u2075": "5",
    "\u2076": "6",
    "\u2077": "7",
    "\u2078": "8",
    "\u2079": "9",
    "\u207b": "-",
  };

  function supersToHtml(s) {
    return s.replace(/(\d+)?([\u2070\u00b9\u00b2\u00b3\u2074-\u2079\u207b]+)/g, function (m, digits, run) {
      var ascii = "";
      for (var i = 0; i < run.length; i++) ascii += SUPER_DIGIT[run[i]] || run[i];
      var sup = "<sup>" + ascii + "</sup>";
      if (!digits) return sup;
      return '<span class="nows">' + digits + sup + "</span>";
    });
  }

  function renderRich(raw) {
    var s = esc(raw);
    s = supersToHtml(s);
    s = s.replace(/([A-Za-z])_([A-Za-z0-9]+)/g, "$1<sub>$2</sub>");
    s = s.replace(/(^|[^A-Za-z0-9.])(\d+)\/(\d+)(?![A-Za-z0-9])/g, function (m, pre, a, b) {
      if (!((a === "1" && b === "8") || (a === "1" && b === "10"))) return m;
      return (
        pre +
        '<span class="frac" role="img" aria-label="' +
        a +
        "/" +
        b +
        '"><span class="num">' +
        a +
        '</span><span class="den">' +
        b +
        "</span></span>"
      );
    });
    return s;
  }

  globalThis.QuizRich = { esc: esc, renderRich: renderRich };
})();
