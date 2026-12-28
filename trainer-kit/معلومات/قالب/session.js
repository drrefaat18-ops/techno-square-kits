// صفحة الحصة: بترسم الخطة والشرايح والدليل وشرايح الأهالي، وبتفحصهم. الملف ده ثابت، المساعد مش بيغيّره.
// It reads two files beside the page: LIST (the content list) and SESSION (what the assistant writes).
(function () {
  "use strict";
  // what the assistant wrote, tidied: spaces trimmed, empty lines and empty entries dropped
  function clean(x) {
    if (typeof x === "string") return x.trim();
    if (Array.isArray(x)) return x.map(clean).filter(function (y) { return y != null && y !== "" && !(typeof y === "object" && !Object.keys(y).length); });
    if (x && typeof x === "object") { var o = {}; Object.keys(x).forEach(function (k) { var y = clean(x[k]); if (y != null && y !== "" && !(Array.isArray(y) && !y.length)) o[k] = y; }); return o; }
    return x;
  }
  var LIST = clean(window.LIST), S = clean(window.SESSION);
  var here = document.currentScript.src.replace(/[^/]*$/, "");
  var TATA = { welcome: 1, idea: 1, think: 1, success: 1, tea: 1 };
  var TYPES = { cover: 1, idea: 1, make: 1, talk: 1, bug: 1 };
  var LIMIT = { title: 8, sub: 20, still: 15, bugs: 3 };
  var DARK = { cover: 1, talk: 1 };
  var LATIN = /^[A-Za-z][^\u0600-\u06FF]*$/;      // a block name as the program spells it
  var app = document.createElement("main");
  document.body.appendChild(app);

  // the mark after an English word's full stop or colon keeps the next English word from joining it in an Arabic line
  function esc(t) { t = String(t == null ? "" : t); if (/[\u0621-\u064A]/.test(t)) t = t.replace(/ · /g, "\u200F · \u200F"); return t.replace(/([A-Za-z0-9\])])([.:!?])(?=\s)/g, "$1$2\u200F").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function arr(x) { return Array.isArray(x) ? x : x == null || x === "" ? [] : [x]; }
  function words(t) { return (String(t || "").match(/[\p{L}\p{N}]+/gu) || []).length; }
  function each(list, f) { return arr(list).map(f).join(""); }

  function broken(what) {
    app.innerHTML = '<div class="broken"><h1>الصفحة مش عارفة تقرا الحصة</h1><p>' + esc(what) + "</p><p>ارجع للمساعد وانسخله السطر ده:</p><p><b>الصفحة مش بتفتح، راجع ملف الحصة وصلّحه</b></p></div>";
    document.body.dataset.check = "broken";
  }
  // the assistant saves while the page is open: look again every few seconds and redraw by itself
  var shown = JSON.stringify([window.LIST, window.SESSION]), looking = false, misses = 0;
  var files = Array.prototype.map.call(document.scripts, function (s) { return s.getAttribute("src") || ""; }).filter(function (n) { return n && n.indexOf("/") < 0; });   // this page's own list and session, whatever the version
  function look() {
    if (looking || document.hidden) return;
    looking = true;
    var keep = [window.LIST, window.SESSION], left = files.length, end = function () {
      if (--left) return;
      var now = JSON.stringify([window.LIST, window.SESSION]), good = window.LIST && window.SESSION;
      looking = false;
      if (good && (now !== shown || misses > 1)) { location.reload(); return; }
      misses = good ? 0 : misses + 1;
      if (misses === 2) { stop(); broken("آخر تعديل في الملف فيه غلطة."); }          // once can be a file half saved
      window.LIST = keep[0]; window.SESSION = keep[1];
    };
    window.LIST = window.SESSION = null;
    files.forEach(function (n) {
      var s = document.createElement("script"); s.src = n + "?" + Date.now();
      s.onload = s.onerror = function () { s.remove(); end(); };
      document.head.appendChild(s);
    });
  }
  setInterval(look, 5000);
  window.addEventListener("focus", look);
  window.addEventListener("error", function (e) { if (e.message && !looking) broken("في حاجة مكتوبة غلط في ملف الحصة: " + e.message); });
  if (!LIST || !arr(LIST.items).length) { broken("ملف قايمة المحتوى مش موجود أو فيه غلطة."); return; }
  if (!S || !arr(S.slides).length) { broken("ملف الحصة مش موجود أو فيه غلطة."); return; }

  var slides = arr(S.slides), items = arr(LIST.items), folder = "";
  try { folder = decodeURIComponent(location.pathname).replace(/[^/]*$/, ""); } catch (e) { folder = location.pathname; }

  // ---------- pictures: a file named in SESSION, or one the trainer pasted (kept in this browser) ----------
  var db = null, picked = null, at = -1;
  function store(mode, f) { if (!db) return; try { f(db.transaction("p", mode).objectStore("p")); } catch (e) { db = null; } }
  function openDb(done) {
    var r;
    try { r = indexedDB.open("ts-session-pictures", 1); } catch (e) { done(); return; }
    r.onupgradeneeded = function () { r.result.createObjectStore("p"); };
    r.onsuccess = function () { db = r.result; done(); };
    r.onerror = function () { done(); };
  }

  // ---------- drawing ----------
  function pic(p, last) {
    if (p.icon) return '<div class="card"><div class="icon">' + esc(p.icon) + "</div><div>" + esc(p.text) + "</div></div>";
    return '<figure class="' + (p.art ? "art" : "win") + (last ? " result" : "") + '" data-name="' + esc(p.name) + '" data-file="' + esc(p.file) + '" tabindex="0"><div class="need"><b>صورة ناقصة</b><span>' + esc(p.name) + "</span><small>افتح «الصور» من فوق</small></div></figure>";
  }
  function slide(s, i) {
    var ps = arr(s.pics), row = ps.map(function (p, k) {
      return (k && s.flow ? '<div class="arrow"></div>' : "") + pic(p, s.flow && k === ps.length - 1);
    }).join("");
    var pose = TATA[s.tata] ? s.tata : s.type === "bug" ? "think" : "";
    var tata = pose ? '<div class="tata">' + (s.type === "bug" ? '<div class="bubble">' + esc(s.ask) + "</div>" : "") + '<img src="' + here + "tata-" + pose + '.png" alt=""></div>' : "";
    return '<section class="slide ' + (DARK[s.type] ? "dark" : "") + " t-" + esc(s.type) + '" data-n="' + (i + 1) + '"><span class="num">' + ("0" + (i + 1)).slice(-2) + '</span><img class="logo" src="' + here + (DARK[s.type] ? "logo-white.png" : "logo.png") + '" alt=""><h1>' + esc(s.title) + "</h1><h2>" + esc(s.type === "bug" ? s.sees : s.sub) + '</h2><div class="body">' + tata + '<div class="row">' + row + "</div></div></section>";
  }
  function viewPlan() {
    var t = 0;
    return '<div class="paper wide"><h1>' + esc(S.course) + " · خطة الحصة " + esc(S.number) + '</h1><p class="lead">' + esc(S.minutes) + " دقيقة، " + slides.length + ' شريحة. المصدر: ' + esc(LIST.source) + '</p><table><tr><th>من</th><th>دقايق</th><th>الجزء</th><th>الشريحة</th><th>الأطفال بيعملوا إيه</th><th>من القايمة</th></tr>' +
      slides.map(function (s, i) {
        var from = t; t += Number(s.min) || 0;
        var cov = arr(s.covers).map(function (id) { var it = items.filter(function (x) { return x.id === id; })[0]; return it ? it.name : id; }).join("، ");
        return "<tr><td class=n>" + from + "</td><td class=n>" + esc(s.min) + "</td><td>" + esc(s.part) + "</td><td>" + (i + 1) + ". " + esc(s.title) + "</td><td>" + esc(s.kids) + "</td><td>" + (cov ? esc(cov) : s.recall === true ? "مراجعة" : s.mine === true ? "من عندي" : "") + "</td></tr>";
      }).join("") + "</table></div>";
  }
  function parts() {
    var out = [];
    slides.forEach(function (s) {
      var last = out[out.length - 1];
      if (last && last.name === s.part) last.min += Number(s.min) || 0; else out.push({ name: s.part, min: Number(s.min) || 0 });
    });
    return out;
  }
  function viewGuide() {
    var g = S.guide;
    if (!g) return '<div class="paper"><h1>الدليل لسه ماتعملش</h1><p>اكتب للمساعد: اعملي دليل المدرب وشرايح الأهالي</p></div>';
    var pr = arr(g.problems), rows = "";
    for (var i = 0; i < pr.length; i += 2) rows += "<tr><td>" + esc(pr[i].see) + "</td><td>" + esc(pr[i].act) + "</td><td>" + esc((pr[i + 1] || {}).see) + "</td><td>" + esc((pr[i + 1] || {}).act) + "</td></tr>";
    return '<div class="paper guide"><header><div><small>دليل المدرب · الحصة ' + esc(S.number) + " · " + esc(S.minutes) + " دقيقة" + (S.age ? " · " + esc(S.age) : "") + "</small><h1>" + esc(S.course) + ": " + esc(g.title) + '</h1></div><img src="' + here + 'logo-white.png" alt=""></header>' +
      each(g.goal, function (p) { return "<p>" + esc(p) + "</p>"; }) +
      "<h2>قبل الحصة</h2>" + each(g.before, function (p) { return "<p>" + esc(p) + "</p>"; }) +
      '<div class="cols"><div><h2>سير الحصة</h2><table><tr><th>الجزء</th><th>دقايق</th></tr>' + parts().map(function (p) { return "<tr><td>" + esc(p.name) + "</td><td class=n>" + p.min + "</td></tr>"; }).join("") + "</table></div><div>" +
      (arr(g.unplugged).length ? "<h2>الأنشطة من غير جهاز</h2><p>" + each(g.unplugged, function (u) { return "<b>" + esc(u.name) + ":</b> " + esc(u.how) + " "; }) + "</p>" : "") +
      each(g.notes, function (n) { return "<h2>" + esc(n.name) + "</h2><p>" + esc(n.text) + "</p>"; }) +
      "<h2>أسئلة وإجابتها المتوقعة</h2><p>" + each(g.questions, function (q) { return "<b>" + esc(q.q) + "</b> " + esc(q.a) + " "; }) + "</p></div></div>" +
      (arr(g.bugs).length ? "<h2>الأخطاء المقصودة</h2><table><tr><th></th><th>اللي مبني غلط</th><th>اللي الطفل بيشوفه</th><th>الحل</th></tr>" + arr(g.bugs).map(function (b, i) { return "<tr><td class=n>" + (i + 1) + "</td><td>" + esc(b.built) + "</td><td>" + esc(b.sees) + "</td><td>" + esc(b.fix) + "</td></tr>"; }).join("") + "</table>" + (g.routine ? "<p>" + esc(g.routine) + "</p>" : "") : "") +
      "<h2>مشكلة وتصرّف</h2><table><tr><th>المشكلة</th><th>التصرّف</th><th>المشكلة</th><th>التصرّف</th></tr>" + rows + "</table>" +
      '<div class="end"><b>في آخر الحصة شوف كل طفل:</b> ' + each(g.end, function (e) { return "☐ " + esc(e) + " "; }) + "<br>" + esc(g.after) + "</div></div>";
  }
  function viewParents() {
    var p = S.parents;
    if (!p) return '<div class="paper"><h1>شرايح الأهالي لسه ماتعملتش</h1><p>اكتب للمساعد: اعملي دليل المدرب وشرايح الأهالي</p></div>';
    return [p.learned, p.ask, p.home].map(function (x, i) {
      x = x || {};
      return '<section class="slide parent" data-n="أهالي ' + (i + 1) + '"><img class="logo" src="' + here + 'logo.png" alt=""><h1>' + esc(x.title) + "</h1><h2>" + esc(x.sub) + '</h2><div class="body two"><ul>' + each(x.points, function (t) { return "<li>" + esc(t) + "</li>"; }) + '</ul><div class="row">' + each(x.pics, function (q) { return pic(q); }) + "</div></div></section>";
    }).join("");
  }

  // ---------- the check: counted here, never by the assistant ----------
  function check(view) {
    var red = [], todo = [], info = [], at = function (i) { return "شريحة " + (i + 1) + ": "; };
    var first = {}, ids = {};
    items.forEach(function (it) { if (ids[it.id]) red.push("القايمة فيها رقم متكرر: " + it.id); ids[it.id] = it; });

    var sum = slides.reduce(function (a, s) { return a + (Number(s.min) || 0); }, 0);
    if (!(Number(S.minutes) > 0)) red.push("مدة الحصة مش مكتوبة.");
    else if (sum !== Number(S.minutes)) red.push("مجموع الدقايق " + sum + "، والحصة " + S.minutes + ".");
    if (LIST.course !== S.course || String(LIST.number) !== String(S.number)) red.push("القايمة بتاعة " + LIST.course + " حصة " + LIST.number + "، والشرايح بتاعة " + S.course + " حصة " + S.number + ".");

    slides.forEach(function (s, i) {
      if (!TYPES[s.type]) red.push(at(i) + "نوعها مش معروف (" + s.type + ").");
      if (!(Number(s.min) > 0)) red.push(at(i) + "مالهاش دقايق.");
      if (!s.title) red.push(at(i) + "من غير عنوان.");
      if (words(s.title) > LIMIT.title) red.push(at(i) + "العنوان أطول من " + LIMIT.title + " كلمات.");
      if (words(s.type === "bug" ? s.sees : s.sub) > LIMIT.sub) red.push(at(i) + "السطر التاني أطول من " + LIMIT.sub + " كلمة.");
      if (!s.part) red.push(at(i) + "مش مكتوب هي في أنهي جزء.");
      arr(s.covers).forEach(function (id) { if (!ids[id]) red.push(at(i) + "بتشاور على حاجة مش في القايمة (" + id + ")."); else if (!(id in first)) first[id] = i; });
      if (arr(s.covers).length && (s.type === "cover" || s.recall === true)) red.push(at(i) + "غلاف أو مراجعة، ومكتوب إنها بتشرح حاجة من القايمة.");
      if (arr(s.covers).length > 3) red.push(at(i) + "بتشرح " + arr(s.covers).length + " حاجات مرة واحدة.");
      if (s.type !== "cover" && !arr(s.covers).length && s.recall !== true && s.mine !== true) red.push(at(i) + "مش من القايمة. لو من عندك قول للمساعد.");
      if (!arr(s.pics).length && !s.kids) red.push(at(i) + "لا فيها صورة ولا حاجة الأطفال يعملوها.");
      arr(s.pics).forEach(function (p) { if (!p.icon && !p.name) red.push(at(i) + "فيها صورة من غير اسم."); });
    });

    var prev = -1, prevName = "";
    items.forEach(function (it) {
      if (!(it.id in first)) { red.push("ناقص من المصدر: " + it.name + (it.page ? " (صفحة " + it.page + ")" : "") + "."); return; }
      if (first[it.id] < prev) red.push("الترتيب غير المصدر: " + it.name + " جت قبل " + prevName + ".");
      else { prev = first[it.id]; prevName = it.name; }
    });

    // a block's English name must not show before the slide that teaches it; longer names are looked for first
    var names = items.filter(function (it) { return LATIN.test(it.name); }).map(function (it) { return { name: it.name, at: first[it.id] }; })
      .concat(arr(LIST.later).join(",").split(/[,،]/).map(function (n) { return n.trim(); }).filter(Boolean).map(function (n) { return { name: n, at: Infinity }; })).sort(function (a, b) { return b.name.length - a.name.length; });
    function find(text) {
      var left = " " + text + " ", hit = [];
      names.forEach(function (n) {
        var re = new RegExp("(^|[^A-Za-z])" + n.name.replace(/[^A-Za-z0-9 \u0600-\u06FF]/g, "\\$&") + "(?![A-Za-z])", "i");
        while (re.test(left)) { left = left.replace(re, "$1|"); if (hit.indexOf(n) < 0) hit.push(n); }
      });
      return hit;
    }
    slides.forEach(function (s, i) {
      var text = [s.title, s.sub, s.kids].concat(arr(s.pics).map(function (p) { return p.text; })).join(" | ");
      arr(s.covers).forEach(function (id) { var it = ids[id]; if (it && LATIN.test(it.name) && !find(text).some(function (n) { return n.name === it.name; })) red.push(at(i) + "المفروض بتشرح " + it.name + "، واسمه مش مكتوب فيها."); });
      find(text).forEach(function (n) {
        if (n.at === Infinity) red.push(at(i) + n.name + " بتاعة حصة جاية.");
        else if (n.at > i && s.recall !== true) red.push(at(i) + n.name + " ظهرت قبل ما تتشرح.");
      });
      if (s.type === "bug") {
        if (!s.sees || !s.ask) red.push(at(i) + "شريحة غلطة ناقصها اللي الطفل بيشوفه أو السؤال.");
        find([s.title, s.sees, s.ask].join(" | ")).forEach(function (n) { red.push(at(i) + "الكلام بيقول الحل (" + n.name + ")."); });
      }
    });
    var mine = slides.map(function (s, i) { return s.mine === true ? i + 1 : 0; }).filter(Boolean);
    if (mine.length) info.push("شرايح من عندك، مش من المصدر: " + mine.join("، ") + ".");
    var bugs = slides.filter(function (s) { return s.type === "bug"; }).length;
    if (bugs < LIMIT.bugs) info.push("فيه " + bugs + " من الأخطاء المقصودة، والمعتاد " + LIMIT.bugs + ".");

    var still = 0, from = 0, told = false;
    slides.forEach(function (s, i) {
      if (s.kids) { still = 0; told = false; from = i + 1; return; }
      still += Number(s.min) || 0;
      if (still > LIMIT.still && !told) { red.push("من شريحة " + (from + 1) + " لشريحة " + (i + 1) + ": " + still + " دقيقة والأطفال مش بيعملوا حاجة."); told = true; }
    });

    if (!S.guide) todo.push("دليل المدرب");
    else ["title", "goal", "before", "questions", "problems", "end"].forEach(function (k) { if (!arr(S.guide[k]).length) red.push("الدليل ناقصه جزء: " + { title: "العنوان", goal: "الهدف", before: "قبل الحصة", questions: "الأسئلة", problems: "مشكلة وتصرّف", end: "آخر الحصة" }[k] + "."); });
    if (S.guide && arr(S.guide.bugs).length !== bugs) red.push("الدليل فيه " + arr(S.guide.bugs).length + " من الأخطاء، والشرايح فيها " + bugs + ".");
    if (!S.parents) todo.push("شرايح الأهالي");
    else ["learned", "ask", "home"].forEach(function (k, i) {
      var x = S.parents[k];
      if (!x || !x.title || !arr(x.points).length) { red.push("شرايح الأهالي: الشريحة " + (i + 1) + " ناقصة."); return; }
      find([x.title, x.sub].concat(arr(x.points)).join(" | ")).forEach(function (n) { if (n.at === Infinity) red.push("شرايح الأهالي: " + n.name + " ماتشرحتش."); });
    });

    // measured on the page
    var missing = [];
    view.querySelectorAll("figure").forEach(function (f) {
      if (!f.querySelector("img")) { var n = f.closest(".slide").dataset.n; missing.push((/^\d/.test(n) ? "شريحة " : "") + n + " (" + f.dataset.name + ")"); }
    });
    if (missing.length) todo.unshift(missing.length === 1 ? "صورة واحدة" : missing.length + " صور");
    view.querySelectorAll(".slide").forEach(function (el) {
      var r = el.getBoundingClientRect(), k = r.width / 1280;
      var out = Array.prototype.some.call(el.querySelectorAll("h1,h2,li,.card,.bubble,figure"), function (x) {
        var q = x.getBoundingClientRect();
        return q.width && (q.bottom > r.bottom - 8 * k || q.left < r.left + 4 * k || q.right > r.right - 4 * k || x.scrollWidth > x.clientWidth + 2);
      });
      if (out) red.push("شريحة " + el.dataset.n + ": الكلام أو الصور طالعين برّه الشريحة.");
    });
    var g = view.querySelector(".guide");
    if (g && g.scrollHeight > g.clientHeight + 2) red.push("الدليل أطول من صفحة واحدة.");
    return { red: red, todo: todo, info: info };
  }

  // ---------- page ----------
  var TABS = [["plan", "الخطة"], ["pics", "الصور"], ["slides", "الشرايح"], ["guide", "دليل المدرب"], ["parents", "شرايح الأهالي"], ["check", "الفحص"]];
  document.title = S.course + " - حصة " + S.number;
  app.innerHTML = '<nav>' + TABS.map(function (t) { return '<button data-v="' + t[0] + '">' + t[1] + "</button>"; }).join("") + '<button class="play">▶ اعرض للأطفال</button><button class="print">اطبع</button><span class="flag"></span></nav>' +
    TABS.map(function (t) { return '<div class="view v-' + t[0] + '"></div>'; }).join("");
  var V = function (n) { return app.querySelector(".v-" + n); };
  V("plan").innerHTML = viewPlan();
  V("slides").innerHTML = slides.map(slide).join("");
  V("guide").innerHTML = viewGuide();
  V("parents").innerHTML = viewParents();
  var pageRule = document.head.appendChild(document.createElement("style"));

  function show(name) {
    document.body.dataset.view = name;
    app.querySelectorAll("nav button[data-v]").forEach(function (b) { b.classList.toggle("on", b.dataset.v === name); });
    pageRule.textContent = "@page{margin:0;size:" + (name === "slides" || name === "parents" ? "1280px 720px" : name === "guide" ? "210mm 297mm" : "297mm 210mm") + "}";
    try { history.replaceState(null, "", "#" + name); } catch (e) { /* the page still works without it */ }
  }
  function refresh() {
    document.body.classList.add("measure");           // every view is laid out while it is measured
    app.querySelectorAll(".row").forEach(fit);
    var r = check(app);
    document.body.classList.remove("measure");
    var ok = !r.red.length, all = ok && !r.todo.length;
    document.body.dataset.check = all ? "green" : ok ? "todo" : "red";
    app.querySelector(".flag").textContent = all ? "الفحص: سليم" : ok ? "سليم لحد هنا، باقي: " + r.todo.join(" و") : "الفحص: " + r.red.length + " حاجة محتاجة تصليح";
    var ul = function (t, list, c) { return list.length ? "<h2>" + t + '</h2><ul class="' + c + '">' + list.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : ""; };
    V("check").innerHTML = '<div class="paper wide"><h1>' + esc(S.course) + " · حصة " + esc(S.number) + '</h1><p class="verdict">' + (all ? "سليم: كل اللي في القايمة موجود وبالترتيب، والدقايق والصور كاملة." : ok ? "سليم لحد هنا." : "محتاج تصليح قبل ما تستخدمه.") + "</p>" +
      ul("محتاج تصليح", r.red, "red") + ul("لسه باقي", r.todo, "todo") + ul("للعلم", r.info, "info") +
      (r.red.length ? '<button class="copy">انسخ التصليحات للمساعد</button>' : "") +
      '<p class="lead">الفحص بيعدّ ويقارن بس. صحة الكلام والصور عليك انت: اقرا الشرايح مرة كاملة.</p></div>';
    var c = V("check").querySelector(".copy");
    if (c) c.onclick = function () { copy("الفحص طلّع الحاجات دي، صلّحها:\n" + r.red.join("\n")); c.textContent = "اتنسخت. الصقها عند المساعد"; };
    window.CHECK = r;
    drawPics();
  }
  function copy(t) {
    var a = document.body.appendChild(document.createElement("textarea"));
    a.value = t; a.select(); document.execCommand("copy"); a.remove();
  }
  // pictures of one row share one height, as large as the row allows (at most three times their real size)
  function fit(row) {
    var k = row.closest(".slide").clientWidth / 1280, figs = Array.prototype.slice.call(row.querySelectorAll("figure"));
    var im = figs.map(function (f) { return f.querySelector("img"); });
    if (!figs.length || im.some(function (x) { return !x; })) return;
    var gaps = 28 * (row.children.length - 1) + 70 * row.querySelectorAll(".arrow").length;
    var wide = row.clientWidth / k - gaps - figs.length * 40, ratio = 0, h = row.clientHeight / k - 56;
    im.forEach(function (x) { ratio += x.naturalWidth / x.naturalHeight; h = Math.min(h, x.naturalHeight * 3); });
    h = Math.floor(Math.min(h, wide / ratio));
    im.forEach(function (x) { x.style.height = h + "px"; x.style.width = Math.floor(h * x.naturalWidth / x.naturalHeight) + "px"; });
  }
  // ---------- the pictures, one at a time: what to build, one paste, one look ----------
  var ask = null;                                     // the picture just pasted, waiting for "yes, it is right"
  function wanted() {
    var seen = {}, out = [];
    slides.concat(S.parents ? [S.parents.learned, S.parents.ask, S.parents.home] : []).forEach(function (s, i) {
      arr(s && s.pics).forEach(function (p) { if (!p.icon && p.name && !seen[p.name]) { seen[p.name] = 1; out.push({ name: p.name, title: s.title, build: arr(p.build), shot: p.shot, n: i + 1 }); } });
    });
    return out;
  }
  function figs(name) { return Array.prototype.filter.call(app.querySelectorAll("figure"), function (f) { return f.dataset.name === name; }); }
  function empty(w) { return !figs(w.name).some(function (f) { return f.querySelector("img"); }); }
  function drawPics() {
    var all = wanted(), left = all.filter(empty), now = ask ? all.filter(function (w) { return w.name === ask; })[0] : left[0], box = V("pics"), im = ask && figs(ask)[0] && figs(ask)[0].querySelector("img");
    var what = now ? (now.build.length ? '<div class="build">' + each(now.build, function (b) { return "<div dir=auto>" + esc(b) + "</div>"; }) + "</div>" : "<p>" + esc(now.title) + "</p>") : "";
    if (!now) box.innerHTML = '<div class="paper wide pics"><h1>' + (all.length ? "كل الصور موجودة 👏" : "الحصة دي مافيهاش صور") + '</h1><p class="lead">دوس «اعرض للأطفال» من فوق، وبص على الشرايح مرة كاملة.</p></div>';
    else if (im) {
      box.innerHTML = '<div class="paper wide pics"><h1>دي زي دي؟</h1><div class="two"><div><h2>المطلوب</h2>' + what + '</div><div><h2>صورتك</h2><img src="' + im.src + '" alt=""></div></div><div class="ask"><button class="yes">أيوه، اللي بعدها</button><button class="no">لأ، أصوّرها تاني</button></div></div>';
      box.querySelector(".yes").onclick = function () { ask = null; drawPics(); };
      box.querySelector(".no").onclick = function () {
        var name = ask; ask = null;
        store("readwrite", function (s) { s.delete(folder + "|" + name); });
        figs(name).forEach(function (f) { var x = f.querySelector("img"); if (x) x.remove(); f.classList.remove("has"); });
        refresh();
      };
    } else box.innerHTML = '<div class="paper wide pics"><p class="lead">فاضل ' + left.length + " من " + all.length + "</p><h1>" + (now.build.length ? "ابني دول في البرنامج" : "الصورة الجاية") + "</h1>" + what +
      "<h2>صوّر " + esc(now.shot || "البلوكات دي بس") + '</h2><p>دوس التلات زراير دول مع بعض في الكيبورد:</p><div class="keys"><kbd>⊞</kbd><kbd>Shift</kbd><kbd>S</kbd></div><p>الشاشة هتغمق. امسك الماوس ولفّ بيه مربع حوالين الجزء، وسيبه.</p>' +
      '<h2>ارجع هنا ودوس الزرارين دول</h2><div class="keys"><kbd>Ctrl</kbd><kbd>V</kbd></div><p>الصورة هتيجي هنا لوحدها.</p></div>';
  }
  // ---------- the slides on the whole screen ----------
  at = -1;
  function play(i) {
    var all = V("slides").querySelectorAll(".slide");
    at = Math.max(0, Math.min(all.length - 1, i));
    document.body.classList.add("playing");
    var z = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    all.forEach(function (s, k) { s.classList.toggle("now", k === at); s.style.zoom = z; });
  }
  function stop() {
    if (at < 0) return;
    at = -1; document.body.classList.remove("playing");
    V("slides").querySelectorAll(".slide").forEach(function (s) { s.classList.remove("now"); s.style.zoom = ""; });
    if (document.fullscreenElement) document.exitFullscreen();
    refresh();
  }
  window.addEventListener("resize", function () { if (at >= 0) play(at); });
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement) stop(); });
  document.addEventListener("keydown", function (e) {
    if (at < 0) return;
    if (/^(ArrowLeft|ArrowDown|PageDown| |Enter)$/.test(e.key)) play(at + 1);
    else if (/^(ArrowRight|ArrowUp|PageUp)$/.test(e.key)) play(at - 1);
    else if (e.key === "Escape") stop(); else return;
    e.preventDefault();
  });

  function put(f, url) {
    var old = f.querySelector("img"), im = new Image();
    im.alt = f.dataset.name;
    im.onload = function () { if (old) old.remove(); f.appendChild(im); f.classList.add("has"); refresh(); };
    im.onerror = refresh;
    im.src = url;
  }
  function save(f, blob) {
    var name = f.dataset.name;
    store("readwrite", function (s) { s.put(blob, folder + "|" + name); });
    app.querySelectorAll("figure").forEach(function (x) { if (x.dataset.name === name) put(x, URL.createObjectURL(blob)); });
    pick(null); ask = name;
    if (!db) alert("الصورة ظهرت، بس المتصفح مش هيحفظها. احفظ PDF قبل ما تقفل.");
  }
  function pick(f) { if (picked) picked.classList.remove("picked"); picked = f; if (f) f.classList.add("picked"); }
  app.addEventListener("click", function (e) {
    if (at >= 0) { play(at + 1); return; }
    var b = e.target.closest("nav button");
    if (b) {
      pick(null);
      if (b.dataset.v) show(b.dataset.v);
      else if (b.classList.contains("play")) { show("slides"); play(0); if (app.requestFullscreen) app.requestFullscreen().catch(function () {}); }
      else window.print();
      return;
    }
    pick(e.target.closest("figure"));
  });
  document.addEventListener("paste", function (e) {
    var f = Array.prototype.filter.call(e.clipboardData.files, function (x) { return /^image\//.test(x.type); })[0];
    if (!f) return;
    e.preventDefault();
    if (picked) { save(picked, f); return; }
    if (ask) { alert("رد الأول على السؤال: الصورة دي زي المطلوب؟"); show("pics"); return; }
    var next = wanted().filter(empty)[0];
    if (!next) { alert("كل الصور موجودة. عايز تغيّر صورة؟ دوس عليها في الشرايح، وبعدها Ctrl و V."); return; }
    save(figs(next.name)[0], f); show("pics");
  });
  app.addEventListener("dragover", function (e) { if (e.target.closest("figure")) e.preventDefault(); });
  app.addEventListener("drop", function (e) {
    var f = e.target.closest("figure"), file = e.dataTransfer.files[0];
    if (!f || !file || !/^image\//.test(file.type)) return;
    e.preventDefault(); save(f, file);
  });

  openDb(function () {
    app.querySelectorAll("figure").forEach(function (f) {
      var fromFile = function () { if (f.dataset.file) put(f, f.dataset.file); };
      if (!db) { fromFile(); return; }
      store("readonly", function (s) {     // a pasted picture wins over the file: it is the newer one
        var r = s.get(folder + "|" + f.dataset.name);
        r.onsuccess = function () { if (r.result) put(f, URL.createObjectURL(r.result)); else fromFile(); };
        r.onerror = fromFile;
      });
    });
  });
  refresh();
  show((TABS.filter(function (t) { return "#" + t[0] === location.hash; })[0] || [wanted().some(function (w) { return w.build.length; }) ? "pics" : "slides"])[0]);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
})();
