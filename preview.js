// HERMES phone preview. SAMPLE DATA ONLY. Nothing here is a real intersection or work order.
// Every change is saved only in this browser, on this phone. Nothing is sent anywhere.

// ---------- Sample data ----------

// agency: sample data only. The sample IDs do not follow the real prefix rule, so each one gets a set agency.
// '' = not yet assigned (flagged).
const SITES = [
  { id: '000001', name: 'Sample Intersection A', lat: 30.4213, lon: -87.2169, agency: '1' },
  { id: '000002', name: 'Sample Intersection B', lat: 30.4302, lon: -87.2051, agency: '2' },
  { id: '000003', name: 'Sample Intersection C', lat: 30.4105, lon: -87.2290, agency: '4' },
  { id: '000004', name: 'Sample Intersection D', lat: 30.4380, lon: -87.2240, agency: '' },
];
const ME = 'Sample Tech A';
const PEOPLE = ['Sample Tech A', 'Sample Tech B', 'Sample Tech C'];

const CATEGORIES = ['Signal issue', 'Detector', 'Communication', 'Power', 'Camera', 'Cabinet', 'Controller', 'Other'];
const PRIORITIES = ['Low', 'Normal', 'High', 'Critical'];
const STATUSES = ['Open', 'Assigned', 'In Progress', 'Waiting on Parts', 'Resolved', 'Closed'];
const DONE = ['Resolved', 'Closed'];
const TRASH_DAYS = 2;

const FIELDS = [
  ['install_date', 'Install date', 'date'],
  ['life_years', 'Life exp. (yrs)', 'number'],
  ['model', 'Model', 'text'],
  ['equip_type', 'Type', 'text'],
  ['serial_number', 'Serial #', 'text'],
];
const SCORES = [['', '–'], ['0', '0 Missing'], ['1', '1 Not Operational'], ['2', '2 Poor'],
                ['3', '3 Acceptable'], ['4', '4 Good'], ['5', '5 Like New']];
const APPROACHES = ['EB', 'WB', 'NB', 'SB'];
const APPROACH_FULL = { EB: 'Eastbound', WB: 'Westbound', NB: 'Northbound', SB: 'Southbound' };
// Same order as on-prem. The third value is true when there is one per approach.
const COMPONENTS = [
  ['mast_arm', 'Mast Arm / Strain Pole'], ['signal_cable', 'Signal Cable'], ['pull_boxes', 'Pull Boxes'],
  ['cabinet', 'Cabinet'], ['controller', 'Controller'], ['mmu', 'MMU'], ['cellular_modem', 'Cellular Modem'],
  ['ethernet_switch', 'Ethernet Switch'], ['signal_heads', 'Signal Heads', true], ['signs', 'Signs', true],
  ['cctv_camera', 'CCTV Camera'], ['detection_camera_1', 'Detection Camera 1'],
  ['ped_push_buttons', 'Pedestrian Push Buttons'], ['bluetoad', 'BlueTOAD'],
  ['ups', 'Uninterruptable Power Supply'], ['adms', 'ADMS'],
];
const OVERALL = 'overall';

// ---------- Small helpers ----------

const $ = id => document.getElementById(id);

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat()) {
    if (c === null || c === undefined || c === false || c === '') continue;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return e;
}

