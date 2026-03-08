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

// ── Search ──────────────────────────────────────────────────────────────────
document.getElementById("search-input").addEventListener("input", function() {
  const q = this.value.toLowerCase();
  const filtered = CONFLICTS.filter(c =>
    c.name.toLowerCase().includes(q) ||
    c.country.toLowerCase().includes(q) ||
    c.type.toLowerCase().includes(q)
  );
  renderConflicts(filtered);
});

// ── Tabs ────────────────────────────────────────────────────────────────────
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById("tab-" + tab.dataset.tab).classList.add("active");
  });
});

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
loadAllNews();
updateTimestamp();

document.getElementById("refresh-btn").addEventListener("click", () => {
  loadAllNews();
  updateTimestamp();
  const icon = document.querySelector("#refresh-btn i");
  icon.style.transform = "rotate(360deg)";
  icon.style.transition = "transform .5s";
  setTimeout(() => { icon.style.transform = ""; icon.style.transition = ""; }, 600);
});

// Auto-refresh every 90 seconds
setInterval(() => { loadAllNews(); updateTimestamp(); }, 90 * 1000);
