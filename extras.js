(() => {
  const css = document.createElement('style');
  css.textContent = `
  :root{--g1:#0f1512;--g2:#14241b;--g3:#2f7d52;--g4:#3fb872;--g5:#22c55e;--ink:#e8f5ee;--card:#171f1b}
  .top{background:#121a16}.sub{color:#e8f5ee;text-shadow:none}
  .tool,.card,input,textarea,select{background:#1d2822;color:#e8f5ee}
  .x-open{position:absolute;z-index:600;top:52px;inset-inline-end:12px;border:0;border-radius:999px;padding:10px 16px;background:#22c55e;color:#04210f;font:700 14px Cairo,sans-serif}
  #xp .card{max-height:85vh;overflow:auto;display:flex;flex-direction:column;gap:8px}
  #xp input,#xp select,#xp button{font:600 14px Cairo,sans-serif;padding:8px;border-radius:10px;border:1px solid #2f7d52}
  #xp button{background:#22c55e;color:#04210f}`;
  document.head.append(css);

  document.querySelector('main').insertAdjacentHTML('beforeend', '<button class="x-open" id="xo">الحركة والجدولة</button>');
  document.body.insertAdjacentHTML('beforeend', `
  <div class="modal" id="xp" hidden><div class="card">
    <input id="xlink" placeholder="الصق رابط خرائط قوقل أو الإحداثيات">
    <button id="xgo">الذهاب إلى الرابط</button>
    <label>السرعة <select id="xs"><option value="5">مشي</option><option value="15">دراجة</option><option value="50">سيارة</option></select></label>
    <label>نطاق الحركة العشوائية <select id="xr"><option value="200">200 م</option><option value="500" selected>500 م</option><option value="1000">1 كم</option><option value="2000">2 كم</option></select></label>
    <label>جدولة (اختياري) من <input type="time" id="xf"> إلى <input type="time" id="xt"></label>
    <button data-m="route">بدء المسار</button>
    <button data-m="random">بدء الحركة العشوائية</button>
    <button data-m="fixed">موقع ثابت (مع الجدولة)</button>
    <p id="xm"></p>
    <button id="xc">إغلاق</button>
  </div></div>`);

  const $ = id => document.getElementById(id);
  const msg = t => $('xm').textContent = t;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  $('xo').onclick = () => $('xp').hidden = false;
  $('xc').onclick = () => $('xp').hidden = true;

  function coords(t) {
    try { t = decodeURIComponent(t); } catch {}
    const n = '(-?\\d{1,3}\\.\\d+)';
    for (const re of [`!3d${n}!4d${n}`, `(?:q|query|ll|destination)=${n},\\s*\\+?${n}`, `/(?:search|place)/${n},\\s*\\+?${n}`, `@${n},${n}`, `^\\s*${n}\\s*[,،\\s]\\s*${n}\\s*$`]) {
      const m = t.match(new RegExp(re));
      if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180) return [+m[1], +m[2]];
    }
  }

  $('xgo').onclick = () => {
    let t = $('xlink').value.trim();
    const url = t.match(/https?:\/\/\S+/);
    if (url && !coords(t) && window.AndroidMock) t = AndroidMock.resolve(url[0]);
    const c = coords(t);
    if (!c) return msg('لم أجد إحداثيات في هذا الرابط');
    localStorage.setItem('a7g.sel', JSON.stringify({ lat: c[0], lng: c[1] }));
    location.reload();
  };

  document.querySelectorAll('#xp [data-m]').forEach(b => b.onclick = () => {
    if (!window.AndroidMock) return msg('يعمل داخل أندرويد فقط');
    const mode = b.dataset.m, sel = read('a7g.sel');
    const points = mode === 'route' ? (read('a7g.route') || []).map(p => [p.lat, p.lng]) : sel ? [[sel.lat, sel.lng]] : [];
    if (mode === 'route' && points.length < 2) return msg('أضف نقطتين على الأقل بزر «نقطة للمسار»');
    if (!points.length) return msg('ثبّت دبوسًا أولًا');
    const code = AndroidMock.play(JSON.stringify({ mode, points, speed: +$('xs').value, radius: +$('xr').value, from: $('xf').value, to: $('xt').value }));
    if (code === 'PERMISSION') return msg('وافق على إذن الموقع ثم أعد المحاولة');
    if (code === 'NOT_MOCK_APP') return msg('اختر A7G كتطبيق الموقع الوهمي (أمر adb)');
    if (code) return msg(code);
    location.reload();
  });
})();
