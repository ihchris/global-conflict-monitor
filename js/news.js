// ── Live News Feed – Multi-Source Real-Time System ───────────────────────────

// Parse GDELT seendate format: "20260308T150000Z" or "20260308 150000" -> proper date
function parseGDELTDate(raw) {
  if (!raw) return { date: new Date(), str: "Recent" };
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length >= 14) {
    const y = digits.slice(0, 4), mo = digits.slice(4, 6), d = digits.slice(6, 8);
    const h = digits.slice(8, 10), mi = digits.slice(10, 12), s = digits.slice(12, 14);
    const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}Z`;
    const date = new Date(iso);
    if (!isNaN(date)) return { date, str: `${y}-${mo}-${d} ${h}:${mi}:${s} UTC` };
  }
  // Fallback: try native parse
  const d = new Date(raw);
  if (!isNaN(d)) return { date: d, str: d.toISOString().replace("T", " ").slice(0, 19) + " UTC" };
  return { date: new Date(), str: "Recent" };
}

// Format any date object to a readable relative/absolute string
function formatTimeAgo(date) {
  const now = new Date();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  const y = date.getUTCFullYear(), mo = String(date.getUTCMonth()+1).padStart(2,"0"),
        dd = String(date.getUTCDate()).padStart(2,"0"),
        h = String(date.getUTCHours()).padStart(2,"0"),
        mi = String(date.getUTCMinutes()).padStart(2,"0");
  return `${y}-${mo}-${dd} ${h}:${mi} UTC`;
}

// Feed source configuration
const FEEDS = {
  gdelt_iran: {
    name: "GDELT: Iran",
    url: "https://api.gdeltproject.org/api/v2/doc/doc?query=Iran+war+strikes+bombing&mode=artlist&maxrecords=15&format=json&timespan=24h",
    type: "gdelt"
  },
  gdelt_global: {
    name: "GDELT: Global",
    url: "https://api.gdeltproject.org/api/v2/doc/doc?query=war+conflict+military+attack+bombing&mode=artlist&maxrecords=15&format=json&timespan=24h",
    type: "gdelt"
  },
  gdelt_ukraine: {
    name: "GDELT: Ukraine",
    url: "https://api.gdeltproject.org/api/v2/doc/doc?query=Ukraine+Russia+war+frontline&mode=artlist&maxrecords=10&format=json&timespan=24h",
    type: "gdelt"
  },
  rss_aljazeera: {
    name: "Al Jazeera RSS",
    url: "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.aljazeera.com%2Fxml%2Frss%2Fall.xml",
    type: "rss2json"
  },
  rss_bbc: {
    name: "BBC World RSS",
    url: "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Ffeeds.bbci.co.uk%2Fnews%2Fworld%2Frss.xml",
    type: "rss2json"
  },
  rss_reuters: {
    name: "Reuters RSS",
    url: "https://api.rss2json.com/v1/api.json?rss_url=https%3A%2F%2Fwww.reutersagency.com%2Ffeed%2F%3Ftaxonomy%3Dbest-topics%26post_type%3Dbest",
    type: "rss2json"
  }
};

const feedStatus = {};
let allArticles = [];

function updateFeedStatusUI() {
  const el = document.getElementById("feed-status");
  el.innerHTML = `<span style="color:var(--muted);margin-right:2px">Sources:</span>` +
    Object.entries(feedStatus).map(([key, s]) => {
      const dotCls = s.status === "ok" ? "ok" : s.status === "error" ? "err" : "loading";
      return `<span class="feed-tag"><span class="feed-dot ${dotCls}"></span>${s.name}${s.count > 0 ? ' ('+s.count+')' : ''}</span>`;
    }).join("") +
    `<span style="margin-left:auto;font-size:.6rem;color:var(--muted)">${allArticles.length} articles</span>`;
}

// ── Retry with exponential backoff ──────────────────────────────────────────
async function fetchWithRetry(fn, maxAttempts = 3) {
  const delays = [2000, 4000, 8000];
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const isNetwork = e instanceof TypeError;
      const isServer = e.message && e.message.startsWith("HTTP 5");
      if ((!isNetwork && !isServer) || attempt >= maxAttempts - 1) throw e;
      await new Promise(r => setTimeout(r, delays[attempt]));
    }
  }
}

async function fetchGDELT(key, cfg) {
  feedStatus[key] = { name: cfg.name, status: "loading", count: 0 };
  updateFeedStatusUI();
  try {
    const data = await fetchWithRetry(async () => {
      const res = await fetch(cfg.url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
    const articles = data.articles || [];
    const mapped = articles.map(a => {
      const parsed = parseGDELTDate(a.seendate);
      return {
        time: parsed.date,
        timeStr: parsed.str,
        headline: a.title || "",
        source: a.domain || cfg.name,
        url: a.url || "#",
        feedKey: key,
        feedName: cfg.name
      };
    }).filter(a => a.headline.length > 10);
    feedStatus[key] = { name: cfg.name, status: "ok", count: mapped.length };
    return mapped;
  } catch (e) {
    feedStatus[key] = { name: cfg.name, status: "error", count: 0 };
    return [];
  }
}

async function fetchRSS(key, cfg) {
  feedStatus[key] = { name: cfg.name, status: "loading", count: 0 };
  updateFeedStatusUI();
  try {
    const data = await fetchWithRetry(async () => {
      const res = await fetch(cfg.url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      if (json.status !== "ok") throw new Error("RSS parse failed");
      return json;
    });
    const items = data.items || [];
    const conflictWords = /war|conflict|strike|bomb|attack|military|kill|missile|iran|ukraine|gaza|sudan|weapon|soldier|troops|artillery|drone|shell|casualt|dead|fighting|front.?line|offensive|ceasefire|hezbollah|houthi/i;
    const mapped = items
      .filter(it => conflictWords.test(it.title) || conflictWords.test(it.description || ""))
      .map(it => ({
        time: it.pubDate ? new Date(it.pubDate) : new Date(),
        timeStr: it.pubDate ? new Date(it.pubDate).toISOString().replace("T", " ").slice(0, 19) + " UTC" : "Recent",
        headline: it.title || "",
        source: data.feed?.title || cfg.name,
        url: it.link || "#",
        feedKey: key,
        feedName: cfg.name
      }));
    feedStatus[key] = { name: cfg.name, status: "ok", count: mapped.length };
    return mapped;
  } catch (e) {
    feedStatus[key] = { name: cfg.name, status: "error", count: 0 };
    return [];
  }
}

function deduplicateArticles(articles) {
  const seen = new Set();
  return articles.filter(a => {
    // Deduplicate by normalized headline (first 60 chars lowercase)
    const norm = a.headline.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
    if (seen.has(norm)) return false;
    seen.add(norm);
    return true;
  });
}

// ── News-to-conflict linking ────────────────────────────────────────────────
function findConflictMatches(headline) {
  const lower = headline.toLowerCase();
  const matches = [];
  const seen = new Set();
  for (const c of CONFLICTS) {
    if (seen.has(c.id)) continue;
    const terms = [
      ...c.name.split(/[\s–—/,]+/),
      ...c.country.split(/[\s/,]+/),
      ...c.tags
    ].filter(w => w.length > 3).map(w => w.toLowerCase());
    if (terms.some(t => lower.includes(t))) {
      seen.add(c.id);
      matches.push({ id: c.id, name: c.name, flag: c.flag });
    }
  }
  return matches;
}

function renderNewsItems(articles) {
  const el = document.getElementById("news-list");
  if (articles.length === 0) {
    el.innerHTML = `<div class="news-loading" style="flex-direction:column;gap:6px">
      <div style="color:var(--accent)"><i class="fas fa-exclamation-triangle"></i></div>
      <div>No articles fetched yet. Retrying…</div>
    </div>`;
    return;
  }
  const oldCount = el.querySelectorAll('.news-item').length;
  el.innerHTML = articles.map((a, i) => {
    const relTime = formatTimeAgo(a.time);
    const safeUrl = a.url.replace(/'/g, "\\'");
    const conflictLinks = findConflictMatches(a.headline);
    const linksHtml = conflictLinks.length > 0
      ? `<div class="news-conflict-links">${conflictLinks.map(m =>
          `<span class="news-conflict-tag" onclick="event.stopPropagation();focusConflict(${m.id})">${m.flag} ${m.name}</span>`
        ).join("")}</div>` : "";
    return `
    <div class="news-item ${i < (articles.length - oldCount) && oldCount > 0 ? 'news-new' : ''}" onclick="window.open('${safeUrl}','_blank')">
      <div class="news-time"><i class="fas fa-clock" style="margin-right:3px"></i>${relTime} <span style="opacity:.5;margin-left:4px">${a.timeStr}</span></div>
      <div class="news-headline">${a.headline}</div>
      <div class="news-source">
        <i class="fas fa-newspaper" style="margin-right:3px"></i>${a.source}
        <span class="news-src-tag">${a.feedName}</span>
      </div>
      ${linksHtml}
    </div>`;
  }).join("") +
    `<div style="padding:10px;font-size:.68rem;color:var(--muted);text-align:center">
      ${Object.values(feedStatus).filter(f=>f.status==="ok").length} live sources connected · Auto-refreshes every 90s
    </div>`;
}

function updateTicker(articles) {
  const el = document.getElementById("ticker-content");
  const top = articles.slice(0, 8);
  if (top.length === 0) return;
  el.textContent = top.map(a => a.headline).join("  ///  ");
}

// ── LocalStorage news cache ────────────────────────────────────────────────
const NEWS_CACHE_KEY = "gcm_news_cache";
const NEWS_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

function saveNewsCache(articles) {
  try {
    const payload = {
      ts: Date.now(),
      articles: articles.map(a => ({
        time: a.time.toISOString(),
        timeStr: a.timeStr,
        headline: a.headline,
        source: a.source,
        url: a.url,
        feedKey: a.feedKey,
        feedName: a.feedName
      }))
    };
    localStorage.setItem(NEWS_CACHE_KEY, JSON.stringify(payload));
  } catch (e) { /* private browsing or quota exceeded */ }
}

function loadNewsCache() {
  try {
    const raw = localStorage.getItem(NEWS_CACHE_KEY);
    if (!raw) return null;
    const payload = JSON.parse(raw);
    if (Date.now() - payload.ts > NEWS_CACHE_TTL) {
      localStorage.removeItem(NEWS_CACHE_KEY);
      return null;
    }
    return payload.articles.map(a => ({
      ...a,
      time: new Date(a.time)
    }));
  } catch (e) {
    return null;
  }
}

async function loadAllNews() {
  // On first load, show cached articles immediately
  if (allArticles.length === 0) {
    const cached = loadNewsCache();
    if (cached && cached.length > 0) {
      allArticles = cached;
      renderNewsItems(allArticles);
      updateTicker(allArticles);
    }
  }

  // Launch all feeds in parallel
  const promises = Object.entries(FEEDS).map(([key, cfg]) => {
    if (cfg.type === "gdelt") return fetchGDELT(key, cfg);
    if (cfg.type === "rss2json") return fetchRSS(key, cfg);
    return Promise.resolve([]);
  });

  const results = await Promise.allSettled(promises);
  const newArticles = results
    .filter(r => r.status === "fulfilled")
    .flatMap(r => r.value);

  // Merge with existing, deduplicate, sort newest first
  allArticles = deduplicateArticles(
    [...newArticles, ...allArticles]
  ).sort((a, b) => b.time - a.time).slice(0, 80);

  updateFeedStatusUI();
  renderNewsItems(allArticles);
  updateTicker(allArticles);
  saveNewsCache(allArticles);
}