const copy = o => JSON.parse(JSON.stringify(o));
const pad2 = n => String(n).padStart(2, '0');
const isoDay = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const dayFromNow = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
const agoIso = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };
const stampText = d => isoDay(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
const when = iso => stampText(new Date(iso)).slice(0, 16);
const shortDate = iso => new Date(iso).toLocaleDateString();
const siteOf = id => SITES.find(s => s.id === id);

// Agency dropdown (id="agency", on the list pages): "" = all, "unassigned" = not yet assigned, else the agency digit.
function agencyMatch(agency) {
  const el = $('agency');
  const v = el ? el.value : '';
  if (!v) return true;
  return v === 'unassigned' ? !agency : agency === v;
}

// Agency names shown next to each intersection (sample data).
const AGENCY_NAMES = { '1': 'Escambia County', '2': 'City of Pensacola', '3': 'City of Gulf Breeze', '4': 'Santa Rosa', '5': 'City of Milton' };
const agencyName = agency => AGENCY_NAMES[agency] || 'Not yet assigned';

// Work order search: matches anything in the order (number, title, text, people, intersection, agency, history).
function woSearchText(o) {
  const s = siteOf(o.site) || {};
  const history = (o.events || []).map(e => [e.by, e.action, e.detail].join(' '));
  return [o.number, o.title, o.description, o.category, o.priority, o.status, o.assigned, o.by, o.resolution,
    s.name, s.id, agencyName(s.agency), ...history].filter(Boolean).join(' ').toLowerCase();
}

let toastTimer = null;
function notify(msg, isErr) {
  const old = $('toast');
  if (old) old.remove();
  clearTimeout(toastTimer);
  const t = h('div', { id: 'toast', class: isErr ? 'err' : 'ok', role: 'status' }, msg);
  document.body.append(t);
  toastTimer = setTimeout(() => t.remove(), isErr ? 5000 : 2500);
}

function mkSelect(options, value, blank) {
  const s = h('select', {});
  if (blank !== undefined) s.append(h('option', { value: '' }, blank));
  options.forEach(o => s.append(h('option', { value: Array.isArray(o) ? o[0] : o }, Array.isArray(o) ? o[1] : o)));
  s.value = value || '';
  return s;
}

const field = (label, el) => h('label', { class: 'fld' }, h('span', {}, label), el);
const badge = (text, cls) => h('span', { class: 'badge ' + (cls || '') }, text);
const prioClass = p => 'p-' + p.toLowerCase();
const statusClass = s => 's-' + s.toLowerCase().split(' ').join('-');

// ---------- Saving on this phone ----------

function loadState(key, seed) {
  try {
    const t = localStorage.getItem(key);
    if (t) return JSON.parse(t);
  } catch (e) { /* fall through to fresh sample data */ }
  return seed();
}

function storeState(key, state) {
  setSync('busy');
  try { localStorage.setItem(key, JSON.stringify(state)); setSync('ok'); return true; }
  catch (e) {
    setSync('warn');
    notify('This phone would not save the change. Turn off private browsing and try again.', true);
    return false;
  }
}

// Photos and PDFs are too large for the simple storage above, so they use the browser's database.
const Files = {
  db: null, memory: [],
  open() {
    if (!this.db) {
      this.db = new Promise((resolve, reject) => {
        const r = indexedDB.open('hermesPreviewFiles', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    }
    return this.db;
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('files', mode);
      const r = fn(tx.objectStore('files'));
      tx.oncomplete = () => resolve(r.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  },
  async add(f) {
    f.id = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    try { await this.run('readwrite', s => s.put(f)); }
    catch (e) { this.memory.push(f); notify('Added, but this phone will not keep it after the page closes.', true); }
  },
  async list(owner) {
    let all = [];
    try { all = await this.run('readonly', s => s.getAll()); } catch (e) { /* storage unavailable */ }
    return all.concat(this.memory).filter(f => f.owner === owner).sort((a, b) => a.at < b.at ? -1 : 1);
  },
  async remove(id) {
    this.memory = this.memory.filter(f => f.id !== id);
    try { await this.run('readwrite', s => s.delete(id)); } catch (e) { /* storage unavailable */ }
  },
};

// A page kept by the Back button may be out of date, so load it again.
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

// ---------- Map ----------

function makeMap(id) {
  const KEY = 'hermesPreviewSatellite';
  const map = L.map(id).setView([30.4243, -87.2170], 13);
  const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' });
  const dark = L.layerGroup([L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 16, attribution: 'Tiles &copy; Esri' }), L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 16, attribution: '' })]);
  const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: 'Tiles &copy; Esri' });
  let on = false;
  try { on = localStorage.getItem(KEY) === '1'; } catch (e) { /* not saved */ }
  let base = null;
  // Satellite when chosen; otherwise a dark map in dark mode and a street map in light mode.
  const show = () => {
    const want = on ? sat : (document.documentElement.classList.contains('dark') ? dark : street);
    if (want === base) return;
    if (base) map.removeLayer(base);
    want.addTo(map);
    base = want;
  };
  const Toggle = L.Control.extend({
    options: { position: 'bottomleft' },
    onAdd() {
      const cb = h('input', { type: 'checkbox', id: 'satToggle' });
      cb.checked = on;
      cb.addEventListener('change', () => {
        on = cb.checked;
        try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* not saved */ }
        show();
      });
      const box = h('label', { class: 'basemap' }, cb, h('span', {}, 'Satellite imagery'));
      L.DomEvent.disableClickPropagation(box);
      return box;
    },
  });
  map.addControl(new Toggle());
  show();
  new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  // The grab bar hides the map so the list fills the screen. Tap it again to bring the map back.
  // The grab bar has three positions: split (default), full list and full map.
  // Tap it: split goes to full list; full list or full map goes back to split.
  // Drag it up to reach the full list, or down to reach the full map.
  // Drag it back near where it started to return to split.
  const grab = $('grab');
  if (grab) {
    const mod = grab.closest('.module'), sheet = grab.closest('.sheet');
    let state = 'split', startY = 0, startH = 0, dragging = false, moved = false, justDragged = false;
    const showState = s => {
      mod.classList.remove('state-list', 'state-map');
      if (s !== 'split') mod.classList.add('state-' + s);
    };
    const place = s => {
      state = s;
      showState(s);
      sheet.style.height = '';
      sheet.style.maxHeight = '';
      grab.setAttribute('aria-label', s === 'split' ? 'Map and list. Tap for full list.' :
        s === 'list' ? 'Full list. Tap to go back to the map and list.' : 'Full map. Tap to go back to the map and list.');
      map.invalidateSize();
    };
    // Heights of the three positions, in pixels.
    const anchors = () => {
      const top = mod.getBoundingClientRect().height;
      return { list: top, split: top * 0.48, map: grab.getBoundingClientRect().height + 2 };
    };
    grab.addEventListener('pointerdown', e => {
      dragging = true; moved = false;
      startY = e.clientY;
      startH = sheet.getBoundingClientRect().height;
      try { grab.setPointerCapture(e.pointerId); } catch (err) { /* not needed */ }
    });
    grab.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dy = e.clientY - startY;
      if (!moved && Math.abs(dy) < 6) return;
      if (!moved) showState('split');   // show the list while it is being dragged
      moved = true;
      const an = anchors();
      sheet.style.maxHeight = 'none';
      sheet.style.height = Math.max(an.map, Math.min(an.list, startH - dy)) + 'px';
      map.invalidateSize();
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      if (!moved) return;   // a tap: the click handler does the work
      justDragged = true;
      const h = sheet.getBoundingClientRect().height, an = anchors();
      const dList = Math.abs(h - an.list), dSplit = Math.abs(h - an.split), dMap = Math.abs(h - an.map);
      place(dList <= dSplit && dList <= dMap ? 'list' : (dMap <= dSplit ? 'map' : 'split'));
    };
    grab.addEventListener('pointerup', release);
    grab.addEventListener('pointercancel', release);
    grab.addEventListener('click', () => {
      if (justDragged) { justDragged = false; return; }
      place(state === 'split' ? 'list' : 'split');
    });
  }
  new ResizeObserver(() => map.invalidateSize()).observe($(id));
  return map;
}

// ---------- Detail screen ----------
// Opening a record adds a step to the phone's history, so the phone's own Back button closes the record.

const dirty = new Set();   // forms with typing that has not been saved
let detailOpen = false;
let onDetailClosed = () => {};

function watch(form, inputs, mark) {
  const set = () => { dirty.add(form); if (mark) mark(true); };
  inputs.forEach(i => { i.addEventListener('input', set); i.addEventListener('change', set); });
  return () => { dirty.delete(form); if (mark) mark(false); };
}

const okToLeave = () => !dirty.size || confirm('You have changes that are not saved. Leave without saving?');

function openDetail(title, ...body) {
  dirty.clear();
  const d = $('detail');
  d.replaceChildren(
    h('div', { class: 'top' }, h('strong', {}, title),
      h('button', { type: 'button', onclick: () => history.back() }, 'Close')),
    h('div', { class: 'body' }, ...body));
  d.classList.add('open');
  d.scrollTop = 0;
  if (!detailOpen) { detailOpen = true; history.pushState({ detail: 1 }, ''); }
}

window.addEventListener('popstate', () => {
  if (!detailOpen) return;
  if (closeOverlay) { closeOverlay(); history.pushState({ detail: 1 }, ''); return; }
  if (!okToLeave()) { history.pushState({ detail: 1 }, ''); return; }
  dirty.clear();
  detailOpen = false;
  $('detail').classList.remove('open');
  $('detail').replaceChildren();
  onDetailClosed();
});
window.addEventListener('beforeunload', e => { if (dirty.size) e.preventDefault(); });

// ---------- Camera and photos ----------

let closeOverlay = null;   // closes the camera or the full-screen photo, whichever is showing

