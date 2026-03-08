// ── Conflict cards ──────────────────────────────────────────────────────────
function renderConflicts(list) {
  const el = document.getElementById("conflict-list");
  el.innerHTML = list.map(c => {
    const badgeCls = c.severity === "critical" ? "sev-critical" : c.severity === "high" ? "sev-high" : "sev-medium";
    return `
      <div class="conflict-card" id="card-${c.id}" onclick="focusConflict(${c.id})">
        <div class="cc-top">
          <span class="cc-name">${c.flag} ${c.name}</span>
          <span class="cc-severity ${badgeCls}">${c.severity}</span>
        </div>
        <div class="cc-desc">${c.description}</div>
        <div class="cc-meta">
          <span><i class="fas fa-calendar-alt" style="color:var(--muted)"></i> Since ${c.startYear}</span>
          <span><i class="fas fa-users" style="color:var(--muted)"></i> ${c.casualties}</span>
          <span><i class="fas fa-tag" style="color:var(--muted)"></i> ${c.type}</span>
        </div>
      </div>`;
  }).join("");
}

// ── Severity filter + search ────────────────────────────────────────────────
let activeSeverity = "all";

function applyFilters() {
  const q = document.getElementById("search-input").value.toLowerCase();
  const filtered = CONFLICTS.filter(c => {
    const matchSearch = !q || c.name.toLowerCase().includes(q) ||
      c.country.toLowerCase().includes(q) || c.type.toLowerCase().includes(q);
    const matchSev = activeSeverity === "all" || c.severity === activeSeverity;
    return matchSearch && matchSev;
  });
  renderConflicts(filtered);
  // Toggle map markers
  const visibleIds = new Set(filtered.map(c => c.id));
  CONFLICTS.forEach(c => {
    if (visibleIds.has(c.id)) {
      if (!map.hasLayer(markers[c.id])) markers[c.id].addTo(map);
    } else {
      if (map.hasLayer(markers[c.id])) map.removeLayer(markers[c.id]);
    }
  });
}

document.getElementById("search-input").addEventListener("input", applyFilters);

document.querySelectorAll(".sev-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".sev-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeSeverity = btn.dataset.sev;
    applyFilters();
  });
});

// ── Tabs ────────────────────────────────────────────────────────────────────
const tabOrder = ["conflicts", "news", "stats"];

function switchTab(name) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
  const tab = document.querySelector(`.tab[data-tab="${name}"]`);
  if (tab) tab.classList.add("active");
  document.getElementById("tab-" + name)?.classList.add("active");
}

document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

// ── Swipe between tabs (mobile) ────────────────────────────────────────────
(function() {
  const sidebar = document.querySelector(".sidebar");
  let touchStartX = 0, touchStartY = 0;

  sidebar.addEventListener("touchstart", e => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  sidebar.addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx)) return; // too short or vertical
    const activeTab = document.querySelector(".tab.active");
    if (!activeTab) return;
    const currentIdx = tabOrder.indexOf(activeTab.dataset.tab);
    if (currentIdx === -1) return;
    const nextIdx = dx < 0 ? currentIdx + 1 : currentIdx - 1; // swipe left = next
    if (nextIdx >= 0 && nextIdx < tabOrder.length) {
      switchTab(tabOrder[nextIdx]);
    }
  }, { passive: true });
})();

// ── Drag handle (mobile sidebar resize) ────────────────────────────────────
(function() {
  const handle = document.querySelector(".sidebar-drag-handle");
  const sidebar = document.querySelector(".sidebar");
  if (!handle || !sidebar) return;
  let dragging = false, startY = 0, startH = 0;

  function onStart(y) {
    dragging = true;
    startY = y;
    startH = sidebar.offsetHeight;
    document.body.style.userSelect = "none";
  }
  function onMove(y) {
    if (!dragging) return;
    const delta = startY - y; // drag up = expand
    const newH = Math.min(Math.max(startH + delta, 120), window.innerHeight * 0.85);
    sidebar.style.height = newH + "px";
    map.invalidateSize();
  }
  function onEnd() {
    if (!dragging) return;
    dragging = false;
    document.body.style.userSelect = "";
    map.invalidateSize();
  }

  handle.addEventListener("touchstart", e => onStart(e.touches[0].clientY), { passive: true });
  document.addEventListener("touchmove", e => onMove(e.touches[0].clientY), { passive: true });
  document.addEventListener("touchend", onEnd);

  handle.addEventListener("mousedown", e => { e.preventDefault(); onStart(e.clientY); });
  document.addEventListener("mousemove", e => onMove(e.clientY));
  document.addEventListener("mouseup", onEnd);
})();

// ── Auto-expand sidebar on content scroll (mobile) ──────────────────────────
(function() {
  const sidebar = document.querySelector(".sidebar");
  if (!sidebar) return;
  const legend = document.querySelector(".map-legend");
  let autoExpanded = false;
  let userTouching = false;
  let touchTimer = null;

  sidebar.addEventListener("touchstart", () => {
    userTouching = true;
    clearTimeout(touchTimer);
  }, { passive: true });
  sidebar.addEventListener("touchend", () => {
    touchTimer = setTimeout(() => { userTouching = false; }, 400);
  }, { passive: true });

  function defaultH() { return window.innerHeight * 0.4; }
  function expandedH() { return window.innerHeight * 0.65; }

  function setSidebarHeight(h) {
    sidebar.style.transition = "height 0.3s ease";
    sidebar.style.height = h + "px";
    if (legend) legend.style.bottom = (h + 10) + "px";
    setTimeout(() => {
      sidebar.style.transition = "";
      map.invalidateSize();
    }, 310);
  }

  sidebar.querySelectorAll(".conflict-list, .news-list, .stats-content").forEach(el => {
    el.addEventListener("scroll", () => {
      if (window.innerWidth > 768) return;
      if (!userTouching) return;
      if (el.scrollTop > 20 && !autoExpanded) {
        autoExpanded = true;
        setSidebarHeight(expandedH());
      } else if (el.scrollTop <= 5 && autoExpanded) {
        autoExpanded = false;
        setSidebarHeight(defaultH());
      }
    }, { passive: true });
  });
})();

