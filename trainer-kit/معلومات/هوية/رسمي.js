// Print button, and a warning when a page holds more than one A4 sheet. Nothing is hidden or changed.
addEventListener('load', function () {
  var bar = document.createElement('div'), b = document.createElement('button'), note = document.createElement('b');
  bar.className = 'print-bar';
  b.textContent = 'طباعة أو حفظ PDF';
  b.onclick = function () { print(); };
  bar.append(b, 'للحفظ: من خانة الطابعة في الشاشة اللي هتفتح، اختيار الحفظ PDF.', note);
  document.body.prepend(bar);
  function check() {
    var a4 = 297 * 96 / 25.4, long = [];
    document.querySelectorAll('.page').forEach(function (p, i) {
      var mid = p.querySelector('.mid'), tata = p.querySelector('.tata-c');
      if (p.offsetHeight > a4 + 4 || p.scrollWidth > p.clientWidth + 4 && !p.matches('.cover') ||
          mid && tata && mid.getBoundingClientRect().bottom > tata.getBoundingClientRect().top + 4) long.push(i + 1);
    });
    var t = long.length ? 'الكلام زيادة على المكان في صفحة ' + long.join(' و') + '. المساعد يظبطها.' : '';
    if (note.textContent !== t) note.textContent = t;
  }
  var eye = new ResizeObserver(check);
  document.querySelectorAll('.page, .mid').forEach(function (p) { eye.observe(p); });
  document.fonts.ready.then(check);
});