// Burned into the photo: intersection name, then date and time, in the bottom left corner.
function drawOverlay(ctx, w, hgt, name, time) {
  let fs = Math.max(14, Math.round(Math.min(w, hgt) * 0.045));
  const font = () => { ctx.font = '700 ' + fs + 'px Montserrat, Arial, sans-serif'; };
  font();
  const widest = () => Math.max(ctx.measureText(name).width, ctx.measureText(time).width);
  while (fs > 10 && widest() + fs * 1.4 > w) { fs -= 1; font(); }
  const pad = Math.round(fs * 0.6);
  const line = Math.round(fs * 1.35);
  const boxH = line * 2 + pad;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, hgt - boxH, Math.min(w, widest() + pad * 2), boxH);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, pad, hgt - boxH + pad / 2 + line / 2);
  ctx.fillText(time, pad, hgt - boxH + pad / 2 + line * 1.5);
}

function toJpeg(source, w, hgt, stamp) {
  return new Promise((resolve, reject) => {
    const scale = Math.min(1, 2048 / Math.max(w, hgt));
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale);
    c.height = Math.round(hgt * scale);
    const ctx = c.getContext('2d');
    ctx.drawImage(source, 0, 0, c.width, c.height);
    if (stamp) drawOverlay(ctx, c.width, c.height, stamp.name, stampText(stamp.at));
    c.toBlob(b => b ? resolve(b) : reject(new Error('Could not process the photo.')), 'image/jpeg', 0.88);
  });
}

function fileToJpeg(file, stamp) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      toJpeg(img, img.naturalWidth, img.naturalHeight, stamp).then(resolve, reject)
        .finally(() => URL.revokeObjectURL(url));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo. Try a JPG or PNG.')); };
    img.src = url;
  });
}

// Live camera. If the browser will not allow it, the phone's own camera app opens instead.
async function openCamera(siteName, useCameraApp, onPhoto) {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext)) return useCameraApp();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
  } catch (e) {
    // Camera blocked in this browser: open the phone's own camera with no message.
    return useCameraApp();
  }
  const video = h('video', { autoplay: '', playsinline: '', muted: '' });
  video.muted = true;
  video.srcObject = stream;
  const time = h('div', {}, stampText(new Date()));
  const label = h('div', { class: 'ov' }, h('div', {}, siteName), time);
  const shot = h('img', { class: 'hidden', alt: 'Photo just taken' });
  const bCapture = h('button', { class: 'gold', type: 'button' }, 'Capture');
  const bUse = h('button', { class: 'gold hidden', type: 'button' }, 'Use photo');
  const bRetake = h('button', { class: 'alt hidden', type: 'button' }, 'Retake');
  const bCancel = h('button', { class: 'danger', type: 'button' }, 'Cancel');
  const timer = setInterval(() => { time.textContent = stampText(new Date()); }, 500);
  const modal = h('div', { class: 'cam' },
    h('div', { class: 'cam-stage' }, h('div', { class: 'cam-frame' }, video, shot, label)),
    h('div', { class: 'cam-bar' }, bCapture, bUse, bRetake, bCancel));
  let taken = null;
  const review = on => {
    [shot, bUse, bRetake].forEach(e => e.classList.toggle('hidden', !on));
    [video, label, bCapture].forEach(e => e.classList.toggle('hidden', on));
  };
  const dropShot = () => { if (taken) URL.revokeObjectURL(shot.src); taken = null; };
  closeOverlay = () => {
    clearInterval(timer);
    stream.getTracks().forEach(t => t.stop());
    dropShot();
    modal.remove();
    closeOverlay = null;
  };
  document.body.append(modal);
  video.play().catch(() => {});

  bCancel.onclick = () => closeOverlay();
  bRetake.onclick = () => { dropShot(); review(false); };
  bCapture.onclick = async () => {
    if (!video.videoWidth) return notify('The camera is still starting. Try again in a moment.', true);
    const at = new Date();
    try {
      const blob = await toJpeg(video, video.videoWidth, video.videoHeight, { name: siteName, at });
      taken = { blob, at };
      shot.src = URL.createObjectURL(blob);
      review(true);
    } catch (e) { notify(e.message, true); }
  };
  bUse.onclick = () => {
    const t = taken;
    closeOverlay();
    if (t) onPhoto(t.blob, t.at);
  };
}

function viewPhoto(url, caption) {
  const modal = h('div', { class: 'cam' },
    h('div', { class: 'cam-stage' }, h('img', { src: url, alt: caption || 'Photo' })),
    h('div', { class: 'cam-bar' }, h('button', { class: 'gold', type: 'button', onclick: () => closeOverlay() }, 'Close photo')));
  closeOverlay = () => { modal.remove(); closeOverlay = null; };
  document.body.append(modal);
}

// Photo list with add buttons. Only this block redraws, so typing elsewhere on the page is kept.
function photoBlock(owner, siteName, opts) {
  const listEl = h('div', {}, h('div', { class: 'small' }, 'Loading...'));
  const cap = h('input', { placeholder: 'Caption (optional)' });
  const camInput = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
  const picker = h('input', { type: 'file', accept: opts.pdf ? 'image/*,application/pdf' : 'image/*', class: 'hidden' });
  let urls = [];

  async function refresh() {
    const items = await Files.list(owner);
    urls.forEach(u => URL.revokeObjectURL(u));
    urls = [];
    if (opts.onCount) opts.onCount(items.length);
    if (!items.length) return listEl.replaceChildren(h('div', { class: 'small' }, opts.pdf ? 'No photos or files yet.' : 'No photos yet.'));
    listEl.replaceChildren(...items.map(x => {
      const url = URL.createObjectURL(x.blob);
      urls.push(url);
      const isPdf = x.blob.type === 'application/pdf';
      return h('div', { class: 'att' },
        isPdf ? h('a', { href: url, target: '_blank' }, '📄 ' + x.name)
              : h('img', { class: 'thumb', src: url, alt: x.caption || 'Photo', onclick: () => viewPhoto(url, x.caption) }),
        x.caption && h('div', {}, x.caption),
        h('div', { class: 'small' }, 'Added by ' + x.by + ' ' + when(x.at)),
        !opts.readOnly && h('button', { class: 'alt', type: 'button', onclick: async () => {
          if (!confirm('Delete this photo or file?')) return;
          await Files.remove(x.id);
          if (opts.onChange) opts.onChange('Photo removed', x.name);
          refresh();
        } }, 'Delete'));
    }));
  }

  async function add(blob, name) {
    await Files.add({ owner, blob, name, caption: cap.value.trim(), by: ME, at: new Date().toISOString() });
    if (opts.onChange) opts.onChange('Photo added', cap.value.trim() || name);
    cap.value = '';
    await refresh();
    if (!$('toast')) notify('Photo added.');
  }
  const camName = at => 'field_' + stampText(at).replace(/[^0-9]/g, '') + '.jpg';

  camInput.addEventListener('change', async () => {
    const f = camInput.files[0];
    camInput.value = '';
    if (!f) return;
    const at = new Date();
    try { await add(await fileToJpeg(f, { name: siteName, at }), camName(at)); } catch (e) { notify(e.message, true); }
  });
  picker.addEventListener('change', async () => {
    const f = picker.files[0];
    picker.value = '';
    if (!f) return;
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    try {
      if (isPdf && opts.pdf) await add(new Blob([f], { type: 'application/pdf' }), f.name);
      else await add(await fileToJpeg(f), f.name);
    } catch (e) { notify(e.message, true); }
  });

  refresh();
  return h('div', {}, listEl,
    !opts.readOnly && h('div', { class: 'upload' }, field('Caption', cap),
      h('button', { class: 'gold wide', type: 'button',
        onclick: () => openCamera(siteName, () => camInput.click(), (blob, at) => add(blob, camName(at))) }, 'Take photo'),
      h('button', { class: 'alt wide', type: 'button', onclick: () => picker.click() }, opts.pdf ? 'Choose photo or PDF' : 'Choose a photo'),
      camInput, picker));
}