// ── Tab badge updates ──────────────────────────────────────────────────────
function updateTabBadges() {
  const conflictBadge = document.getElementById("badge-conflicts");
  const newsBadge = document.getElementById("badge-news");
  if (conflictBadge) conflictBadge.textContent = CONFLICTS.length;
  if (newsBadge) newsBadge.textContent = allArticles.length || "";
}

// ── Stats ────────────────────────────────────────────────────────────────────
function renderStats() {
  const critical = CONFLICTS.filter(c => c.severity === "critical").length;
  const high     = CONFLICTS.filter(c => c.severity === "high").length;
  const medium   = CONFLICTS.filter(c => c.severity === "medium").length;
  const types    = {};
  CONFLICTS.forEach(c => { types[c.type] = (types[c.type] || 0) + 1; });

  const typeRows = Object.entries(types)
    .sort((a,b) => b[1]-a[1])
    .map(([t, n]) => `
      <div class="stat-row">
        <span class="stat-label">${t}</span>
        <span class="stat-value">${n}</span>
      </div>
      <div class="stat-bar-wrap"><div class="stat-bar" style="width:${(n/CONFLICTS.length*100).toFixed(0)}%"></div></div>
    `).join("");

  document.getElementById("stats-content").innerHTML = `
    <div style="margin-bottom:14px">
      <div style="font-size:.75rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:8px">Severity Breakdown</div>
      <div class="stat-row"><span class="stat-label" style="color:#ff6b6b">Critical</span><span class="stat-value">${critical}</span></div>
      <div class="stat-bar-wrap"><div class="stat-bar" style="width:${(critical/CONFLICTS.length*100).toFixed(0)}%;background:#e63946"></div></div>
      <div class="stat-row"><span class="stat-label" style="color:#ff8c5a">High</span><span class="stat-value">${high}</span></div>
      <div class="stat-bar-wrap"><div class="stat-bar" style="width:${(high/CONFLICTS.length*100).toFixed(0)}%;background:#ff6b35"></div></div>
      <div class="stat-row"><span class="stat-label" style="color:#e6c000">Medium</span><span class="stat-value">${medium}</span></div>
      <div class="stat-bar-wrap"><div class="stat-bar" style="width:${(medium/CONFLICTS.length*100).toFixed(0)}%;background:#e6c000"></div></div>
    </div>
    <div>
      <div style="font-size:.75rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:8px">Conflict Types</div>
      ${typeRows}
    </div>
    <div style="margin-top:14px">
      <div style="font-size:.75rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:8px">Data Sources</div>
      <div style="font-size:.72rem;color:var(--muted);line-height:1.7">
        • ACLED – Armed Conflict Location &amp; Event Data<br>
        • UNOCHA – UN Office for the Coordination of Humanitarian Affairs<br>
        • UNHCR – UN Refugee Agency displacement figures<br>
        • SIPRI – Stockholm International Peace Research Institute<br>
        • Armed Conflict Survey (IISS)<br>
        • Wikipedia – List of ongoing armed conflicts
      </div>
    </div>`;
}

// ── Header stats ─────────────────────────────────────────────────────────────
function updateHeaderStats() {
  document.getElementById("h-active").textContent = CONFLICTS.length;
  const countries = new Set(CONFLICTS.map(c => c.country.split(" / ")).flat()).size;
  document.getElementById("h-countries").textContent = countries + "+";
  document.getElementById("h-critical").textContent = CONFLICTS.filter(c => c.severity === "critical").length;
}

// ── Live clock ─────────────────────────────────────────────────────────────
function updateLiveClock() {
  const now = new Date();
  const h = String(now.getUTCHours()).padStart(2, "0");
  const m = String(now.getUTCMinutes()).padStart(2, "0");
  const s = String(now.getUTCSeconds()).padStart(2, "0");
  document.getElementById("live-clock").textContent = `${h}:${m}:${s} UTC`;
}
setInterval(updateLiveClock, 1000);
updateLiveClock();

// ── Last update timestamp ──────────────────────────────────────────────────
function updateTimestamp() {
  const now = new Date().toUTCString().replace(" GMT", " UTC");
  document.getElementById("last-update").textContent = "Updated: " + now;
}

// ── Init ──────────────────────────────────────────────────────────────────────
renderConflicts(CONFLICTS);
renderStats();
updateHeaderStats();
updateTabBadges();
loadAllNews().then(updateTabBadges);
updateTimestamp();

document.getElementById("refresh-btn").addEventListener("click", () => {
  loadAllNews().then(updateTabBadges);
  updateTimestamp();
  const icon = document.querySelector("#refresh-btn i");
  icon.style.transform = "rotate(360deg)";
  icon.style.transition = "transform .5s";
  setTimeout(() => { icon.style.transform = ""; icon.style.transition = ""; }, 600);
});

// Auto-refresh every 90 seconds
setInterval(() => { loadAllNews().then(updateTabBadges); updateTimestamp(); }, 90 * 1000);
