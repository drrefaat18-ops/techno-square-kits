// صفحة المنهج: بترسم جدول الحصص وبتفحصه. الملف ده ثابت، المساعد مش بيغيّره.
(function () {
  "use strict";
  // what the assistant wrote, tidied: spaces trimmed, empty lines and empty entries dropped
  function clean(x) {
    if (typeof x === "string") return x.trim();
    if (Array.isArray(x)) return x.map(clean).filter(function (y) { return y != null && y !== "" && !(typeof y === "object" && !Object.keys(y).length); });
    if (x && typeof x === "object") { var o = {}; Object.keys(x).forEach(function (k) { var y = clean(x[k]); if (y != null && y !== "" && !(Array.isArray(y) && !y.length)) o[k] = y; }); return o; }
    return x;
  }
  var C = clean(window.CURRICULUM), app = document.body.appendChild(document.createElement("main"));
  function esc(t) { return String(t == null ? "" : t).replace(/([A-Za-z0-9\])])([.:!?])(?=\s)/g, "$1$2\u200F").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function arr(x) { return Array.isArray(x) ? x : x == null || x === "" ? [] : [x]; }
  if (!C || !arr(C.sessions).length) {
    app.innerHTML = '<div class="broken"><h1>الصفحة مش عارفة تقرا المنهج</h1><p>ارجع للمساعد وانسخله السطر ده:</p><p><b>صفحة المنهج مش بتفتح، راجع الملف وصلّحه</b></p></div>';
    document.body.dataset.check = "broken"; return;
  }
  window.addEventListener("error", function () { app.innerHTML = '<div class="broken"><h1>الصفحة مش عارفة تقرا المنهج</h1><p>انسخ للمساعد: <b>صفحة المنهج مش بتفتح، راجع الملف وصلّحه</b></p></div>'; document.body.dataset.check = "broken"; });
  C.sessions = arr(C.sessions);
  var red = [], wait = [], seen = {}, ideas = {};
  if (Number(C.count) !== C.sessions.length) red.push("متفقين على " + (C.count || "؟") + " حصص، والجدول فيه " + C.sessions.length + ".");
  ["age", "minutes", "tool", "goal"].forEach(function (k) { if (!C[k]) red.push("ناقص: " + { age: "السن", minutes: "مدة الحصة", tool: "البرنامج أو الطقم", goal: "الطفل هيعمل إيه في الآخر" }[k] + "."); });
  C.sessions.forEach(function (s, i) {
    var at = "حصة " + s.n + ": ";
    if (Number(s.n) !== i + 1) red.push("ترقيم الحصص مش مظبوط عند السطر " + (i + 1) + ".");
    if (!arr(s.idea).length) red.push(at + "من غير فكرة جديدة.");
    else if (arr(s.idea).length > 1 && !s.why) red.push(at + "فيها أكتر من فكرة جديدة من غير سبب مكتوب.");
    arr(s.idea).forEach(function (x) { if (ideas[x]) red.push(at + "الفكرة «" + x + "» اتشرحت في حصة " + ideas[x] + "."); else ideas[x] = s.n; });
    if (i && !arr(s.builds).length) red.push(at + "مش مكتوب هي مبنية على أنهي حصة.");
    arr(s.builds).forEach(function (b) { if (!seen[b]) red.push(at + "مبنية على حصة " + b + "، ودي لسه ماجتش."); });
    if (!s.make) red.push(at + "مش مكتوب الطفل هيعمل إيه.");
    if (!s.mistake) red.push(at + "مش مكتوب الغلطة المتوقعة.");
    if (s.by !== "قرارك" && s.by !== "اقتراحي") red.push(at + "مش مكتوب ده قرارك ولا اقتراح المساعد.");
    if (s.ok !== true) wait.push(s.n);
    seen[s.n] = 1;
  });
  if (wait.length) red.push("مستنية موافقتك: حصة " + wait.join("، ") + ".");
  var untried = C.sessions.filter(function (s) { return s.tried !== true; }).map(function (s) { return s.n; });
  var ok = !red.length;
  document.body.dataset.check = ok ? "green" : "red";
  document.title = "منهج " + (C.course || "");
  document.head.appendChild(document.createElement("style")).textContent = "@page{size:297mm 210mm;margin:0}";
  app.innerHTML = '<nav><button class="print">اطبع أو احفظ PDF</button><span class="flag">' + (ok ? "الفحص: سليم" : "الفحص: " + red.length + " حاجة محتاجة تصليح") + '</span></nav><div class="view" style="display:block"><div class="paper wide"><h1>منهج ' + esc(C.course) + '</h1><p class="lead">' +
    [C.age, C.count + " حصص", C.minutes + " دقيقة للحصة", C.tool].map(esc).join("، ") + "</p><p><b>في آخر المنهج الطفل:</b> " + esc(C.goal) + "</p><br>" +
    "<table><tr><th>حصة</th><th>الفكرة الجديدة</th><th>مبنية على</th><th>الطفل بيعمل إيه</th><th>الغلطة المتوقعة</th><th>قرار مين</th><th>موافقتك</th></tr>" +
    C.sessions.map(function (s) { return "<tr><td class=n>" + esc(s.n) + "</td><td>" + arr(s.idea).map(esc).join("، ") + (s.why ? "<br><small>" + esc(s.why) + "</small>" : "") + "</td><td>" + (arr(s.builds).map(function (b) { return "حصة " + esc(b); }).join("، ") || "البداية") + "</td><td>" + esc(s.make) + "</td><td>" + esc(s.mistake) + "</td><td>" + esc(s.by) + "</td><td>" + (s.ok === true ? "تمام" : "لسه") + "</td></tr>"; }).join("") + "</table>" +
    (red.length ? '<div class="v-check"><h2>محتاج تصليح</h2><ul class="red">' + red.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : "") +
    (untried.length ? '<p class="lead">لسه ماتجربتش على الجهاز: حصة ' + untried.join("، ") + ".</p>" : "") + "</div></div>";
  app.querySelector(".print").onclick = function () { window.print(); };
  window.CHECK = { red: red };
})();
