(() => {
  const KEY = 'a7g.favs', POWER = 'a7g.power', SEL = 'a7g.sel';
  const $ = id => document.getElementById(id);
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  let favs = load(KEY, []);
  let on = false;
  let sel = load(SEL, null); // {lat,lng}
  let real = null;

  const map = L.map('map', { zoomControl: false, tapHold: true, touchZoom: true, bounceAtZoomLimits: false, doubleClickZoom: false })
    .setView(sel ? [sel.lat, sel.lng] : [24.7136, 46.6753], 12);
  L.control.zoom({ position: 'topleft' }).addTo(map);
  const normal = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' });
  const terrain = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenTopoMap, © OpenStreetMap' });
  const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: '© Esri, Maxar' });
  const STY = 'a7g.style';
  const styles = { streets: [normal, 'شوارع'], terrain: [terrain, 'تضاريس'], satellite: [sat, 'قمر صناعي'] };
  let curStyle = 'streets';
  function setStyle(s) {
    if (!styles[s]) s = 'streets';
    Object.values(styles).forEach(([l]) => map.removeLayer(l));
    styles[s][0].addTo(map); curStyle = s; save(STY, s);
    if (s === 'terrain' && map.getZoom() > 17) map.setZoom(17);
    $('btnTerrain').setAttribute('aria-pressed', s !== 'streets');
    $('btnTerrain').dataset.style = s;
    $('styleLabel').textContent = styles[s][1];
  }
  normal.addTo(map);

  // route: ordered points, exported as GPX waypoints + route
  const RT = 'a7g.route';
  let route = load(RT, []);
  const line = L.polyline([], { color: '#1f9d55', weight: 4 }).addTo(map);
  const routeMarks = L.layerGroup().addTo(map);
  function renderRoute() {
    save(RT, route);
    line.setLatLngs(route.map(p => [p.lat, p.lng]));
    routeMarks.clearLayers();
    route.forEach((p, i) => L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: `<div class="rpt">${i + 1}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(routeMarks));
    $('routeCount').textContent = route.length;
    $('exportGpx').hidden = !(sel || route.length);
    $('routeClear').hidden = !route.length;
  }
  $('routeAdd').onclick = () => { if (!sel) return; route.push({ lat: sel.lat, lng: sel.lng }); renderRoute(); };
  $('routeClear').onclick = () => { route = []; renderRoute(); };

  const icon = cls => L.divIcon({ className: '', html: `<div class="pin ${cls}"></div>`, iconSize: [30, 30], iconAnchor: [15, 30] });
  let pin = null, realMark = null;

  function setPin(ll, fly) {
    sel = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) };
    save(SEL, sel);
    if (!pin) { pin = L.marker(ll, { icon: icon(''), draggable: true }).addTo(map); pin.on('dragend', () => setPin(pin.getLatLng())); }
    else pin.setLatLng(ll);
    if (on) mockStart();
    if (fly) map.flyTo(ll, Math.max(map.getZoom(), 15));
    render();
  }

  // long press (touch) / right click (mouse) -> pin + save dialog
  let lastPress = 0;
  map.on('contextmenu', e => {
    if (Date.now() - lastPress < 1000) return; // some phones fire twice
    lastPress = Date.now();
    setPin(e.latlng);
    if (navigator.vibrate) navigator.vibrate(30);
    openModal();
  });
  map.getContainer().addEventListener('contextmenu', e => e.preventDefault());
  map.on('click', e => { if (Date.now() - lastPress > 800) setPin(e.latlng); });

  // favorites
  const modal = $('modal');
  function openModal() {
    $('coords').textContent = `${sel.lat}, ${sel.lng}`;
    $('name').value = ''; $('note').value = ''; modal.hidden = false; setTimeout(() => $('name').focus(), 50);
  }
  $('cancel').onclick = () => modal.hidden = true;
  $('form').onsubmit = e => {
    e.preventDefault();
    favs.unshift({ id: Date.now(), name: $('name').value.trim(), note: $('note').value.trim(), lat: sel.lat, lng: sel.lng });
    save(KEY, favs); modal.hidden = true; renderFavs();
    $('sheet').classList.remove('min');
  };
  function renderFavs() {
    const ul = $('favs'); ul.textContent = '';
    $('empty').hidden = favs.length > 0;
    favs.forEach(f => {
      const li = document.createElement('li');
      const go = document.createElement('button'); go.className = 'go';
      go.append(document.createTextNode(f.name));
      const sm = document.createElement('small'); sm.textContent = `${f.lat}, ${f.lng}`; go.append(sm);
      if (f.note) { const nt = document.createElement('small'); nt.className = 'note'; nt.textContent = f.note; go.append(nt); }
      go.onclick = () => setPin(L.latLng(f.lat, f.lng), true);
      const del = document.createElement('button'); del.className = 'del'; del.textContent = '✕'; del.setAttribute('aria-label', 'حذف');
      del.onclick = () => { favs = favs.filter(x => x.id !== f.id); save(KEY, favs); renderFavs(); };
      li.append(go, del); ul.append(li);
    });
  }
  $('emptyAdd').onclick = () => {
    if (sel) return openModal();
    $('sheet').classList.add('min');
    $('hint').style.display = ''; $('hint').textContent = 'ثبّت دبوسًا أولًا بنقرة على الخريطة على الخريطة';
  };
  $('handle').onclick = () => $('sheet').classList.toggle('min');

  // power: mock the phone location (Android developer options)
  const Mock = window.Capacitor?.Plugins?.MockLocation;
  const say = t => { $('hint').style.display = ''; $('hint').textContent = t; };
  async function mockStart() {
    if (!Mock) { on = false; save(POWER, on); render(); say('الموقع الوهمي يعمل داخل تطبيق أندرويد فقط'); return; }
    try { await Mock.start({ lat: sel.lat, lng: sel.lng }); }
    catch (e) {
      on = false; save(POWER, on); render(); say(e.message);
      if (e.code === 'NOT_MOCK_APP') Mock.openDevSettings().catch(x => say(x.message));
    }
  }
  function render() {
    $('power').setAttribute('aria-pressed', on);
    $('powerText').textContent = on ? 'يعمل' : 'متوقف';
    $('status').textContent = on && sel ? `موقع وهمي: ${sel.lat}, ${sel.lng}` : 'الموقع الحقيقي';
    $('hint').style.display = sel ? 'none' : '';
    $('exportGpx').hidden = !(sel || route.length);
  }
  const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  $('exportGpx').onclick = () => {
    let body = '';
    if (route.length) {
      body += route.map((p, i) => `  <wpt lat="${p.lat}" lon="${p.lng}"><name>${i + 1}</name></wpt>\n`).join('');
      body += `  <rte><name>A7G</name>\n` + route.map((p, i) => `    <rtept lat="${p.lat}" lon="${p.lng}"><name>${i + 1}</name></rtept>\n`).join('') + `  </rte>\n`;
    } else body += `  <wpt lat="${sel.lat}" lon="${sel.lng}"><name>A7G</name></wpt>\n`;
    body += favs.map(f => `  <wpt lat="${f.lat}" lon="${f.lng}"><name>${esc(f.name)}</name>${f.note ? `<desc>${esc(f.note)}</desc>` : ''}</wpt>\n`).join('');
    const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="A7G" xmlns="http://www.topografix.com/GPX/1/1">\n${body}</gpx>\n`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([gpx], { type: 'application/gpx+xml' }));
    a.download = 'a7g-location.gpx'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('power').onclick = () => {
    if (!on && !sel) { say('ثبّت دبوسًا أولًا بنقرة على الخريطة'); return; }
    on = !on; save(POWER, on); render();
    if (on) { map.flyTo([sel.lat, sel.lng], Math.max(map.getZoom(), 15)); mockStart(); }
    else { Mock?.stop(); if (real) map.flyTo(real, 15); }
  };

  // real location
  $('locate').onclick = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(p => {
      real = L.latLng(p.coords.latitude, p.coords.longitude);
      if (!realMark) realMark = L.marker(real, { icon: icon('real') }).addTo(map); else realMark.setLatLng(real);
      map.flyTo(real, 16);
    }, () => { $('hint').style.display = ''; $('hint').textContent = 'تعذّر تحديد الموقع الحقيقي، فعّل إذن الموقع'; }, { enableHighAccuracy: true, timeout: 10000 });
  };

  // toolbar: saved / settings / hide (clean view)
  $('btnSaved').onclick = () => { document.body.classList.remove('clean'); $('btnHide').setAttribute('aria-pressed', false); $('sheet').classList.toggle('min'); };
  $('btnSettings').onclick = () => $('settings').hidden = false;
  $('setClose').onclick = () => $('settings').hidden = true;
  $('setExport').onclick = () => { if (sel) $('exportGpx').click(); $('settings').hidden = true; };
  $('setClear').onclick = () => { if (confirm('حذف كل المواقع المفضلة؟')) { favs = []; save(KEY, favs); renderFavs(); } $('settings').hidden = true; };
  $('btnHide').onclick = () => { const c = document.body.classList.toggle('clean'); $('btnHide').setAttribute('aria-pressed', c); };

  $('btnTerrain').onclick = () => { const k = Object.keys(styles); setStyle(k[(k.indexOf(curStyle) + 1) % k.length]); };
  setStyle(load(STY, load('a7g.terrain', false) ? 'terrain' : 'streets'));

  $('btnSearch').onclick = () => {
    const f = $('searchForm'); f.hidden = !f.hidden;
    if (!f.hidden) $('searchInput').focus();
  };
  $('searchForm').onsubmit = async e => {
    e.preventDefault();
    const q = $('searchInput').value.trim(), m = $('searchMsg');
    if (!q) return;
    m.hidden = true;
    const c = q.match(/^(-?\d+(?:\.\d+)?)\s*[,،\s]\s*(-?\d+(?:\.\d+)?)$/);
    if (c && Math.abs(+c[1]) <= 90 && Math.abs(+c[2]) <= 180) {
      setPin(L.latLng(+c[1], +c[2]), true); $('searchForm').hidden = true; return;
    }
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ar&q=' + encodeURIComponent(q));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!d.length) { m.textContent = 'لم يتم العثور على المكان'; m.hidden = false; return; }
      setPin(L.latLng(+d[0].lat, +d[0].lon), true);
      $('searchForm').hidden = true;
    } catch (err) { m.textContent = 'تعذّر البحث: ' + err.message; m.hidden = false; }
  };

  if (sel) setPin(L.latLng(sel.lat, sel.lng));
  renderFavs(); render(); renderRoute();
  if (Mock) Mock.status().then(r => { on = r.running; save(POWER, on); render(); });
  else { on = false; render(); }
  window.addEventListener('resize', () => map.invalidateSize());
})();
