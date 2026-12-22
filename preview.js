// HERMES phone preview. SAMPLE DATA ONLY. Nothing here is a real intersection or work order.
const SAMPLE_SITES = [
  { id: '000001', name: 'Sample Intersection A', lat: 30.4213, lon: -87.2169, lastEdit: '12/16/2026' },
  { id: '000002', name: 'Sample Intersection B', lat: 30.4302, lon: -87.2051, lastEdit: '12/15/2026' },
  { id: '000003', name: 'Sample Intersection C', lat: 30.4105, lon: -87.2290, lastEdit: '12/14/2026' },
  { id: '000004', name: 'Sample Intersection D', lat: 30.4380, lon: -87.2240, lastEdit: '12/10/2026' },
];

const SAMPLE_WO = [
  { id: 'WO-00101', site: '000001', title: 'Replace failed loop detector', status: 'Open', priority: 'High', assigned: 'Sample Tech A', due: '01/15/2027', desc: 'Sample text: lane 2 detector not calling on the NB approach.' },
  { id: 'WO-00102', site: '000002', title: 'Cabinet door hinge repair', status: 'Resolved', priority: 'Medium', assigned: 'Sample Tech B', due: '12/20/2026', desc: 'Sample text: hinge replaced.' },
  { id: 'WO-00103', site: '000003', title: 'Clean signal heads', status: 'Open', priority: 'Low', assigned: 'Unassigned', due: '02/01/2027', desc: 'Sample text: schedule with the next visit.' },
  { id: 'WO-00104', site: '000004', title: 'Replace pedestrian push button', status: 'In progress', priority: 'High', assigned: 'Sample Tech A', due: '12/28/2026', desc: 'Sample text: parts ordered.' },
];
const SAMPLE_DELETED = [
  { id: 'WO-00090', site: '000002', title: 'Sample deleted order', restoreBy: '12/24/2026' },
];

const SAMPLE_UNITS = [
  { label: 'Mast Arm / Strain Pole', approach: '', install: '06/01/2015', life: 25, model: 'Sample Model', score: 4 },
  { label: 'Detection Camera 1', approach: 'EB', install: '03/10/2019', life: 10, model: 'Sample Camera', score: 3 },
  { label: 'Signal Head', approach: 'NB', install: '08/22/2017', life: 15, model: 'Sample Head', score: 5 },
];
const SAMPLE_VERSIONS = [
  { version: 2, label: 'v2 · since 12/16/2026 (current)' },
  { version: 1, label: 'v1 · replaced 12/15/2026 by Sample Editor' },
];

const SYNC_HTML = '<span class="sync"><span class="tick">&#10003;</span>Synced</span>';

function makeMap(id) {
  const map = L.map(id, { zoomControl: true }).setView([30.4213, -87.2169], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap',
  }).addTo(map);
  return map;
}