function unitTitle(u) { return u.approach ? u.label + ' · ' + APPROACH_FULL[u.approach] : u.label; }

// A new version is made only when something already filled in is changed or cleared.
// Filling in an empty box, and adding photos, do not make one.
function archive(rec, changed) {
  rec.history.unshift({ version: rec.version, replaced: new Date().toISOString(), by: ME, changed,
    state: copy({ units: rec.units, notes: rec.notes }) });
  rec.version += 1;
  rec.since = new Date().toISOString();
}



// Sync label, same look as on-prem. On the phone, "Synced" means saved on this phone.
// Nothing is sent to the cloud yet, so the tooltip says so.
const SYNC_ICON = {
  ok: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#2e7d32"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  busy: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="#f5b800" stroke-width="2.4" stroke-linecap="round" d="M20 12a8 8 0 0 1-13.7 5.6M4 12a8 8 0 0 1 13.7-5.6"/><path fill="#f5b800" d="M18 2.5v7h-7z"/><path fill="#f5b800" d="M6 21.5v-7h7z"/></svg>',
  warn: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f5b800"/><text x="12" y="17" text-anchor="middle" font-size="14" font-weight="800" fill="#0f2a52">!</text></svg>',
};
const SYNC_STATE = {
  ok: ['ok', 'Synced', 'Saved on this phone. Cloud sync is not connected in this preview.'],
  busy: ['spin', 'Syncing', 'Saving on this phone.'],
  warn: ['warn', 'Not synced', 'This phone would not save. Check private browsing and try again.'],
};
function setSync(kind) {
  const slot = document.getElementById('syncSlot');
  if (!slot) return;
  const [cls, label, detail] = SYNC_STATE[kind];
  slot.className = 'sync-ind ' + cls;
  slot.title = detail;
  slot.setAttribute('aria-label', label + '. ' + detail);
  slot.innerHTML = SYNC_ICON[kind] + '<span class="sync-text">' + label + '</span>';
}

// ================= Work Order Management =================

const WO_KEY = 'hermesPreviewOrders';

function seedOrders() {
  const mk = (n, site, title, category, priority, status, assigned, due, description, resolution) => ({
    id: n, number: 'WO-' + String(n).padStart(5, '0'), site, title, category, priority, status, assigned,
    due: dayFromNow(due), description, resolution: resolution || '', by: 'Sample Supervisor', at: agoIso(6),
    events: [{ at: agoIso(6), by: 'Sample Supervisor', action: 'Created', detail: category + ', ' + priority + ' priority at ' + siteOf(site).name }],
  });
  const gone = mk(90, '000002', 'Sample deleted order', 'Other', 'Low', 'Open', '', 20, 'Sample text.');
  gone.deleted = { by: 'Sample Supervisor', until: agoIso(-TRASH_DAYS) };
  return { next: 105, orders: [
    mk(101, '000001', 'Replace failed loop detector', 'Detector', 'High', 'Open', '', 14, 'Sample text: lane 2 detector not calling on the NB approach.'),
    mk(102, '000002', 'Cabinet door hinge repair', 'Cabinet', 'Normal', 'Resolved', 'Sample Tech B', -2, 'Sample text: door does not close fully.', 'Sample text: hinge replaced.'),
    mk(103, '000003', 'Clean signal heads', 'Signal issue', 'Low', 'Open', '', 30, 'Sample text: schedule with the next visit.'),
    mk(104, '000004', 'Replace pedestrian push button', 'Signal issue', 'Critical', 'In Progress', ME, -1, 'Sample text: parts ordered.'),
    gone] };
}

