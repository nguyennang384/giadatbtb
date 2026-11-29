// Bản đồ Leaflet (đã đóng gói sẵn trong vendor/). Nếu Leaflet không tải được, trả về null
// và màn hình vẫn dùng được bằng ô nhập tọa độ.
export const VINH_CENTER = { lat: 18.6796, lng: 105.6813 };

function L() {
  return typeof window !== 'undefined' ? window.L : undefined;
}

export function mapAvailable() {
  return !!L();
}

export function createMap(el, { center = VINH_CENTER, zoom = 14, onPick } = {}) {
  const Lf = L();
  if (!Lf || !el) return null;
  const map = Lf.map(el, { zoomControl: true, attributionControl: true }).setView([center.lat, center.lng], zoom);
  const street = Lf.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap',
  });
  const sat = Lf.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: 'Ảnh vệ tinh © Esri',
  });
  street.addTo(map);
  Lf.control.layers({ 'Bản đồ đường': street, 'Ảnh vệ tinh': sat }, null, { position: 'topright' }).addTo(map);
  let tileFailed = false;
  street.on('tileerror', () => {
    if (tileFailed) return;
    tileFailed = true;
    const note = document.createElement('div');
    note.className = 'map-note';
    note.style.cssText = 'position:absolute;left:8px;bottom:8px;z-index:500;background:var(--surface);padding:4px 8px;border-radius:6px;max-width:80%';
    note.textContent = 'Không tải được nền bản đồ trên mạng này. Vẫn chạm để chọn vị trí được.';
    el.appendChild(note);
  });
  const layer = Lf.layerGroup().addTo(map);
  let subject = null;
  if (onPick) {
    map.on('click', (e) => onPick({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }));
  }
  setTimeout(() => map.invalidateSize(), 50);

  return {
    map,
    setSubject(pt, { pan = false } = {}) {
      if (subject) subject.remove();
      subject = null;
      if (!pt) return;
      subject = Lf.marker([pt.lat, pt.lng], {
        icon: Lf.divIcon({ className: '', html: '<div class="pin-subject"></div>', iconSize: [22, 22], iconAnchor: [11, 22] }),
        draggable: !!onPick,
        zIndexOffset: 1000,
        title: 'Vị trí cần tra',
      }).addTo(map);
      if (onPick) subject.on('dragend', (e) => {
        const ll = e.target.getLatLng();
        onPick({ lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) });
      });
      if (pan) map.setView([pt.lat, pt.lng], Math.max(map.getZoom(), 15));
    },
    setComps(used = [], refs = [], subjectPt) {
      layer.clearLayers();
      refs.forEach((c) => {
        Lf.marker([c.lat, c.lng], { icon: Lf.divIcon({ className: '', html: '<div class="pin-ref"></div>', iconSize: [12, 12], iconAnchor: [6, 6] }) })
          .bindTooltip(c.label || 'Điểm tham khảo')
          .addTo(layer);
      });
      used.forEach((c, i) => {
        if (subjectPt) Lf.polyline([[subjectPt.lat, subjectPt.lng], [c.lat, c.lng]], { color: '#0d4a3e', weight: 2, dashArray: '5 6', opacity: 0.8 }).addTo(layer);
        Lf.marker([c.lat, c.lng], { icon: Lf.divIcon({ className: '', html: `<div class="pin-num">${i + 1}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] }) })
          .bindTooltip(c.label || `Điểm ${i + 1}`)
          .addTo(layer);
      });
    },
    fit(points) {
      const pts = points.filter(Boolean).map((p) => [p.lat, p.lng]);
      if (pts.length > 1) map.fitBounds(pts, { padding: [28, 28], maxZoom: 16 });
      else if (pts.length === 1) map.setView(pts[0], 15);
    },
    destroy() {
      map.remove();
    },
  };
}
