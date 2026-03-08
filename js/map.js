// ── Init map ────────────────────────────────────────────────────────────────
const map = L.map("map", {
  center: [20, 30],
  zoom: 3,
  zoomControl: true,
  attributionControl: true,
});

L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
  maxZoom: 19,
  subdomains: "abcd",
}).addTo(map);

// ── Markers ─────────────────────────────────────────────────────────────────
const markers = {};

function createMarkerIcon(sev) {
  const cfg = SEV[sev];
  const r = cfg.radius;
  const sz = r * 5;
  return L.divIcon({
    className: "",
    iconSize: [sz, sz],
    iconAnchor: [sz / 2, sz / 2],
    html: `
      <div style="position:relative;width:${sz}px;height:${sz}px;pointer-events:none">
        <div style="
          position:absolute;top:50%;left:50%;
          width:${r*2}px;height:${r*2}px;
          border-radius:50%;border:1.5px solid ${cfg.ring};
          animation:ring-pulse 2s ease-out infinite;
        "></div>
        <div style="
          position:absolute;top:50%;left:50%;
          width:${r*2}px;height:${r*2}px;
          border-radius:50%;border:1px solid ${cfg.ring};
          animation:ring-pulse-slow 3s ease-out infinite .7s;
        "></div>
        <div style="
          position:absolute;top:50%;left:50%;
          width:${r*1.6}px;height:${r*1.6}px;
          background:radial-gradient(circle, ${cfg.color}66 0%, transparent 70%);
          border-radius:50%;
          animation:core-breathe 2.5s ease-in-out infinite;
        "></div>
        <div style="
          position:absolute;top:50%;left:50%;
          transform:translate(-50%,-50%);
          width:${r*.8}px;height:${r*.8}px;
          background:radial-gradient(circle, #fff 0%, ${cfg.color} 40%, ${cfg.color}00 100%);
          border-radius:50%;
          box-shadow:0 0 ${r}px ${cfg.color}, 0 0 ${r*2}px ${cfg.color}66;
          pointer-events:auto;
        "></div>
      </div>`,
  });
}

function buildPopup(c) {
  const badgeCls = c.severity === "critical" ? "sev-critical" : c.severity === "high" ? "sev-high" : "sev-medium";
  return `
    <div class="popup-inner">
      <div class="popup-title">${c.flag} ${c.name}</div>
      <span class="popup-badge ${badgeCls}">${c.severity.toUpperCase()}</span>
      <div class="popup-desc">${c.description}</div>
      <div class="popup-grid">
        <div class="popup-stat">
          <div class="popup-stat-val">${c.casualties}</div>
          <div class="popup-stat-lbl">Est. Casualties</div>
        </div>
        <div class="popup-stat">
          <div class="popup-stat-val">${c.displaced}</div>
          <div class="popup-stat-lbl">Displaced</div>
        </div>
        <div class="popup-stat">
          <div class="popup-stat-val">${c.startYear}</div>
          <div class="popup-stat-lbl">Since</div>
        </div>
        <div class="popup-stat">
          <div class="popup-stat-val" style="font-size:.72rem">${c.type}</div>
          <div class="popup-stat-lbl">Type</div>
        </div>
      </div>
      <div style="margin-top:8px;display:flex;gap:4px;flex-wrap:wrap">
        ${c.tags.map(t=>`<span style="background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);padding:2px 7px;border-radius:10px;font-size:.65rem;color:#8b949e">${t}</span>`).join("")}
      </div>
    </div>`;
}

CONFLICTS.forEach(c => {
  const marker = L.marker([c.lat, c.lng], { icon: createMarkerIcon(c.severity) })
    .addTo(map)
    .bindPopup(buildPopup(c), { maxWidth: 300 });
  marker.on("click", () => highlightCard(c.id));
  markers[c.id] = marker;
});

function highlightCard(id) {
  document.querySelectorAll(".conflict-card").forEach(el => el.classList.remove("active-card"));
  const card = document.getElementById(`card-${id}`);
  if (!card) return;
  card.classList.add("active-card");
  card.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function focusConflict(id) {
  const c = CONFLICTS.find(x => x.id === id);
  if (!c) return;
  map.setView([c.lat, c.lng], 5, { animate: true });
  markers[id].openPopup();
  highlightCard(id);
}

// ── Legend auto-hide on mobile map interaction ──────────────────────────────
(function() {
  const legend = document.querySelector(".map-legend");
  if (!legend) return;
  let showTimer = null;
  let popupOpen = false;

  function hideLegend() {
    if (window.innerWidth > 768) return;
    clearTimeout(showTimer);
    legend.classList.add("legend-hidden");
  }

  function scheduleLegendShow() {
    if (window.innerWidth > 768 || popupOpen) return;
    clearTimeout(showTimer);
    showTimer = setTimeout(() => legend.classList.remove("legend-hidden"), 2000);
  }

  map.on("movestart", hideLegend);
  map.on("zoomstart", hideLegend);
  map.on("popupopen", function() { popupOpen = true; hideLegend(); });
  map.on("moveend", scheduleLegendShow);
  map.on("zoomend", scheduleLegendShow);
  map.on("popupclose", function() { popupOpen = false; scheduleLegendShow(); });
})();