function initWorkOrders() {
  setSync('ok');
  const state = loadState(WO_KEY, seedOrders);
  const map = makeMap('map');
  const layer = L.layerGroup().addTo(map);
  const save = () => storeState(WO_KEY, state);
  const f = { status: 'open', mine: false, overdue: false, critical: false };

  state.orders = state.orders.filter(o => !o.deleted || new Date(o.deleted.until) > new Date());

  const live = () => state.orders.filter(o => !o.deleted);
  const isOpen = o => !DONE.includes(o.status);
  const isOverdue = o => !!o.due && isOpen(o) && o.due < isoDay(new Date());
  const log = (o, action, detail) => o.events.unshift({ at: new Date().toISOString(), by: ME, action, detail });

  $('status').replaceChildren(h('option', { value: '' }, 'All statuses'), h('option', { value: 'open' }, 'Open (not done)'),
    ...STATUSES.map(s => h('option', { value: s }, s)), h('option', { value: 'deleted' }, 'Deleted'));

  function chips() {
    const on = (k, v) => () => {
      f.mine = f.overdue = f.critical = false;
      f.status = k === 'all' ? '' : 'open';
      if (v) f[k] = true;
      render();
    };
    const open = live().filter(isOpen);
    const none = !f.mine && !f.overdue && !f.critical;
    const chip = (text, k, v, active, cls) => h('button', { type: 'button', class: 'chip ' + (cls || '') + (active ? ' on' : ''), onclick: on(k, v) }, text);
    $('chips').replaceChildren(
      chip('Open: ' + open.length, 'open', false, f.status === 'open' && none),
      chip('Mine: ' + open.filter(o => o.assigned === ME).length, 'mine', true, f.mine),
      chip('Overdue: ' + open.filter(isOverdue).length, 'overdue', true, f.overdue, 'over'),
      chip('Critical: ' + open.filter(o => o.priority === 'Critical').length, 'critical', true, f.critical, 'crit'),
      chip('Show all', 'all', false, f.status === '' && none));
  }

  function row(o) {
    return h('div', { class: 'item', role: 'button', tabindex: '0', onclick: () => showOrder(o) },
      h('div', { class: 'txt' },
        h('div', { class: 'r1' }, h('span', { class: 't' }, o.number + '  ' + o.title), badge(o.priority, prioClass(o.priority))),
        h('div', { class: 's' }, siteOf(o.site).name + ' · ' + o.category),
        h('div', { class: 's' }, agencyName(siteOf(o.site).agency)),
        h('div', { class: 's' }, badge(o.status, statusClass(o.status)), ' ', o.assigned ? 'Assigned: ' + o.assigned : 'Unassigned',
          isOverdue(o) && h('strong', { class: 'late' }, ' · OVERDUE'))));
  }

  function deletedRow(o) {
    return h('div', { class: 'item' }, h('div', { class: 'txt' },
      h('div', { class: 't' }, o.number + '  ' + o.title),
      h('div', { class: 's' }, siteOf(o.site).name + ' · deleted by ' + o.deleted.by),
      h('div', { class: 's' }, 'Restore until ' + when(o.deleted.until)),
      h('button', { class: 'gold', type: 'button', onclick: () => {
        delete o.deleted;
        log(o, 'Restored', 'Taken back out of the Deleted list');
        save();
        f.status = 'open';
        render();
        notify(o.number + ' restored.');
      } }, 'Restore')));
  }

  function render() {
    $('status').value = f.status;
    chips();
    layer.clearLayers();
    if (f.status === 'deleted') {
      const gone = state.orders.filter(o => o.deleted);
      $('list').replaceChildren(h('div', { class: 'small count' }, gone.length + ' deleted work order(s). Restore within ' + TRASH_DAYS + ' days.'), ...gone.map(deletedRow));
      return;
    }
    const q = $('search').value.trim().toLowerCase();
    const items = live().filter(o =>
      (f.status === '' || (f.status === 'open' ? isOpen(o) : o.status === f.status)) &&
      (!f.mine || o.assigned === ME) && (!f.overdue || isOverdue(o)) && (!f.critical || o.priority === 'Critical') &&
      agencyMatch((siteOf(o.site) || {}).agency) &&
      (!q || woSearchText(o).includes(q)))
      .sort((a, b) => b.id - a.id);
    $('list').replaceChildren(h('div', { class: 'small count' }, items.length + ' work order(s)'), ...items.map(row));
    SITES.forEach(s => {
      const here = items.filter(o => o.site === s.id);
      if (!here.length) return;
      const top = PRIORITIES[Math.max(...here.map(o => PRIORITIES.indexOf(o.priority)))].toLowerCase();
      const icon = L.divIcon({ className: '', iconSize: [34, 34], iconAnchor: [17, 17],
        html: '<div class="wo-pin wo-' + top + (here.some(isOverdue) ? ' wo-od' : '') + '">' + here.length + '</div>' });
      const m = L.marker([s.lat, s.lon], { icon, title: s.name }).addTo(layer);
      if (here.length === 1) m.on('click', () => showOrder(here[0]));
      else m.bindPopup(() => h('div', {}, h('strong', {}, s.name), ...here.map(o =>
        h('div', { class: 'mp-row', onclick: () => { map.closePopup(); showOrder(o); } }, h('strong', {}, o.number), ' ' + o.title))));
    });
  }

  function showNew() {
    const i = {
      site: mkSelect(SITES.map(s => [s.id, s.name]), '', 'Choose an intersection'),
      title: h('input', { placeholder: 'e.g. Detector not calling on NB' }),
      category: mkSelect(CATEGORIES, 'Signal issue'), priority: mkSelect(PRIORITIES, 'Normal'),
      assigned: mkSelect(PEOPLE, '', 'Unassigned'), due: h('input', { type: 'date' }),
      description: h('textarea', { rows: 4, placeholder: 'What was observed and what has been checked' }),
    };
    const create = () => {
      if (!i.site.value) return notify('Choose an intersection.', true);
      if (!i.title.value.trim()) return notify('Enter a title.', true);
      const n = state.next++;
      const o = { id: n, number: 'WO-' + String(n).padStart(5, '0'), site: i.site.value, title: i.title.value.trim(),
        category: i.category.value, priority: i.priority.value, status: i.assigned.value ? 'Assigned' : 'Open',
        assigned: i.assigned.value, due: i.due.value, description: i.description.value.trim(), resolution: '',
        by: ME, at: new Date().toISOString(), events: [] };
      log(o, 'Created', o.category + ', ' + o.priority + ' priority at ' + siteOf(o.site).name);
      state.orders.push(o);
      if (!save()) return;
      showOrder(o);
      notify('Created ' + o.number + '. You can add photos now.');
    };
    openDetail('New work order',
      h('div', { class: 'panel' },
        field('Intersection', i.site), field('Title', i.title),
        h('div', { class: 'fields' }, field('Category', i.category), field('Priority', i.priority),
          field('Assign to', i.assigned), field('Due date', i.due)),
        field('Description', i.description),
        h('button', { class: 'gold wide', type: 'button', onclick: create }, 'Create work order')));
    watch('new', Object.values(i));
  }

  // After a resolution is written, the tech can update the component it was about.
  // Replacing a filled-in value keeps a version of the intersection, the same as Asset Management.
  function assetPanel(o) {
    const am = loadState(AM_KEY, seedAssets);
    const rec = am.sites[o.site];
    const sel = mkSelect(rec.units.map(u => [u.uid, unitTitle(u)]), '', 'Choose a component (or skip)');
    const inp = {};
    FIELDS.forEach(([k, label, type]) => {
      inp[k] = type === 'number' ? h('input', { type, inputmode: 'decimal', min: '0', step: 'any' }) : h('input', { type });
    });
    const cond = mkSelect(SCORES, '');
    const unitOf = () => rec.units.find(u => u.uid === sel.value);
    sel.onchange = () => {
      const u = unitOf();
      FIELDS.forEach(([k]) => { inp[k].value = u ? u[k] : ''; });
      cond.value = u ? u.condition_score : '';
      // A component selected for update is being replaced, so its install date is today.
      if (u) inp.install_date.value = isoDay(new Date());
    };
    const saveToAsset = () => {
      const u = unitOf();
      if (!u) return notify('Choose a component first.', true);
      const next = { condition_score: cond.value };
      const names = { condition_score: 'Condition' };
      FIELDS.forEach(([k, l]) => { next[k] = inp[k].value.trim(); names[k] = l; });
      const changes = Object.keys(next).map(k => ({ k, l: names[k], a: u[k], b: next[k] })).filter(c => c.a !== c.b);
      if (!changes.length) return notify('Nothing changed.');
      const replaced = changes.filter(c => c.a !== '');
      if (replaced.length) archive(rec, unitTitle(u) + ': ' + replaced.map(c => c.l + ": '" + c.a + "' -> '" + c.b + "'").join('; '));
      changes.forEach(c => { u[c.k] = c.b; });
      u.edited = { by: ME, at: new Date().toISOString() };
      if (!storeState(AM_KEY, am)) return;
      log(o, 'Asset updated', unitTitle(u) + ' at ' + siteOf(o.site).name);
      save();
      notify('Asset updated' + (replaced.length ? '. New version v' + rec.version + ' created.' : '.'));
      showOrder(o);
    };
    return h('div', { class: 'panel' }, h('h3', {}, 'Update an asset from this order'),
      h('div', { class: 'small' }, 'Changes to filled-in fields are kept as a new version in Asset Management.'),
      field('Component', sel),
      h('div', { class: 'fields' }, ...FIELDS.map(([k, l]) => field(l, inp[k])), field('Condition (0–5)', cond)),
      h('button', { class: 'gold wide', type: 'button', onclick: saveToAsset }, 'Save to asset'));
  }

  function showOrder(o) {
    const s = siteOf(o.site);
    const i = {
      title: h('input', {}), category: mkSelect(CATEGORIES, o.category), priority: mkSelect(PRIORITIES, o.priority),
      status: mkSelect(STATUSES, o.status), assigned: mkSelect(PEOPLE, o.assigned, 'Unassigned'),
      due: h('input', { type: 'date' }), description: h('textarea', { rows: 3 }),
      resolution: h('textarea', { rows: 3, placeholder: 'Required before marking Resolved' }),
    };
    ['title', 'due', 'description', 'resolution'].forEach(k => { i[k].value = o[k]; });
    const names = { title: 'Title', category: 'Category', priority: 'Priority', status: 'Status', assigned: 'Assigned to',
                    due: 'Due date', description: 'Description', resolution: 'Resolution' };
    const heading = h('h2', {});
    const tags = h('div', { class: 'tags' });
    const timeline = h('div', {});
    const unsaved = h('span', { class: 'unsaved hidden' }, 'Not saved');
    const refresh = () => {
      heading.textContent = o.title;
      tags.replaceChildren(badge(o.status, statusClass(o.status)), badge(o.priority, prioClass(o.priority)),
        isOverdue(o) ? h('strong', { class: 'late' }, 'OVERDUE: due ' + o.due) : '');
      timeline.replaceChildren(...o.events.map(e => h('div', { class: 'ev' },
        h('div', { class: 'small' }, when(e.at) + ' · ' + e.by), h('strong', {}, e.action + ': '), e.detail)));
    };
    const saveOrder = () => {
      const v = Object.fromEntries(Object.keys(names).map(k => [k, i[k].value.trim()]));
      if (!v.title) return notify('Enter a title.', true);
      if (v.status === 'Resolved' && !v.resolution) return notify('Write a resolution before marking this order Resolved.', true);
      Object.keys(names).filter(k => v[k] !== o[k]).forEach(k => {
        log(o, names[k], k === 'description' || k === 'resolution' ? 'Updated' : (o[k] || 'none') + ' -> ' + (v[k] || 'none'));
        o[k] = v[k];
      });
      if (!save()) return;
      clean();
      showOrder(o);
      notify('Saved.');
    };
    const note = h('textarea', { rows: 2, placeholder: 'Add an update, site visit, or finding' });
    openDetail(o.number, heading,
      h('div', { class: 'small' }, s.name), h('div', { class: 'small' }, agencyName(s.agency)),
      h('div', { class: 'small' }, 'Opened by ' + o.by + ' ' + when(o.at)), tags,
      h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h3', {}, 'Details'), unsaved),
        field('Title', i.title),
        h('div', { class: 'fields' }, field('Status', i.status), field('Priority', i.priority), field('Category', i.category),
          field('Assigned to', i.assigned), field('Due date', i.due)),
        field('Description', i.description), field('Resolution', i.resolution),
        h('button', { class: 'gold wide', type: 'button', onclick: saveOrder }, 'Save changes')),
      (o.resolution ? assetPanel(o) : ''),
    h('div', { class: 'panel' }, h('h3', {}, 'Photos'),
        photoBlock('wo:' + o.id, s.name, { onChange: (a, d) => { log(o, a, d); save(); refresh(); } })),
      h('div', { class: 'panel' }, h('h3', {}, 'Add an update'), note,
        h('button', { class: 'alt wide', type: 'button', onclick: () => {
          if (!note.value.trim()) return notify('Type an update first.', true);
          log(o, 'Update', note.value.trim());
          if (!save()) return;
          note.value = '';
          cleanNote();
          refresh();
          notify('Update added.');
        } }, 'Add update')),
      h('div', { class: 'panel' }, h('h3', {}, 'Timeline'), timeline),
      h('button', { class: 'danger wide', type: 'button', onclick: () => {
        if (!confirm('Delete ' + o.number + '? It can be restored from the Deleted list for ' + TRASH_DAYS + ' days.')) return;
        o.deleted = { by: ME, until: agoIso(-TRASH_DAYS) };
        log(o, 'Deleted', 'Can be restored from the Deleted list for ' + TRASH_DAYS + ' days');
        save();
        dirty.clear();
        history.back();
        notify(o.number + ' moved to Deleted.');
      } }, 'Delete work order'));
    const clean = watch('order', Object.values(i), on => unsaved.classList.toggle('hidden', !on));
    const cleanNote = watch('note', [note]);
    refresh();
  }

  $('status').onchange = () => { f.status = $('status').value; f.mine = f.overdue = f.critical = false; render(); };
  $('agency').onchange = render;
  $('search').oninput = render;
  $('newBtn').onclick = showNew;
  onDetailClosed = render;
  render();
}