function esc(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function openDetail(html) {
  const d = document.getElementById('detail');
  d.innerHTML = html;
  d.classList.add('open');
  d.scrollTop = 0;
}
function closeDetail() { document.getElementById('detail').classList.remove('open'); }

// ----- Work orders page -----
function initWorkOrders() {
  const map = makeMap('map');
  const statusSel = document.getElementById('status');
  const list = document.getElementById('list');
  const search = document.getElementById('search');
  const markers = L.layerGroup().addTo(map);

  function siteOf(id) { return SAMPLE_SITES.find(s => s.id === id); }

  function showOrder(wo) {
    const s = siteOf(wo.site);
    openDetail(
      '<div class="top"><strong>' + esc(wo.id) + '</strong><button onclick="closeDetail()">Close</button></div>' +
      '<div class="body">' +
      '<div class="panel"><h3>' + esc(wo.title) + '</h3>' +
      '<div class="meta">' + esc(s.name) + ' · Site ' + esc(s.id) + '</div>' +
      '<span class="tag ' + (wo.status === 'Resolved' ? 'done' : '') + '">' + esc(wo.status) + '</span>' +
      '<span class="tag">' + esc(wo.priority) + '</span>' +
      '<div class="note">Assigned: ' + esc(wo.assigned) + ' · Due ' + esc(wo.due) + '</div>' +
      '<div class="note">' + esc(wo.desc) + '</div></div>' +
      '<div class="note">Sample only: editing is turned off in this preview.</div>' +
      '</div>');
  }

  function showDeleted(d) {
    openDetail(
      '<div class="top"><strong>' + esc(d.id) + '</strong><button onclick="closeDetail()">Close</button></div>' +
      '<div class="body"><div class="panel"><h3>' + esc(d.title) + '</h3>' +
      '<span class="tag del">Deleted</span>' +
      '<div class="note">Can be restored until ' + esc(d.restoreBy) + '.</div>' +
      '<button class="btn" disabled>Restore (sample only)</button></div></div>');
  }

  function render() {
    const mode = statusSel.value;
    const q = search.value.trim().toLowerCase();
    markers.clearLayers();
    list.innerHTML = '';
    if (mode === 'Deleted') {
      SAMPLE_DELETED.forEach(d => {
        const row = document.createElement('div');
        row.className = 'item';
        row.innerHTML = '<span class="pin" style="background:#a40000"></span><div class="txt"><div class="t">' +
          esc(d.title) + '</div><div class="s">' + esc(d.id) + ' · restore until ' + esc(d.restoreBy) + '</div></div>';
        row.onclick = () => showDeleted(d);
        list.appendChild(row);
      });
      return;
    }
    SAMPLE_WO.filter(w => (mode === 'All' || w.status === mode) &&
        (!q || w.title.toLowerCase().includes(q) || w.id.toLowerCase().includes(q)))
      .forEach(w => {
        const s = siteOf(w.site);
        const pin = L.circleMarker([s.lat, s.lon], {
          radius: 9, color: '#0f2a52', weight: 2,
          fillColor: w.status === 'Resolved' ? '#2e7d32' : '#f5b800', fillOpacity: 1,
        }).addTo(markers);
        pin.bindTooltip(w.id + ' · ' + s.name);
        pin.on('click', () => showOrder(w));
        const row = document.createElement('div');
        row.className = 'item';
        row.innerHTML = '<span class="pin' + (w.status === 'Resolved' ? ' done' : '') + '"></span>' +
          '<div class="txt"><div class="t">' + esc(w.title) + '</div><div class="s">' +
          esc(w.id) + ' · ' + esc(w.status) + ' · ' + esc(w.priority) + '</div></div>';
        row.onclick = () => { map.setView([s.lat, s.lon], 15); showOrder(w); };
        list.appendChild(row);
      });
  }

  statusSel.onchange = render;
  search.oninput = render;
  render();
}

// ----- Asset management page -----
function initAssets() {
  const map = makeMap('map');
  const list = document.getElementById('list');
  const search = document.getElementById('search');
  const markers = L.layerGroup().addTo(map);

  function showSite(s) {
    const units = SAMPLE_UNITS.map(u =>
      '<div class="panel unit"><h3>' + esc(u.label) + (u.approach ? ' · ' + esc(u.approach) : '') + '</h3>' +
      '<div class="row"><div><span>Install date</span><br>' + esc(u.install) + '</div>' +
      '<div><span>Life expectancy</span><br>' + u.life + ' yrs</div>' +
      '<div><span>Model</span><br>' + esc(u.model) + '</div>' +
      '<div><span>Condition</span><br>' + u.score + ' / 5</div></div></div>').join('');
    const versions = SAMPLE_VERSIONS.map(v => '<option>' + esc(v.label) + '</option>').join('');
    openDetail(
      '<div class="top"><strong>' + esc(s.name) + '</strong><button onclick="closeDetail()">Close</button></div>' +
      '<div class="body">' +
      '<div class="vbar"><label>Version</label><select>' + versions + '</select></div>' +
      '<div class="meta" style="font-size:12px;color:#55657d;margin:0 0 8px">Site ID ' + esc(s.id) + ' · ' +
      s.lat.toFixed(6) + ', ' + s.lon.toFixed(6) + '</div>' +
      units +
      '<div class="panel"><h3>Overall notes</h3><div class="note">Sample text only.</div></div>' +
      '<div class="note">Sample only: editing is turned off in this preview.</div></div>');
  }

  function render() {
    const q = search.value.trim().toLowerCase();
    markers.clearLayers();
    list.innerHTML = '';
    SAMPLE_SITES.filter(s => !q || s.name.toLowerCase().includes(q) || s.id.includes(q)).forEach(s => {
      L.circleMarker([s.lat, s.lon], {
        radius: 9, color: '#0f2a52', weight: 2, fillColor: '#f5b800', fillOpacity: 1,
      }).addTo(markers).bindTooltip(s.name).on('click', () => showSite(s));
      const row = document.createElement('div');
      row.className = 'item';
      row.innerHTML = '<span class="pin"></span><div class="txt"><div class="t">' + esc(s.name) +
        '</div><div class="s">ID ' + esc(s.id) + ' · last edit ' + esc(s.lastEdit) + '</div></div>';
      row.onclick = () => { map.setView([s.lat, s.lon], 16); showSite(s); };
      list.appendChild(row);
    });
  }

  search.oninput = render;
  render();
}