// ================= Asset Management =================

const AM_KEY = 'hermesPreviewAssets';

function blankUnit(key, label, approach) {
  return { uid: (approach ? approach + ':' : '') + key, key, label, approach: approach || '',
    install_date: '', life_years: '', model: '', equip_type: '', serial_number: '', condition_score: '', edited: null };
}

// Same naming and order rules as on-prem: controller__2 is the second controller.
const COMP_INDEX = Object.fromEntries(COMPONENTS.map(([k], i) => [k, i]));
function groupOf(key) { return key.startsWith('detection_camera') ? 'detection_camera_1' : key.split('__')[0]; }
function numOf(key) {
  if (key.startsWith('detection_camera')) return Number(key.split('_').pop());
  const parts = key.split('__');
  return parts.length > 1 ? Number(parts[1]) : 1;
}
function orderUnits(units) {
  const apIndex = a => APPROACHES.indexOf(a);
  const compIndex = k => (k in COMP_INDEX ? COMP_INDEX[k] : 99);
  return units.slice().sort((a, b) => compIndex(groupOf(a.key)) - compIndex(groupOf(b.key)) ||
    numOf(a.key) - numOf(b.key) || apIndex(a.approach) - apIndex(b.approach));
}
// Adds a component. Always saves a version first (the version holds the list before the add).
function addUnit(rec, u, changed) {
  archive(rec, changed);
  rec.units = orderUnits(rec.units.concat([u]));
}

function seedAssets() {
  const sites = {};
  SITES.forEach((s, n) => {
    const units = [];
    COMPONENTS.forEach(([key, label, per]) => (per ? APPROACHES : ['']).forEach(a => units.push(blankUnit(key, label, a))));
    const set = (uid, v) => Object.assign(units.find(u => u.uid === uid), v, { edited: { by: 'Sample Editor', at: agoIso(12) } });
    set('mast_arm', { install_date: '2015-06-01', life_years: '25', model: 'Sample Pole', equip_type: 'Mast arm', condition_score: '4' });
    set('cabinet', { install_date: '2016-04-18', life_years: '20', model: 'Sample Cabinet', serial_number: 'SAMPLE-10' + n, condition_score: '3' });
    if (n < 2) {
      set('controller', { install_date: '2018-09-05', life_years: '10', model: 'Sample Controller 1', serial_number: 'SAMPLE-20' + n, condition_score: '3' });
      set('detection_camera_1', { install_date: '2019-03-10', life_years: '10', model: 'Sample Camera', condition_score: '3' });
      set('NB:signal_heads', { install_date: '2017-08-22', life_years: '15', model: 'Sample Head', condition_score: '5' });
    }
    const rec = { units, notes: { [OVERALL]: { text: 'Sample text only.', by: 'Sample Editor', at: agoIso(12) } },
      version: 1, since: agoIso(30), history: [] };
    if (n === 0) {   // start one intersection at v2 so there is an older version to look at
      rec.history.push({ version: 1, replaced: agoIso(7), by: 'Sample Editor',
        changed: "Controller: Model: 'Sample Controller 1' -> 'Sample Controller 2'", state: copy({ units, notes: rec.notes }) });
      Object.assign(units.find(u => u.uid === 'controller'), { model: 'Sample Controller 2', edited: { by: 'Sample Editor', at: agoIso(7) } });
      rec.version = 2;
      rec.since = agoIso(7);
    }
    sites[s.id] = rec;
  });
  return { sites };
}

function initAssets() {
  setSync('ok');
  const state = loadState(AM_KEY, seedAssets);
  const map = makeMap('map');
  const layer = L.layerGroup().addTo(map);
  const save = () => storeState(AM_KEY, state);
  const icon = L.divIcon({ className: '', iconSize: [14, 30], iconAnchor: [7, 15],
    html: '<div class="sig"><i class="r"></i><i class="y"></i><i class="g"></i></div>' });

  function ageText(u) {
    if (!u.install_date) return 'Age: enter install date';
    const age = (Date.now() - new Date(u.install_date + 'T00:00')) / (365.25 * 864e5);
    return 'Age ' + age.toFixed(1) + ' yrs' + (u.life_years !== '' ? ' · ' + (u.life_years - age).toFixed(1) + ' yrs left' : '');
  }

  function showSite(s, viewing) {
    const rec = state.sites[s.id];
    const old = viewing && rec.history.find(x => x.version === viewing);
    const shown = old ? old.state : rec;
    const readOnly = !!old;
    const vbar = h('div', { class: 'vbar' });

    function drawVersions() {
      const sel = h('select', { id: 'version' },
        h('option', { value: rec.version }, 'v' + rec.version + ' · since ' + shortDate(rec.since) + ' (current)'),
        ...rec.history.map(x => h('option', { value: x.version }, 'v' + x.version + ' · replaced ' + shortDate(x.replaced) + ' by ' + x.by)));
      const now = old ? old.version : rec.version;
      sel.value = String(now);
      sel.onchange = () => {
        if (!okToLeave()) { sel.value = String(now); return; }
        const n = Number(sel.value);
        showSite(s, n === rec.version ? 0 : n);
      };
      vbar.replaceChildren(field('Version', sel), readOnly ? h('div', { class: 'small' },
        'Read only. This is how the intersection looked before the change: ' + old.changed + '. ',
        h('button', { class: 'gold wide', type: 'button', onclick: () => showSite(s) }, 'Back to current')) : '');
    }

    function saved(before, msg) {
      if (!save()) return false;
      drawVersions();
      notify(rec.version > before ? msg + ' New version v' + rec.version + ' created.' : msg);
      return true;
    }

    function notesBlock(uid, name, mark) {
      const n = () => shown.notes[uid] || { text: '' };
      const ta = h('textarea', { rows: 2, placeholder: 'Notes for ' + name });
      ta.value = n().text;
      const by = h('div', { class: 'small' });
      const who = () => { by.textContent = n().by ? 'Last edited by ' + n().by + ' ' + when(n().at) : ''; };
      who();
      const clean = watch('notes:' + uid, [ta], mark);
      return h('div', {}, h('h4', {}, 'Notes'), ta, by,
        !readOnly && h('button', { class: 'alt wide', type: 'button', onclick: () => {
          const text = ta.value.trim(), was = n().text, before = rec.version;
          if (text === was) { clean(); return notify('Nothing changed.'); }
          if (was) archive(rec, 'notes changed (' + name + ')');
          rec.notes[uid] = { text, by: ME, at: new Date().toISOString() };
          if (saved(before, 'Notes saved.')) { clean(); who(); }
        } }, 'Save notes'));
    }

    function card(u) {
      const inputs = {};
      const grid = h('div', { class: 'fields' });
      FIELDS.forEach(([k, label, type]) => {
        inputs[k] = h('input', type === 'number' ? { type, inputmode: 'decimal', min: '0', step: 'any' } : { type, autocomplete: 'off' });
        inputs[k].value = u[k];
        grid.append(field(label, inputs[k]));
      });
      inputs.condition_score = mkSelect(SCORES, u.condition_score);
      grid.append(field('Condition (0–5)', inputs.condition_score));

      const sub = h('div', { class: 'small' });
      const cond = h('span', {});
      const by = h('div', { class: 'small' });
      const unsaved = h('span', { class: 'unsaved hidden' }, 'Not saved');
      const mark = () => unsaved.classList.toggle('hidden', !dirty.has('unit:' + u.uid) && !dirty.has('notes:' + u.uid));
      let photos = 0;
      const refresh = () => {
        const empty = FIELDS.every(([k]) => u[k] === '') && u.condition_score === '';
        sub.textContent = (empty ? 'Nothing entered yet' : ageText(u)) + (photos ? ' · ' + photos + ' photo/file' + (photos > 1 ? 's' : '') : '');
        const sc = SCORES.find(x => x[0] === u.condition_score);
        cond.replaceChildren(u.condition_score === '' ? '' : badge(sc[1], 'c' + u.condition_score));
        by.textContent = u.edited ? 'Last edited by ' + u.edited.by + ' ' + when(u.edited.at) : 'No changes recorded yet';
      };
      const clean = watch('unit:' + u.uid, Object.values(inputs), mark);
      const saveUnit = () => {
        if (inputs.life_years.validity.badInput || Number(inputs.life_years.value) < 0) return notify('Life expectancy must be a number.', true);
        const changes = [...FIELDS.map(([k, l]) => [k, l]), ['condition_score', 'Condition']]
          .map(([k, l]) => ({ k, l, a: u[k], b: inputs[k].value.trim() })).filter(c => c.a !== c.b);
        if (!changes.length) { clean(); return notify('Nothing changed.'); }
        const before = rec.version;
        const replaced = changes.filter(c => c.a !== '');
        if (replaced.length) archive(rec, unitTitle(u) + ': ' + replaced.map(c => c.l + ": '" + c.a + "' -> '" + c.b + "'").join('; '));
        changes.forEach(c => { u[c.k] = c.b; });
        u.edited = { by: ME, at: new Date().toISOString() };
        if (saved(before, unitTitle(u) + ' saved.')) { clean(); refresh(); }
      };
      const removeUnit = () => {
        if (!confirm('Delete ' + unitTitle(u) + '? A version of this intersection is saved first.')) return;
        const before = rec.version;
        archive(rec, unitTitle(u) + ' deleted');
        rec.units = rec.units.filter(x => x !== u);
        delete rec.notes[u.uid];
        if (!saved(before, u.label + ' deleted.')) return;
        dirty.delete('unit:' + u.uid);
        dirty.delete('notes:' + u.uid);
        box.remove();
      };

      const box = h('details', { class: 'panel unit' });
      const body = h('div', { class: 'unit-body' });
      box.append(h('summary', {}, h('div', { class: 'unit-name' }, h('strong', {}, unitTitle(u)), sub), unsaved, cond), body);
      const photoPart = photoBlock('am:' + s.id + ':' + u.uid, s.name,
        { pdf: true, readOnly, onCount: n => { photos = n; refresh(); } });
      body.append(grid,
        by,
        readOnly ? '' : h('button', { class: 'gold wide', type: 'button', onclick: saveUnit }, 'Save'),
        notesBlock(u.uid, unitTitle(u), mark),
        h('h4', {}, 'Photos and PDFs'), photoPart,
        !readOnly ? h('button', { class: 'danger wide', type: 'button', onclick: removeUnit }, 'Delete ' + unitTitle(u)) : '');
      refresh();
      return box;
    }

    const cards = h('div', {}, ...shown.units.map(card));
    const isDet = u => u.key.startsWith('detection_camera');

    // Add a component from the list. Adding always saves a version first.
    function addComponent(key, ap) {
      if (!okToLeave()) return;
      const comp = COMPONENTS.find(x => x[0] === key);
      const approach = comp[2] ? ap : '';
      const same = rec.units.filter(u => groupOf(u.key) === key && u.approach === approach);
      let newKey, label;
      if (key === 'detection_camera_1') {
        // Detection cameras are numbered 1, 2, 3 ...
        const n = Math.max(0, ...rec.units.filter(isDet).map(u => numOf(u.key))) + 1;
        newKey = 'detection_camera_' + n;
        label = 'Detection Camera ' + n;
      } else {
        const hasBase = same.some(u => u.key === key);
        newKey = hasBase ? key + '__' + (Math.max(...same.map(u => numOf(u.key))) + 1) : key;
        const n = numOf(newKey);
        label = n > 1 ? comp[1] + ' ' + n : comp[1];
      }
      const u = Object.assign(blankUnit(newKey, label, approach), { custom: true });
      const before = rec.version;
      addUnit(rec, u, unitTitle(u) + ' added');
      if (!saved(before, unitTitle(u) + ' added.')) return;
      showSite(s);
    }

    let addArea = '';
    if (!readOnly) {
      const typeSel = h('select', {}, ...COMPONENTS.map(([k, l]) => h('option', { value: k },
        k === 'detection_camera_1' ? 'Detection Camera' : l)));
      const apSel = h('select', {}, ...APPROACHES.map(a => h('option', { value: a }, a + ' · ' + APPROACH_FULL[a])));
      const apWrap = field('Approach', apSel);
      const syncApproach = () => {
        const c = COMPONENTS.find(x => x[0] === typeSel.value);
        apWrap.style.display = c && c[2] ? '' : 'none';
      };
      typeSel.onchange = syncApproach;
      syncApproach();
      addArea = h('div', { class: 'panel' }, h('h3', {}, 'Add a component'),
        h('div', { class: 'small' }, 'Pick from the list. Adding or deleting saves a version.'),
        field('Component', typeSel), apWrap,
        h('button', { class: 'gold wide', type: 'button', onclick: () => addComponent(typeSel.value, apSel.value) }, '+ Add'));
    }

    drawVersions();
    openDetail(s.name, vbar,
      h('div', { class: 'small idline' }, agencyName(s.agency) + '  |  Intersection ID ' + s.id + '  |  ' + s.lat.toFixed(6) + ', ' + s.lon.toFixed(6)),
      cards,
      addArea,
      h('div', { class: 'panel' }, h('h3', {}, 'Overall Notes'), notesBlock(OVERALL, 'this intersection'),
        h('h4', {}, 'Photos and PDFs'), photoBlock('am:' + s.id + ':' + OVERALL, s.name, { pdf: true, readOnly })));
    if (readOnly) $('detail').querySelectorAll('.body input, .body select, .body textarea').forEach(e => { if (!e.closest('.vbar')) e.disabled = true; });
  }

  function lastEdit(rec) {
    const all = rec.units.map(u => u.edited).concat(Object.values(rec.notes)).filter(e => e && e.at).map(e => e.at).sort();
    return all.length ? shortDate(all[all.length - 1]) : 'none';
  }

  function render() {
    const q = $('search').value.trim().toLowerCase();
    const hits = SITES.filter(s => agencyMatch(s.agency) && (!q || s.name.toLowerCase().includes(q) || s.id.includes(q)));
    layer.clearLayers();
    hits.forEach(s => L.marker([s.lat, s.lon], { icon, title: s.name }).on('click', () => showSite(s)).addTo(layer));
    $('list').replaceChildren(...hits.map(s => h('div', { class: 'item', role: 'button', tabindex: '0',
        onclick: () => { map.setView([s.lat, s.lon], 16); showSite(s); } },
      h('div', { class: 'sig' }, h('i', { class: 'r' }), h('i', { class: 'y' }), h('i', { class: 'g' })),
      h('div', { class: 'txt' }, h('div', { class: 't' }, s.name),
        h('div', { class: 's' }, 'Intersection ID ' + s.id + ' · v' + state.sites[s.id].version + ' · last edit ' + lastEdit(state.sites[s.id]))))));
  }

  $('search').oninput = render;
  $('agency').onchange = render;
  onDetailClosed = render;
  render();
}
