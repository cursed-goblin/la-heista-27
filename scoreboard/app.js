(() => {
  "use strict";

  /* ---------------- constants & helpers ---------------- */

  const STORAGE_KEY = "laheista_scoreboard_v4";
  const TX = (key, fallback) => (window.LH_TEXTS ? window.LH_TEXTS.get(key, fallback) : fallback);
  const PALETTE = [
    "#e2606b", "#e0a458", "#7fb069", "#6fa8dc", "#b39ddb", "#f4d35e",
    "#9db4c0", "#d98ba0", "#8ecae6", "#ffb703", "#90be6d", "#f28482"
  ];
  const BRIEF_ESTABLISHMENTS = ["Hospital", "Air Force", "Police Station", "Hotel & Restaurant", "Garage", ""];

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
  const uid = (p) => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const isHex = (v) => /^#[0-9a-f]{6}$/i.test(String(v || ""));
  const pad2 = (n) => String(n).padStart(2, "0");
  const norm = (v) => String(v || "").trim().replace(/\s+/g, " ").toLowerCase();
  const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");

  function initials(name) {
    const words = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      const letters = words.map((w) => w[0]).join("").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
      if (letters) return letters.slice(0, 4);
    }
    const raw = Array.from(String(name || "").trim()).slice(0, 3).join("").toUpperCase();
    return raw || "TEAM";
  }

  let state;
  let lastAssets = new Map();
  let adminMode = false;
  let toastTimer = null;
  let editingTeam = null;
  let activeTabName = "rounds";
  let currentView = "teams";
  let revealTeamId = null;
  let revealTileEl = null;
  let revealTimer = null;

  /* ---------------- state ---------------- */

  function seedRounds() {
    return (window.LH_SEED && Array.isArray(window.LH_SEED.rounds)) ? clone(window.LH_SEED.rounds) : [];
  }

  function seedBoxes() {
    return (window.LH_SEED && Array.isArray(window.LH_SEED.boxes)) ? clone(window.LH_SEED.boxes) : [];
  }

  function normalizeState(input) {
    const s = input && typeof input === "object" ? input : {};
    const c = s.config && typeof s.config === "object" ? s.config : {};
    s.version = Number(s.version) || 0;

    s.config = {
      fest: String(c.fest || "La Heista"),
      edition: String(c.edition || "'27"),
      subtitle: String(c.subtitle || "Management Fest · Live Asset Standings"),
      currency: (String(c.currency || "₹").trim() || "₹").slice(0, 3),
      defaultAsset: Math.max(0, Number(c.defaultAsset) || 1000000),
      purchaseMinutes: c.purchaseMinutes !== undefined && c.purchaseMinutes !== ""
        ? Math.max(0, Number(c.purchaseMinutes) || 0) : 5,
      swapMinutes: c.swapMinutes !== undefined && c.swapMinutes !== ""
        ? Math.max(0, Number(c.swapMinutes) || 0) : 3,
      demo: c.demo !== false,
      ticker: Array.isArray(c.ticker) ? c.ticker.map((t) => String(t)).filter(Boolean) : []
    };

    s.teams = (Array.isArray(s.teams) ? s.teams : [])
      .filter((t) => t && t.id && t.name)
      .map((t, i) => ({
        id: String(t.id),
        name: String(t.name),
        short: String(t.short || initials(t.name)).slice(0, 4).toUpperCase(),
        color: isHex(t.color) ? t.color : PALETTE[i % PALETTE.length],
        establishment: String(t.establishment || "").trim(),
        startAsset: Math.max(0, Number(t.startAsset) || s.config.defaultAsset)
      }));

    const roundSrc = Array.isArray(s.rounds) && s.rounds.length ? s.rounds : seedRounds();
    s.rounds = roundSrc
      .filter((r) => r && (r.id || r.title || r.number))
      .map((r, i) => ({
        id: String(r.id || uid("r")),
        number: Math.max(1, Number(r.number) || i + 1),
        title: String(r.title || "Round " + (i + 1)),
        type: String(r.type || "round"),
        situations: (Array.isArray(r.situations) ? r.situations : [])
          .filter((x) => x && (x.establishment || x.title))
          .map((x, j) => ({
            id: String(x.id || uid("s")),
            establishment: String(x.establishment || "").trim(),
            title: String(x.title || "Situation " + (j + 1)),
            impact: Number(x.impact) || 0,
            kind: x.kind === "crisis" ? "crisis" : "hike"
          }))
      }))
      .sort((a, b) => a.number - b.number);

    const roundIdsForActs = new Set(s.rounds.map((r) => r.id));
    const actSrc = Array.isArray(s.acts) && s.acts.length
      ? s.acts
      : (window.LH_SEED && Array.isArray(window.LH_SEED.acts) ? window.LH_SEED.acts : []);
    s.acts = actSrc
      .filter((a) => a && a.id)
      .map((a, i) => ({
        id: String(a.id),
        number: Math.max(1, Number(a.number) || i + 1),
        kicker: String(a.kicker || "Act " + (i + 1)),
        title: String(a.title || "Act " + (i + 1)),
        description: String(a.description || ""),
        rounds: (Array.isArray(a.rounds) ? a.rounds : []).map(String).filter((id) => roundIdsForActs.has(id)),
        purchaseRound: roundIdsForActs.has(String(a.purchaseRound || "")) ? String(a.purchaseRound) : "",
        swapRound: roundIdsForActs.has(String(a.swapRound || "")) ? String(a.swapRound) : ""
      }))
      .filter((a) => a.rounds.length)
      .sort((a, b) => a.number - b.number);

    const boxSrc = Array.isArray(s.boxes) && s.boxes.length ? s.boxes : seedBoxes();
    s.boxes = boxSrc
      .filter((b) => b && b.id)
      .map((b) => {
        const factor = b.factor !== null && b.factor !== undefined && b.factor !== ""
          ? Number(b.factor) : null;
        return {
          id: String(b.id).toUpperCase().slice(0, 2),
          title: String(b.title || "Mystery Box"),
          impact: Number(b.impact) || 0,
          factor: Number.isFinite(factor) && factor > 0 ? factor : null,
          kind: b.kind === "crisis" ? "crisis" : "hike"
        };
      });

    const roundIds = new Set(s.rounds.map((r) => r.id));
    const teamIds = new Set(s.teams.map((t) => t.id));
    const roundByIdMap = new Map(s.rounds.map((r) => [r.id, r]));

    s.ledger = (Array.isArray(s.ledger) ? s.ledger : [])
      .filter((e) => e && e.teamId && e.roundId)
      .map((e) => {
        const factor = e.factor !== null && e.factor !== undefined && e.factor !== ""
          ? Number(e.factor) : null;
        const round = roundByIdMap.get(String(e.roundId));
        return {
          id: String(e.id || uid("l")),
          seq: Math.max(0, Number(e.seq) || 0),
          roundId: String(e.roundId),
          roundNumber: Math.max(1, Number(e.roundNumber) || (round ? round.number : 1)),
          teamId: String(e.teamId),
          label: String(e.label || "Round impact"),
          establishment: String(e.establishment || "").trim(),
          boxId: String(e.boxId || "").toUpperCase(),
          percent: Number(e.percent) || 0,
          factor: Number.isFinite(factor) && factor > 0 ? factor : null,
          kind: e.kind === "crisis" ? "crisis" : "hike",
          at: String(e.at || "")
        };
      })
      .filter((e) => roundIds.has(e.roundId) && teamIds.has(e.teamId))
      .sort((a, b) => a.seq - b.seq);

    let seq = 0;
    s.ledger.forEach((e) => {
      if (!e.seq || e.seq <= seq) e.seq = seq + 1;
      seq = e.seq;
    });

    const rawApplied = s.appliedRounds && typeof s.appliedRounds === "object" ? s.appliedRounds : {};
    s.appliedRounds = {};
    s.rounds.forEach((r) => {
      if (rawApplied[r.id]) s.appliedRounds[r.id] = String(rawApplied[r.id]);
    });
    const mysteryRoundIdEarly = (s.rounds.find((r) => r.type === "mystery") || {}).id;
    s.ledger.forEach((e) => {
      if (e.roundId === mysteryRoundIdEarly) return;
      if (!s.appliedRounds[e.roundId]) s.appliedRounds[e.roundId] = e.at || new Date().toISOString();
    });

    const rawBoxes = s.boxAssignments && typeof s.boxAssignments === "object" ? s.boxAssignments : {};
    const boxIds = new Set(s.boxes.map((b) => b.id));
    s.boxAssignments = {};
    const usedBoxes = new Set();
    s.teams.forEach((t) => {
      const boxId = String(rawBoxes[t.id] || "").toUpperCase();
      if (boxIds.has(boxId) && !usedBoxes.has(boxId)) {
        s.boxAssignments[t.id] = boxId;
        usedBoxes.add(boxId);
      }
    });

    const rawRevealed = s.mysteryRevealed && typeof s.mysteryRevealed === "object" ? s.mysteryRevealed : {};
    s.mysteryRevealed = {};
    const mysteryRound = s.rounds.find((r) => r.type === "mystery");
    if (mysteryRound) {
      s.teams.forEach((t) => {
        if (rawRevealed[t.id] && s.boxAssignments[t.id]) {
          s.mysteryRevealed[t.id] = String(rawRevealed[t.id]);
        }
      });
      s.ledger.filter((e) => e.roundId === mysteryRound.id).forEach((e) => {
        if (!s.mysteryRevealed[e.teamId]) s.mysteryRevealed[e.teamId] = e.at || new Date().toISOString();
      });
      if (s.appliedRounds[mysteryRound.id]) {
        s.teams.forEach((t) => {
          if (s.boxAssignments[t.id] && !s.mysteryRevealed[t.id]) {
            s.mysteryRevealed[t.id] = s.appliedRounds[mysteryRound.id];
          }
        });
      } else {
        const boxed = s.teams.filter((t) => s.boxAssignments[t.id]);
        if (boxed.length && boxed.every((t) => s.mysteryRevealed[t.id])) {
          const times = boxed.map((t) => s.mysteryRevealed[t.id]).sort();
          s.appliedRounds[mysteryRound.id] = times[times.length - 1] || new Date().toISOString();
        }
      }
    }

    const rawPrevRanks = s.prevRanks && typeof s.prevRanks === "object" ? s.prevRanks : {};
    s.prevRanks = {};
    Object.keys(rawPrevRanks).forEach((id) => {
      if (teamIds.has(id)) s.prevRanks[id] = Number(rawPrevRanks[id]) || null;
    });

    s.updatedAt = String(s.updatedAt || new Date().toISOString());
    return s;
  }

  function seedState() {
    const base = window.LH_SEED ? clone(window.LH_SEED) : {};
    const now = Date.now();
    base.appliedRounds = base.appliedRounds && typeof base.appliedRounds === "object" ? base.appliedRounds : {};
    (base.rounds || []).forEach((r) => {
      if (Object.prototype.hasOwnProperty.call(base.appliedRounds, r.id) && !base.appliedRounds[r.id]) {
        const mins = Number.isFinite(Number(r.demoMinsAgo)) ? Number(r.demoMinsAgo) : 60;
        base.appliedRounds[r.id] = new Date(now - mins * 60000).toISOString();
      }
    });
    (base.ledger || []).forEach((e) => {
      if (!e.at && base.appliedRounds[e.roundId]) e.at = base.appliedRounds[e.roundId];
    });
    const s = normalizeState(base);
    s.updatedAt = new Date(now).toISOString();
    return s;
  }

  function readStored() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.teams) && Array.isArray(parsed.rounds) && Array.isArray(parsed.ledger)) {
        return normalizeState(parsed);
      }
    } catch (err) { /* private mode / blocked storage */ }
    return null;
  }

  function loadState() {
    const stored = readStored();
    if (stored) {
      const seedVersion = Number(window.LH_SEED && window.LH_SEED.version) || 0;
      if (stored.config.demo && stored.version < seedVersion) {
        const fresh = seedState();
        persist(fresh);
        return fresh;
      }
      return stored;
    }
    const fresh = seedState();
    persist(fresh);
    return fresh;
  }

  function persist(s = state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (err) { /* ignore */ }
  }

  function snapshotRanks() {
    state.prevRanks = {};
    leaderboard().forEach((t, i) => { state.prevRanks[t.id] = i + 1; });
  }

  /* ---------------- derivations ---------------- */

  function teamById(id) { return state.teams.find((t) => t.id === id); }
  function roundById(id) { return state.rounds.find((r) => r.id === id); }
  function boxById(id) { return state.boxes.find((b) => b.id === id); }
  function sortedRounds() { return [...state.rounds].sort((a, b) => a.number - b.number); }
  function appliedCount() { return state.rounds.filter((r) => state.appliedRounds[r.id]).length; }
  function baseAsset(team) { return Math.max(0, Number(team.startAsset) || 0); }

  function orderedLedger() {
    return [...state.ledger].sort((a, b) => a.roundNumber - b.roundNumber || a.seq - b.seq);
  }

  function ledgerFor(teamId) {
    return orderedLedger().filter((e) => e.teamId === teamId);
  }

  function applyEntry(value, entry) {
    if (entry.factor) return Math.round(value * entry.factor);
    return Math.round(value * (1 + (Number(entry.percent) || 0) / 100));
  }

  function computeAssets() {
    const values = new Map(state.teams.map((t) => [t.id, baseAsset(t)]));
    orderedLedger().forEach((e) => {
      if (!values.has(e.teamId)) return;
      values.set(e.teamId, applyEntry(values.get(e.teamId), e));
    });
    return values;
  }

  function teamHistory(teamId) {
    let value = baseAsset(teamById(teamId) || {});
    const out = [];
    ledgerFor(teamId).forEach((e) => {
      const before = value;
      value = applyEntry(value, e);
      out.push({ ...e, before, after: value });
    });
    return out;
  }

  function netImpact(entry) {
    if (entry.factor) return (entry.factor - 1) * 100;
    return Number(entry.percent) || 0;
  }

  function roundEntries(roundId) {
    return orderedLedger().filter((e) => e.roundId === roundId);
  }

  function unownedSituations(round) {
    return round.situations.filter((s) => {
      if (!s.establishment) return true;
      return !state.teams.some((t) => norm(t.establishment) === norm(s.establishment));
    });
  }

  function roundState(round) {
    if (state.appliedRounds[round.id]) return "applied";
    const next = sortedRounds().find((r) => !state.appliedRounds[r.id]);
    return next && next.id === round.id ? "next" : "upcoming";
  }

  function leaderboard() {
    const assets = computeAssets();
    const count = appliedCount();
    return state.teams.map((team) => {
      const start = baseAsset(team);
      const asset = assets.get(team.id) != null ? assets.get(team.id) : start;
      const history = ledgerFor(team.id);
      const last = history.length ? history[history.length - 1] : null;
      const pct = start > 0 ? ((asset - start) / start) * 100 : 0;
      const best = history.reduce((acc, e) => Math.max(acc, netImpact(e)), 0);
      return {
        ...team,
        start,
        asset,
        change: asset - start,
        pct,
        last,
        best,
        changes: history.length,
        appliedCount: count
      };
    }).sort((a, b) => b.asset - a.asset || a.name.localeCompare(b.name));
  }

  /* ---------------- formatting ---------------- */

  function moneyPrefix() {
    const c = state.config.currency || "₹";
    return /[A-Za-z]$/.test(c) ? c + " " : c;
  }

  function fmtNumber(n) {
    return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0));
  }

  function fmtMoney(n) {
    return moneyPrefix() + fmtNumber(n);
  }

  function fmtShort(n) {
    const v = Math.round(Number(n) || 0);
    const abs = Math.abs(v);
    const trim = (x) => x.toFixed(2).replace(/\.?0+$/, "");
    if (abs >= 10000000) return moneyPrefix() + trim(v / 10000000) + " Cr";
    if (abs >= 100000) return moneyPrefix() + trim(v / 100000) + " L";
    return moneyPrefix() + fmtNumber(v);
  }

  function fmtSignedMoney(n) {
    const v = Math.round(Number(n) || 0);
    if (!v) return moneyPrefix() + "0";
    return (v > 0 ? "+" : "−") + moneyPrefix() + fmtNumber(Math.abs(v));
  }

  function fmtPct(n, digits = 1) {
    const v = Number(n) || 0;
    const abs = Math.abs(v).toFixed(digits).replace(/\.0+$/, "");
    if (!v) return "0%";
    return (v > 0 ? "+" : "−") + abs + "%";
  }

  function impactLabel(entry) {
    if (entry.factor) {
      if (entry.factor >= 1) return "×" + entry.factor;
      return "÷" + (1 / entry.factor);
    }
    return fmtPct(entry.percent, 0);
  }

  function impactClass(entry) {
    return netImpact(entry) >= 0 ? "up" : "down";
  }

  function boxImpact(box) {
    if (box.factor) return box.factor >= 1 ? "×" + box.factor : "÷" + (1 / box.factor);
    return fmtPct(box.impact, 0);
  }

  function lastLabel(team) {
    if (!team.last) return "No rounds yet";
    const e = team.last;
    const what = e.boxId ? "Box " + e.boxId : (e.establishment || "Impact");
    return "R" + pad2(e.roundNumber) + " · " + what + " " + impactLabel(e);
  }

  function roundSummaryText(round) {
    if (round.type === "mystery") return "Mystery boxes A–F · one per team";
    if (!round.situations.length) return "No situations";
    return round.situations.map((s) => (s.establishment || "Unassigned") + " " + fmtPct(s.impact, 0)).join(" · ");
  }

  function fmtRelative(iso) {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return "";
    const diff = Date.now() - t;
    if (diff < 0) return "just now";
    const min = Math.floor(diff / 60000);
    if (min < 1) return "just now";
    if (min === 1) return "1 min ago";
    if (min < 60) return min + " min ago";
    const hrs = Math.floor(min / 60);
    if (hrs < 24) return hrs + (hrs === 1 ? " hr ago" : " hrs ago");
    return new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  }

  function fmtStamp(iso) {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return "—";
    return new Date(t).toLocaleString("en-IN", {
      day: "numeric", month: "short", hour: "numeric", minute: "2-digit"
    });
  }

  function fmtClock(d = new Date()) {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata"
    }).format(d).toUpperCase();
  }

  function movement(teamId, rank) {
    const prev = state.prevRanks ? state.prevRanks[teamId] : null;
    if (!prev || prev === rank) return '<span class="move flat">—</span>';
    if (prev > rank) return '<span class="move up">▲' + (prev - rank) + "</span>";
    return '<span class="move down">▼' + (rank - prev) + "</span>";
  }

  /* ---------------- rendering ---------------- */

  function renderAll() {
    const rows = leaderboard();
    renderHeader();
    renderStatusStrip();
    renderPodium(rows);
    renderStandings(rows);
    renderTeamsWall(rows);
    renderFeed();
    renderEvents();
    renderTicker();
    renderUpdatedAt();
    if (adminMode) renderAdmin();
    if (revealTeamId) renderReveal();
    lastAssets = new Map(rows.map((r) => [r.id, r.asset]));
  }

  function renderHeader() {
    const c = state.config;
    $("#brandTitle").innerHTML = esc(c.fest) + " <span>" + esc(c.edition) + "</span>";
    $("#brandSubtitle").textContent = c.subtitle || "";
    $("#demoChip").hidden = !c.demo;
    $("#pointsNote").textContent = appliedCount() + " of " + state.rounds.length + " rounds applied";
    document.title = (c.fest + " " + c.edition + " — Live Asset Standings").trim();
  }

  function renderStatusStrip() {
    const strip = $("#statusStrip");
    const idx = $(".status-index");
    const kicker = $("#statusKicker");
    const main = $("#statusMain");
    const meta = $("#statusMeta");
    const pulse = $("#statusPulse");

    if (!state.teams.length) {
      strip.dataset.mode = "idle";
      pulse.hidden = true;
      idx.textContent = "00";
      kicker.textContent = "Setup";
      main.textContent = "Add six teams";
      meta.textContent = "Control room → Teams";
      return;
    }
    if (!state.rounds.length) {
      strip.dataset.mode = "idle";
      pulse.hidden = true;
      idx.textContent = "00";
      kicker.textContent = "Setup";
      main.textContent = "Add the round sheet";
      meta.textContent = "Control room → Rounds";
      return;
    }

    const pending = sortedRounds().find((r) => !state.appliedRounds[r.id]);
    if (!pending) {
      const top = leaderboard()[0];
      strip.dataset.mode = "idle";
      pulse.hidden = true;
      idx.textContent = "06";
      kicker.textContent = "Final";
      main.textContent = top.name + " tops the asset sheet";
      meta.textContent = fmtMoney(top.asset);
      return;
    }

    strip.dataset.mode = "idle";
    pulse.hidden = true;
    idx.textContent = "R" + pad2(pending.number);
    kicker.textContent = "Up next";
    main.textContent = "Round " + pad2(pending.number) + " — " + pending.title;
    meta.textContent = roundSummaryText(pending);
  }

  function emptyState() {
    return (
      '<div class="empty-state">' +
        '<span class="empty-kicker">La Heista</span>' +
        '<h3>Build the board</h3>' +
        '<p>Add six teams, assign their establishments and set a starting asset. Then apply Round 01 in the control room.</p>' +
        '<button class="primary" data-action="open-setup">Set up the scoreboard</button>' +
      '</div>'
    );
  }

  function renderPodium(rows) {
    const podium = $("#podium");
    if (!rows.length) {
      podium.dataset.count = "0";
      podium.innerHTML = emptyState();
      return;
    }
    const count = Math.min(rows.length, 3);
    podium.dataset.count = String(count);
    const order = rows.length === 1 ? [0] : rows.length === 2 ? [0, 1] : [1, 0, 2];
    podium.innerHTML = order.filter((i) => rows[i]).map((idx) => {
      const team = rows[idx];
      const rank = idx + 1;
      const from = lastAssets.has(team.id) ? lastAssets.get(team.id) : 0;
      return (
        '<article class="podium-card rank-' + rank + '" style="--team-color:' + esc(team.color) + '">' +
          '<div class="rank-ghost" aria-hidden="true">' + rank + '</div>' +
          '<div class="podium-meta">' +
            '<span class="podium-pos">' + (rank === 1 ? "Asset leader" : rank === 2 ? "Runner-up" : "Third") + '</span>' +
            '<span class="podium-medal">' + rank + '</span>' +
          '</div>' +
          '<h3 class="podium-name">' + esc(team.name) + '</h3>' +
          '<div class="podium-points"><span class="num" data-from="' + from + '" data-to="' + team.asset + '">' + fmtMoney(from) + '</span><span class="unit">asset</span></div>' +
          '<div class="podium-line"><span class="team-dot" style="--team-color:' + esc(team.color) + '"></span>' +
            '<span>' + esc(team.establishment || "No establishment") + ' · ' + team.appliedCount + '/' + state.rounds.length + ' rounds</span></div>' +
        '</article>'
      );
    }).join("");
    $$("#podium .num").forEach((el) => {
      countMoney(el, Number(el.dataset.from) || 0, Number(el.dataset.to) || 0, 700);
    });
  }

  function renderStandings(rows) {
    const body = $("#standingsBody");
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="5" class="empty-cell">No teams yet. <button class="link-btn" data-action="open-setup">Set up the scoreboard</button></td></tr>';
      return;
    }
    body.innerHTML = rows.map((team, i) => {
      const rank = i + 1;
      const from = lastAssets.has(team.id) ? lastAssets.get(team.id) : 0;
      const changed = lastAssets.has(team.id) && from !== team.asset;
      return (
        '<tr class="' + (rank === 1 ? "top-1 " : "") + (changed ? "changed" : "") + '" data-team="' + esc(team.id) + '">' +
          '<td><div class="rank-cell"><span class="rank-num">' + rank + '</span>' + movement(team.id, rank) + '</div></td>' +
          '<td><div class="team-cell" style="--team-color:' + esc(team.color) + '">' +
            '<span class="team-dot"></span><span class="team-name">' + esc(team.name) + '</span></div></td>' +
          '<td class="establishment-cell">' + esc(team.establishment || "—") + '</td>' +
          '<td class="last-cell">' + esc(lastLabel(team)) + '</td>' +
          '<td class="num"><span class="pts asset-num" data-to="' + team.asset + '">' + fmtMoney(from) + '</span></td>' +
        '</tr>'
      );
    }).join("");
    $$("#standingsBody .asset-num").forEach((el) => {
      const tr = el.closest("tr");
      const id = tr ? tr.dataset.team : "";
      const from = lastAssets.has(id) ? lastAssets.get(id) : 0;
      countMoney(el, from, Number(el.dataset.to) || 0);
    });
  }

  function renderTeamsWall(rows) {
    const wall = $("#teamWall");
    $("#teamCount").textContent = String(rows.length);
    $("#roundCount").textContent = String(appliedCount());
    $("#roundTotal").textContent = String(state.rounds.length);

    if (!rows.length) {
      wall.innerHTML =
        '<div class="wall-empty">' +
          '<span class="wall-empty-kicker">The board is blank</span>' +
          '<p>Add six teams in the control room and their tiles appear here.</p>' +
          '<button class="league-link" type="button" data-action="open-setup">Set up the teams <span aria-hidden="true">→</span></button>' +
        '</div>';
      return;
    }

    wall.innerHTML = rows.map((team, i) => {
      const rank = i + 1;
      const pctClass = team.pct > 0.0001 ? "up" : team.pct < -0.0001 ? "down" : "flat";
      const arrow = team.pct > 0.0001 ? "▲" : team.pct < -0.0001 ? "▼" : "—";
      return (
        '<button class="team-tile" type="button" data-team="' + esc(team.id) + '"' +
          ' style="--team-color:' + esc(team.color) + ';--i:' + i + '"' +
          ' aria-label="Open ' + esc(team.name) + ', rank ' + rank + ', ' + esc(fmtMoney(team.asset)) + ' asset">' +
          '<span class="tile-top">' +
            '<span class="tile-rank"><small>Rank</small>' + pad2(rank) + '</span>' +
            '<span class="tile-arrow" aria-hidden="true">↗</span>' +
          '</span>' +
          '<span class="tile-main">' +
            '<span class="tile-name">' + esc(team.name) + '</span>' +
            '<span class="tile-code">' + esc(team.short) + (team.establishment ? ' · ' + esc(team.establishment) : '') + '</span>' +
            '<span class="tile-last">' + esc(lastLabel(team)) + '</span>' +
          '</span>' +
          '<span class="tile-foot">' +
            '<span class="tile-points">' + fmtMoney(team.asset) + '<em>asset</em></span>' +
            '<span class="tile-medals">' +
              '<span class="' + pctClass + '">' + arrow + ' ' + fmtPct(team.pct, 1) + '</span>' +
              '<span>' + team.appliedCount + '/' + state.rounds.length + '</span>' +
            '</span>' +
          '</span>' +
        '</button>'
      );
    }).join("");
  }

  function dossierHtml(team, rank) {
    const history = teamHistory(team.id);
    const ledger = history.length
      ? history.map((e) => {
          const cls = impactClass(e);
          const where = e.boxId ? "Box " + e.boxId : (e.establishment || "Impact");
          return (
            '<li class="ledger-row">' +
              '<span class="ledger-event"><b>' + esc(e.label) + '</b>' +
                '<span>R' + pad2(e.roundNumber) + ' · ' + esc(where) + '</span></span>' +
              '<span class="ledger-place"><i class="impact-badge ' + cls + '">' + impactLabel(e) + '</i></span>' +
              '<span class="ledger-score">' + fmtMoney(e.after) + '</span>' +
              '<span class="ledger-pts ' + cls + '">' + fmtSignedMoney(e.after - e.before) + '</span>' +
            '</li>'
          );
        }).join("")
      : '<li class="ledger-empty">No rounds have hit this team yet.</li>';

    const pctClass = team.pct > 0.0001 ? "up" : team.pct < -0.0001 ? "down" : "";

    return (
      '<div class="dossier">' +
        '<div class="dossier-id">' +
          '<span class="dossier-ghost" aria-hidden="true">' + pad2(rank) + '</span>' +
          '<div class="dossier-idtop">' +
            '<span class="dossier-eyebrow">Contingent ' + pad2(rank) + ' · ' + esc(team.short) + '</span>' +
            '<h2 class="dossier-name" id="revealName">' + esc(team.name) + '</h2>' +
            '<div class="dossier-sub"><span class="team-dot" style="--team-color:' + esc(team.color) + '"></span>' +
              esc(team.establishment || "No establishment") + ' · ' + plural(team.changes, "change") + '</div>' +
          '</div>' +
          '<div class="dossier-bottom">' +
            '<div class="dossier-points"><span class="num" data-to="' + team.asset + '">0</span><span class="unit">asset</span></div>' +
            '<div class="dossier-move">' + movement(team.id, rank) +
              '<span>' + fmtSignedMoney(team.change) + ' since start · ' + fmtShort(team.start) + ' base</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="dossier-side">' +
          '<div class="dossier-stats">' +
            '<div class="stat"><span class="stat-k">Start</span><b>' + fmtShort(team.start) + '</b></div>' +
            '<div class="stat"><span class="stat-k">Change</span><b class="' + pctClass + '">' + fmtPct(team.pct, 1) + '</b></div>' +
            '<div class="stat"><span class="stat-k">Best hit</span><b class="up">' + (team.best > 0 ? fmtPct(team.best, 0) : "—") + '</b></div>' +
            '<div class="stat"><span class="stat-k">Rounds</span><b>' + team.appliedCount + '/' + state.rounds.length + '</b></div>' +
          '</div>' +
          '<div class="dossier-ledger">' +
            '<div class="ledger-head"><span>Round</span><span>Impact</span>' +
              '<span class="ledger-score-h">Asset</span><span class="ledger-pts-h">Δ</span></div>' +
            '<ul class="ledger-list">' + ledger + '</ul>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderReveal() {
    if (!revealTeamId) return;
    const rows = leaderboard();
    const idx = rows.findIndex((t) => t.id === revealTeamId);
    if (idx < 0) { closeReveal(); return; }
    const team = rows[idx];
    const card = $("#revealCard");
    card.style.setProperty("--team-color", team.color);
    $("#revealKicker").textContent =
      "Contingent " + pad2(idx + 1) + " / " + state.config.fest + " " + state.config.edition;
    $("#revealBody").innerHTML = dossierHtml(team, idx + 1);
    $$("#revealBody .dossier-points .num").forEach((el) => {
      countMoney(el, 0, Number(el.dataset.to) || 0, 900);
    });
  }

  function insetFromTile(tileRect, cardRect) {
    return "inset(" +
      Math.max(0, Math.round(tileRect.top - cardRect.top)) + "px " +
      Math.max(0, Math.round(cardRect.right - tileRect.right)) + "px " +
      Math.max(0, Math.round(cardRect.bottom - tileRect.bottom)) + "px " +
      Math.max(0, Math.round(tileRect.left - cardRect.left)) + "px)";
  }

  function openReveal(teamId, tileEl) {
    if (!leaderboard().some((t) => t.id === teamId)) return;
    const wrap = $("#reveal");
    const card = $("#revealCard");
    clearTimeout(revealTimer);
    revealTeamId = teamId;
    revealTileEl = tileEl || document.querySelector('.team-tile[data-team="' + teamId + '"]');
    renderReveal();
    wrap.hidden = false;
    document.body.classList.add("reveal-open");
    document.querySelector(".app").inert = true;
    requestAnimationFrame(() => wrap.classList.add("open"));

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = revealTileEl ? revealTileEl.getBoundingClientRect() : null;
    if (reduce || !from) {
      wrap.classList.add("settled");
      card.focus({ preventScroll: true });
      return;
    }

    const to = card.getBoundingClientRect();
    card.style.transition = "none";
    card.style.clipPath = insetFromTile(from, to);
    void card.offsetWidth;
    requestAnimationFrame(() => {
      card.style.transition = "clip-path .62s cubic-bezier(.16,1,.3,1)";
      card.style.clipPath = "inset(0px 0px 0px 0px)";
    });
    revealTimer = setTimeout(() => {
      wrap.classList.add("settled");
      card.focus({ preventScroll: true });
    }, 300);
  }

  function closeReveal({ restoreFocus = true } = {}) {
    const wrap = $("#reveal");
    if (wrap.hidden) return;
    clearTimeout(revealTimer);
    const card = $("#revealCard");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tile = revealTileEl && document.contains(revealTileEl) ? revealTileEl : null;
    const lastId = revealTeamId;

    const finish = () => {
      wrap.hidden = true;
      card.style.transition = "";
      card.style.clipPath = "";
      document.body.classList.remove("reveal-open");
      document.querySelector(".app").inert = false;
      revealTeamId = null;
      revealTileEl = null;
      if (!restoreFocus) return;
      const target = tile || document.querySelector('.team-tile[data-team="' + lastId + '"]');
      if (target) target.focus({ preventScroll: true });
    };

    wrap.classList.remove("settled");
    wrap.classList.remove("open");
    if (reduce || !tile) { finish(); return; }
    const from = tile.getBoundingClientRect();
    const to = card.getBoundingClientRect();
    card.style.transition = "clip-path .42s cubic-bezier(.7,0,.84,0)";
    card.style.clipPath = insetFromTile(from, to);
    revealTimer = setTimeout(finish, 430);
  }

  function stepReveal(dir) {
    const rows = leaderboard();
    if (!revealTeamId || rows.length < 2) return;
    const idx = rows.findIndex((t) => t.id === revealTeamId);
    if (idx < 0) return;
    const next = rows[(idx + dir + rows.length) % rows.length];
    revealTeamId = next.id;
    revealTileEl = document.querySelector('.team-tile[data-team="' + next.id + '"]') || revealTileEl;
    renderReveal();
  }

  function setView(name, { push = true } = {}) {
    currentView = name === "board" ? "board" : "teams";
    const isTeams = currentView === "teams";
    $("#viewTeams").hidden = !isTeams;
    $("#viewBoard").hidden = isTeams;
    $$(".view-btn").forEach((btn) => {
      const on = btn.dataset.view === currentView;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    closeReveal({ restoreFocus: false });
    if (isTeams) {
      const wall = $("#teamWall");
      wall.classList.remove("enter");
      void wall.offsetWidth;
      wall.classList.add("enter");
    }
    if (push) {
      try { history.replaceState(null, "", isTeams ? "#teams" : "#board"); } catch (err) { /* file:// */ }
    }
  }

  function countMoney(el, from, to, duration = 650) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || from === to) { el.textContent = fmtMoney(to); return; }
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtMoney(from + (to - from) * eased);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = fmtMoney(to);
    };
    requestAnimationFrame(step);
  }

  function renderFeed() {
    const feed = $("#feed");
    const applied = sortedRounds()
      .filter((r) => state.appliedRounds[r.id])
      .sort((a, b) => b.number - a.number)
      .slice(0, 4);
    if (!applied.length) {
      feed.innerHTML = '<li class="admin-empty">No rounds applied yet.</li>';
      return;
    }
    feed.innerHTML = applied.map((round) => {
      const rows = roundEntries(round.id).map((e) => {
        const team = teamById(e.teamId);
        const where = [e.establishment, e.boxId ? "Box " + e.boxId : ""].filter(Boolean).join(" · ");
        return (
          '<div class="feed-row">' +
            '<span class="delta-badge ' + impactClass(e) + '">' + impactLabel(e) + '</span>' +
            '<span class="feed-team">' + esc(team ? team.name : "Unknown team") + '</span>' +
            '<span class="feed-names">' + esc(where || e.label) + '</span>' +
          '</div>'
        );
      }).join("");
      return (
        '<li class="feed-item">' +
          '<div class="feed-head"><span class="feed-event">R' + pad2(round.number) + ' · ' + esc(round.title) + '</span>' +
          '<span class="feed-time">' + esc(fmtRelative(state.appliedRounds[round.id])) + '</span></div>' +
          (rows || '<div class="feed-row"><span class="feed-names">No impacts recorded.</span></div>') +
        '</li>'
      );
    }).join("");
  }

  function renderEvents() {
    const list = $("#eventsList");
    const rounds = sortedRounds();
    if (!rounds.length) {
      list.innerHTML = '<li class="admin-empty" style="padding:14px 17px">No rounds yet.</li>';
      return;
    }
    list.innerHTML = rounds.map((round) => {
      const st = roundState(round);
      const chip = st === "applied" ? "done" : st === "next" ? "next" : "";
      const label = st === "applied" ? TX("sb.applied", "Applied") : st === "next" ? TX("sb.upNext", "Up next") : TX("sb.queued", "Queued");
      return (
        '<li class="event-row">' +
          '<span class="event-time">R' + pad2(round.number) + '</span>' +
          '<div class="event-main"><div class="event-name">' + esc(round.title) + '</div>' +
          '<div class="event-venue">' + esc(roundSummaryText(round)) + '</div></div>' +
          '<span class="chip ' + chip + '">' + label + '</span>' +
        '</li>'
      );
    }).join("");
  }

  function renderTicker() {
    const track = $("#ticker");
    const rows = leaderboard();
    const rowById = new Map(rows.map((t) => [t.id, t]));
    const items = [...(state.config.ticker || [])];
    if (rows.length) {
      items.push(rows[0].name + " leads the asset sheet at " + fmtMoney(rows[0].asset));
    }
    sortedRounds()
      .filter((r) => state.appliedRounds[r.id])
      .sort((a, b) => b.number - a.number)
      .slice(0, 3)
      .forEach((round) => {
        roundEntries(round.id).forEach((e) => {
          const team = rowById.get(e.teamId);
          if (!team) return;
          const what = e.boxId ? "Mystery Box " + e.boxId : (e.establishment || "Impact");
          items.push("R" + pad2(round.number) + " · " + what + " " + impactLabel(e) + " → " + team.name + " at " + fmtMoney(team.asset));
        });
      });
    if (!items.length) { track.innerHTML = ""; return; }
    const text = items.map((t) => String(t).trim()).filter(Boolean).join("   ◆   ") + "   ◆   ";
    track.style.setProperty("--ticker-duration", Math.max(30, Math.min(90, text.length * 0.22)) + "s");
    track.innerHTML = "<span>" + esc(text) + "</span><span>" + esc(text) + "</span>";
  }

  function renderUpdatedAt() {
    const t = state.updatedAt || new Date().toISOString();
    $("#updatedAt").textContent = "Updated " + fmtRelative(t);
  }

  /* ---------------- control room ---------------- */

  function renderAdmin() {
    renderRoundSummary();
    renderRoundsAdmin();
    renderTeamsAdmin();
    renderSettingsForm();
    renderDataSummary();
    renderEstablishmentOptions();
  }

  function renderRoundSummary() {
    $("#roundSummary").innerHTML =
      '<span><b>' + appliedCount() + '</b> of <b>' + state.rounds.length + '</b> applied</span>' +
      '<span>Base <b>' + fmtMoney(state.config.defaultAsset) + '</b></span>' +
      '<span><b>' + state.ledger.length + '</b> ledger entries</span>';
  }

  function renderRoundsAdmin() {
    const wrap = $("#roundsAdmin");
    if (!state.rounds.length) {
      wrap.innerHTML = '<div class="admin-empty">No rounds in the seed. Check data.js.</div>';
      return;
    }
    wrap.innerHTML = sortedRounds().map((round) => {
      const st = roundState(round);
      const applied = st === "applied";
      const entries = roundEntries(round.id);
      const isMystery = round.type === "mystery";
      const stateLabel = applied ? TX("sb.applied", "Applied") : st === "next" ? TX("sb.upNext", "Up next") : TX("sb.queued", "Queued");

      const situations = round.situations.map((s) => {
        const owners = state.teams.filter((t) => norm(t.establishment) === norm(s.establishment));
        return (
          '<li class="situation">' +
            '<span class="situation-est">' + esc(s.establishment || "Unassigned") + '</span>' +
            '<span class="situation-title">' + esc(s.title) + '</span>' +
            '<span class="impact-badge ' + (s.impact >= 0 ? "up" : "down") + '">' + fmtPct(s.impact, 0) + '</span>' +
            (owners.length || applied ? '' : '<span class="situation-warn">no owner</span>') +
          '</li>'
        );
      }).join("");

      const appliedRows = entries.map((e) => {
        const team = teamById(e.teamId);
        const box = e.boxId ? boxById(e.boxId) : null;
        const what = box ? "Box " + box.id + " · " + box.title : (e.establishment || "Impact");
        return (
          '<li class="applied-row">' +
            '<span>' + esc(team ? team.name : "Unknown") + ' · ' + esc(what) + '</span>' +
            '<b class="' + impactClass(e) + '">' + impactLabel(e) + '</b>' +
          '</li>'
        );
      }).join("");

      let mysteryBlock = "";
      if (isMystery) {
        if (applied) {
          mysteryBlock = '';
        } else if (!state.teams.length) {
          mysteryBlock = '<div class="round-warn">Add teams first, then assign a box to each.</div>';
        } else {
          mysteryBlock =
            '<div class="box-assign">' +
              '<div class="box-assign-head"><span>Team</span><span>Mystery box</span></div>' +
              state.teams.map((team) => {
                const assigned = state.boxAssignments[team.id] || "";
                const used = new Set(Object.values(state.boxAssignments));
                const options = state.boxes.map((box) => {
                  const taken = used.has(box.id) && assigned !== box.id;
                  return '<option value="' + esc(box.id) + '"' + (assigned === box.id ? " selected" : "") +
                    (taken ? " disabled" : "") + '>' +
                    esc(box.id + " — " + box.title + " (" + boxImpact(box) + ")") + '</option>';
                }).join("");
                return '<div class="box-row">' +
                  '<span class="box-team">' + esc(team.name) + '<em>' + esc(team.establishment || "No establishment") + '</em></span>' +
                  '<select data-action="assign-box" data-team="' + esc(team.id) + '" aria-label="Mystery box for ' + esc(team.name) + '">' +
                    '<option value="">— pick a box —</option>' + options +
                  '</select>' +
                '</div>';
              }).join("") +
            '</div>' +
            '<button class="ghost wide spaced" type="button" data-action="shuffle-boxes">Shuffle boxes</button>';
        }
      }

      const unowned = !applied && !isMystery ? unownedSituations(round) : [];
      const warn = unowned.length
        ? '<div class="round-warn">No team owns ' + unowned.map((s) => "“" + esc(s.establishment || "Unassigned") + "”").join(", ") +
          ' — ' + (unowned.length === 1 ? "that impact" : "those impacts") + ' will be skipped.</div>'
        : "";
      const canApply = state.teams.length > 0 &&
        (!isMystery || state.teams.every((t) => state.boxAssignments[t.id]));

      const actions = applied
        ? '<div class="round-actions"><span class="round-note">' + esc(TX("sb.applied", "Applied")) + ' ' + esc(fmtStamp(state.appliedRounds[round.id])) + '</span>' +
          '<button class="ghost danger compact" type="button" data-action="unapply-round" data-id="' + esc(round.id) + '">Undo round</button></div>'
        : '<div class="round-actions"><span class="round-note">' +
          (isMystery ? "Assign one box per team, then apply." : "Applies these impacts to current assets.") +
          '</span><button class="primary compact" type="button" data-action="apply-round" data-id="' + esc(round.id) + '"' +
          (canApply ? "" : " disabled") + '>Apply round</button></div>';

      return (
        '<article class="admin-round ' + st + '">' +
          '<div class="round-top">' +
            '<span class="round-no">' + pad2(round.number) + '</span>' +
            '<div class="round-id"><h3>' + esc(round.title) + '</h3>' +
              '<span>' + esc(round.type.toUpperCase()) + ' · ' +
                (isMystery ? "6 boxes" : plural(round.situations.length, "impact")) + '</span></div>' +
            '<span class="round-state ' + st + '">' + stateLabel + '</span>' +
          '</div>' +
          (situations ? '<ul class="situation-list">' + situations + '</ul>' : '') +
          mysteryBlock +
          warn +
          (applied && appliedRows ? '<ul class="applied-list">' + appliedRows + '</ul>' : '') +
          actions +
        '</article>'
      );
    }).join("");
  }

  function renderTeamsAdmin() {
    const wrap = $("#teamsAdmin");
    const rows = leaderboard();
    const rowById = new Map(rows.map((t) => [t.id, t]));
    if (!state.teams.length) {
      wrap.innerHTML = '<div class="admin-empty">No teams yet. Add the first one above.</div>';
      return;
    }
    wrap.innerHTML = state.teams.map((team) => {
      const row = rowById.get(team.id) || team;
      const box = state.boxAssignments[team.id] ? " · Box " + state.boxAssignments[team.id] : "";
      return (
        '<div class="admin-item' + (editingTeam === team.id ? " editing" : "") + '">' +
          '<span class="team-dot" style="--team-color:' + esc(team.color) + '"></span>' +
          '<div class="grow"><div class="title">' + esc(team.name) + ' <span class="item-code">' + esc(team.short) + '</span></div>' +
          '<div class="sub">' + esc(team.establishment || "No establishment") + ' · ' + fmtMoney(team.startAsset) +
            ' start · ' + plural(row.changes || 0, "change") + box + '</div></div>' +
          '<button class="mini-btn" data-action="edit-team" data-id="' + esc(team.id) + '" title="Edit team" aria-label="Edit team">✎</button>' +
          '<button class="mini-btn danger" data-action="delete-team" data-id="' + esc(team.id) + '" title="Delete" aria-label="Delete team">✕</button>' +
        '</div>'
      );
    }).join("");
  }

  function renderSettingsForm() {
    const c = state.config;
    $("#sFest").value = c.fest || "";
    $("#sEdition").value = c.edition || "";
    $("#sSubtitle").value = c.subtitle || "";
    $("#sCurrency").value = c.currency || "₹";
    $("#sDefaultAsset").value = c.defaultAsset || 0;
    $("#sPurchaseMinutes").value = c.purchaseMinutes != null ? c.purchaseMinutes : 5;
    $("#sSwapMinutes").value = c.swapMinutes != null ? c.swapMinutes : 3;
    $("#sTicker").value = (c.ticker || []).join("\n");
    $("#sDemo").checked = !!c.demo;
  }

  function renderDataSummary() {
    $("#dataSummary").textContent =
      state.teams.length + " teams · " +
      appliedCount() + " of " + state.rounds.length + " rounds applied · " +
      state.ledger.length + " ledger entries";
  }

  function renderEstablishmentOptions() {
    const list = $("#establishmentList");
    const names = new Set();
    state.rounds.forEach((r) => r.situations.forEach((s) => { if (s.establishment) names.add(s.establishment); }));
    state.teams.forEach((t) => { if (t.establishment) names.add(t.establishment); });
    list.innerHTML = [...names].sort((a, b) => a.localeCompare(b))
      .map((n) => '<option value="' + esc(n) + '"></option>').join("");
  }

  /* ---------------- editing flows ---------------- */

  function startEditTeam(team) {
    editingTeam = team.id;
    $("#tName").value = team.name;
    $("#tEstablishment").value = team.establishment || "";
    $("#tShort").value = team.short;
    $("#tColor").value = team.color;
    $("#tStart").value = team.startAsset;
    $("#teamSubmit").textContent = "Save changes";
    $("#cancelTeamEdit").hidden = false;
    renderTeamsAdmin();
    $("#teamForm").scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function resetTeamForm() {
    editingTeam = null;
    $("#teamForm").reset();
    $("#teamSubmit").textContent = "Add team";
    $("#cancelTeamEdit").hidden = true;
    $("#tColor").value = PALETTE[state.teams.length % PALETTE.length];
    $("#tStart").value = state.config.defaultAsset;
  }

  function clearAllEditors() {
    resetTeamForm();
  }

  /* ---------------- actions: rounds ---------------- */

  function maxSeq() {
    return state.ledger.reduce((max, e) => Math.max(max, Number(e.seq) || 0), 0);
  }

  function applyRound(roundId) {
    const round = roundById(roundId);
    if (!round) return;
    if (state.appliedRounds[round.id]) { toast("Round already applied.", true); return; }
    if (!state.teams.length) { toast("Add teams first.", true); return; }

    const now = new Date().toISOString();
    let seq = maxSeq();
    const entries = [];
    const skipped = [];
    const isMystery = round.type === "mystery";

    if (isMystery) {
      const missing = state.teams.filter((t) => !state.boxAssignments[t.id]);
      if (missing.length) { toast("Assign a mystery box to every team first.", true); return; }
      state.teams.forEach((team) => {
        const box = boxById(state.boxAssignments[team.id]);
        if (!box) return;
        entries.push({
          id: uid("l"), seq: ++seq, roundId: round.id, roundNumber: round.number,
          teamId: team.id, label: "Mystery Box " + box.id + " — " + box.title,
          establishment: team.establishment, boxId: box.id,
          percent: box.factor ? 0 : box.impact, factor: box.factor || null,
          kind: box.kind, at: now
        });
      });
      if (!entries.length) { toast("No mystery boxes could be applied.", true); return; }
    } else {
      round.situations.forEach((s) => {
        const owners = state.teams.filter((t) => norm(t.establishment) === norm(s.establishment));
        if (!owners.length) { skipped.push(s.establishment || "Unassigned"); return; }
        owners.forEach((team) => {
          entries.push({
            id: uid("l"), seq: ++seq, roundId: round.id, roundNumber: round.number,
            teamId: team.id, label: s.title, establishment: s.establishment,
            boxId: "", percent: s.impact, factor: null, kind: s.kind, at: now
          });
        });
      });
      if (!entries.length) {
        toast("No team owns " + skipped.join(", ") + " — nothing applied.", true);
        return;
      }
    }

    snapshotRanks();
    state.ledger.push(...entries);
    state.appliedRounds[round.id] = now;
    state.updatedAt = now;
    persist();
    renderAll();
    toast("Round " + pad2(round.number) + " applied" +
      (skipped.length ? " — skipped " + skipped.join(", ") + "." : "."));
  }

  function unapplyRound(roundId) {
    const round = roundById(roundId);
    if (!round || !state.appliedRounds[round.id]) return;
    if (!confirm("Undo Round " + pad2(round.number) + "? Its impacts will be removed and every later round will be recalculated.")) return;
    snapshotRanks();
    state.ledger = state.ledger.filter((e) => e.roundId !== round.id);
    delete state.appliedRounds[round.id];
    state.updatedAt = new Date().toISOString();
    persist();
    renderAll();
    toast("Round " + pad2(round.number) + " undone.");
  }

  function assignBox(teamId, boxId) {
    const mystery = state.rounds.find((r) => r.type === "mystery");
    if (mystery && state.appliedRounds[mystery.id]) {
      toast("Undo the mystery round before changing boxes.", true);
      renderAdmin();
      return;
    }
    const id = String(boxId || "").toUpperCase();
    if (id && !boxById(id)) return;
    const current = state.boxAssignments[teamId] || "";
    if (id && current !== id) {
      const other = Object.keys(state.boxAssignments).find((t) => t !== teamId && state.boxAssignments[t] === id);
      if (other) {
        if (current) state.boxAssignments[other] = current;
        else delete state.boxAssignments[other];
      }
    }
    if (id) state.boxAssignments[teamId] = id;
    else delete state.boxAssignments[teamId];
    state.updatedAt = new Date().toISOString();
    persist();
    renderAll();
  }

  function shuffleBoxes() {
    if (!state.teams.length) { toast("Add teams first.", true); return; }
    const ids = state.boxes.map((b) => b.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    state.boxAssignments = {};
    state.teams.slice(0, ids.length).forEach((team, i) => {
      state.boxAssignments[team.id] = ids[i];
    });
    state.updatedAt = new Date().toISOString();
    persist();
    renderAll();
    toast("Mystery boxes shuffled.");
  }

  function onRoundsAdminClick(e) {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    if (btn.dataset.action === "apply-round") { applyRound(btn.dataset.id); return; }
    if (btn.dataset.action === "unapply-round") { unapplyRound(btn.dataset.id); return; }
    if (btn.dataset.action === "shuffle-boxes") { shuffleBoxes(); return; }
  }

  function onRoundsAdminChange(e) {
    const sel = e.target.closest("[data-action='assign-box']");
    if (!sel) return;
    assignBox(sel.dataset.team, sel.value);
  }

  /* ---------------- actions: teams ---------------- */

  function saveTeam(e) {
    e.preventDefault();
    const name = $("#tName").value.trim();
    if (!name) return;
    const editingId = editingTeam;
    if (!editingId && state.teams.length >= 6) {
      toast("Six teams only — edit or remove one first.", true);
      return;
    }
    if (state.teams.some((t) => t.id !== editingId && t.name.toLowerCase() === name.toLowerCase())) {
      toast("A team with that name already exists.", true); return;
    }
    const establishment = $("#tEstablishment").value.trim();
    if (establishment && state.teams.some((t) => t.id !== editingId && norm(t.establishment) === norm(establishment))) {
      toast("That establishment is already assigned to another team.", true); return;
    }
    const short = ($("#tShort").value.trim().toUpperCase() || initials(name)).slice(0, 4);
    const color = isHex($("#tColor").value) ? $("#tColor").value : PALETTE[state.teams.length % PALETTE.length];
    const rawStart = $("#tStart").value.trim();
    const startAsset = rawStart === "" ? state.config.defaultAsset : Math.max(0, Number(rawStart) || 0);

    const values = { name, establishment, short, color, startAsset };
    if (editingId) {
      const team = teamById(editingId);
      if (!team) { toast("That team no longer exists.", true); resetTeamForm(); return; }
      snapshotRanks();
      Object.assign(team, values);
    } else {
      state.teams.push({ id: uid("t"), ...values });
    }
    state.updatedAt = new Date().toISOString();
    persist();
    renderAll();
    resetTeamForm();
    toast(editingId ? "Team updated — assets recalculated." : "Team added.");
  }

  function onTeamsAdminClick(e) {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.action === "edit-team") {
      const team = teamById(id);
      if (team) startEditTeam(team);
      return;
    }
    if (btn.dataset.action === "delete-team") {
      const team = teamById(id);
      if (!team) return;
      if (!confirm("Delete " + team.name + "? Its ledger entries and box assignment will be removed.")) return;
      snapshotRanks();
      state.teams = state.teams.filter((t) => t.id !== id);
      state.ledger = state.ledger.filter((e) => e.teamId !== id);
      delete state.boxAssignments[id];
      delete state.prevRanks[id];
      state.updatedAt = new Date().toISOString();
      if (editingTeam === id) resetTeamForm();
      persist();
      renderAll();
      toast("Team deleted.");
    }
  }

  function seedEstablishments() {
    if (state.teams.length !== 6) { toast("Add all six teams first.", true); return; }
    if (!confirm("Assign Hospital, Air Force, Police Station, Hotel & Restaurant and Garage to the six teams in order? The sixth stays blank. Only future rounds are affected.")) return;
    snapshotRanks();
    state.teams.forEach((team, i) => {
      team.establishment = BRIEF_ESTABLISHMENTS[i] || "";
    });
    state.updatedAt = new Date().toISOString();
    persist();
    renderAll();
    toast("Establishments assigned to the six teams.");
  }

  function bulkAddTeams() {
    const text = $("#bulkTeams").value;
    const lines = text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!lines.length) { toast("Paste at least one team.", true); return; }
    let added = 0, skipped = 0;
    lines.forEach((line) => {
      if (state.teams.length >= 6) { skipped++; return; }
      const parts = line.split("|").map((s) => s.trim());
      const name = parts[0];
      if (!name || state.teams.some((t) => t.name.toLowerCase() === name.toLowerCase())) { skipped++; return; }
      const establishment = parts[1] || "";
      if (establishment && state.teams.some((t) => norm(t.establishment) === norm(establishment))) { skipped++; return; }
      const short = (parts[2] || initials(name)).slice(0, 4).toUpperCase();
      const color = isHex(parts[3]) ? parts[3] : PALETTE[state.teams.length % PALETTE.length];
      const rawStart = parts[4];
      const startAsset = rawStart ? Math.max(0, Number(rawStart) || 0) : state.config.defaultAsset;
      state.teams.push({ id: uid("t"), name, establishment, short, color, startAsset });
      added++;
    });
    if (added) {
      state.updatedAt = new Date().toISOString();
      persist(); renderAll();
      $("#bulkTeams").value = "";
    }
    toast(
      added
        ? "Added " + plural(added, "team") + (skipped ? ", skipped " + skipped + " duplicate or overflow" + (skipped === 1 ? "" : "s") : "") + "."
        : "No teams added — check for duplicates, establishments or the six-team limit.",
      !added
    );
  }

  /* ---------------- actions: settings & data ---------------- */

  function saveSettings(e) {
    e.preventDefault();
    const c = state.config;
    c.fest = $("#sFest").value.trim() || "La Heista";
    c.edition = $("#sEdition").value.trim();
    c.subtitle = $("#sSubtitle").value.trim();
    c.currency = ($("#sCurrency").value.trim() || "₹").slice(0, 3);
    c.defaultAsset = Math.max(0, Number($("#sDefaultAsset").value) || 0);
    c.purchaseMinutes = Math.max(0, Number($("#sPurchaseMinutes").value) || 0);
    c.swapMinutes = Math.max(0, Number($("#sSwapMinutes").value) || 0);
    c.ticker = $("#sTicker").value.split("\n").map((s) => s.trim()).filter(Boolean);
    c.demo = $("#sDemo").checked;
    state.updatedAt = new Date().toISOString();
    persist(); renderAll();
    toast("Settings saved.");
  }

  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function exportBackup() {
    download(
      "la-heista-asset-game-backup.json",
      JSON.stringify(state, null, 2),
      "application/json"
    );
    toast("Backup downloaded.");
  }

  function csvCell(value) {
    const s = String(value == null ? "" : value);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCsv() {
    const rows = leaderboard();
    const header = ["Rank", "Team", "Short", "Establishment", "Start Asset", "Current Asset", "Change", "Change %", "Rounds Applied"];
    const lines = rows.map((t, i) => [
      i + 1, t.name, t.short, t.establishment, t.start, t.asset, t.change,
      t.pct.toFixed(2), t.appliedCount
    ]);
    const csv = "\uFEFF" + [header, ...lines].map((r) => r.map(csvCell).join(",")).join("\r\n");
    download("la-heista-asset-standings.csv", csv, "text/csv;charset=utf-8");
    toast("Standings CSV downloaded.");
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data || !Array.isArray(data.teams) || !Array.isArray(data.rounds) || !Array.isArray(data.ledger)) {
          throw new Error("bad shape");
        }
        state = normalizeState(data);
        state.updatedAt = new Date().toISOString();
        clearAllEditors();
        persist();
        renderAll();
        toast("Backup imported.");
      } catch (err) {
        toast("That isn’t a valid asset-game backup. Old event-based backups won’t import.", true);
      }
    };
    reader.readAsText(file);
  }

  function loadSample() {
    if (!confirm("Replace the current data with the sample asset game?")) return;
    state = seedState();
    clearAllEditors();
    persist();
    renderAll();
    toast("Sample game loaded.");
  }

  function clearAll() {
    if (!confirm("Start empty? This removes all teams and round history from this browser. Export a backup first if you need one.")) return;
    state = normalizeState({
      config: { ...state.config, demo: false },
      teams: [],
      rounds: state.rounds,
      boxes: state.boxes,
      ledger: [],
      appliedRounds: {},
      boxAssignments: {},
      prevRanks: {},
      updatedAt: new Date().toISOString()
    });
    clearAllEditors();
    persist();
    renderAll();
    activateTab("teams");
    toast("Cleared. Add your six teams to begin.");
  }

  /* ---------------- chrome ---------------- */

  function toast(msg, isError) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.toggle("error", !!isError);
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
  }

  function activateTab(name) {
    const target = name || "rounds";
    activeTabName = target;
    $$(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === target));
    $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.dataset.panel === target));
  }

  function openDrawer() {
    $("#drawer").classList.add("open");
    $("#drawer").inert = false;
    $("#drawer").setAttribute("aria-hidden", "false");
    $("#drawerBackdrop").classList.add("open");
    $("#adminFab").hidden = true;
    renderAdmin();
    if (!editingTeam) resetTeamForm();
    if (!state.teams.length) activateTab("teams");
    else activateTab(activeTabName);
    $("#closeDrawer").focus();
  }

  function closeDrawer() {
    $("#drawer").classList.remove("open");
    $("#drawer").inert = true;
    $("#drawer").setAttribute("aria-hidden", "true");
    $("#drawerBackdrop").classList.remove("open");
    if (adminMode) $("#adminFab").hidden = false;
  }

  function setAdminMode(on) {
    adminMode = !!on;
    $("#adminFab").hidden = !adminMode || $("#drawer").classList.contains("open");
    if (!adminMode) closeDrawer();
  }

  function openSetup() {
    setAdminMode(true);
    openDrawer();
    activateTab(state.teams.length ? "rounds" : "teams");
  }

  function tickClock() {
    $("#clock").textContent = fmtClock();
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(() => toast("Fullscreen was blocked — press F11 instead.", true));
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }

  /* ---------------- wiring ---------------- */

  function wire() {
    $("#teamForm").addEventListener("submit", saveTeam);
    $("#settingsForm").addEventListener("submit", saveSettings);
    $("#roundsAdmin").addEventListener("click", onRoundsAdminClick);
    $("#roundsAdmin").addEventListener("change", onRoundsAdminChange);
    $("#teamsAdmin").addEventListener("click", onTeamsAdminClick);

    $("#cancelTeamEdit").addEventListener("click", () => { resetTeamForm(); toast("Edit cancelled."); });
    $("#seedEstablishmentsBtn").addEventListener("click", seedEstablishments);
    $("#bulkTeamsBtn").addEventListener("click", bulkAddTeams);

    $("#exportBtn").addEventListener("click", exportBackup);
    $("#importBtn").addEventListener("click", () => $("#importFile").click());
    $("#importFile").addEventListener("change", (e) => { importBackup(e.target.files[0]); e.target.value = ""; });
    $("#exportCsvBtn").addEventListener("click", exportCsv);
    $("#sampleBtn").addEventListener("click", loadSample);
    $("#clearBtn").addEventListener("click", clearAll);

    $("#fsBtn").addEventListener("click", toggleFullscreen);
    $("#adminFab").addEventListener("click", openDrawer);
    $("#closeDrawer").addEventListener("click", closeDrawer);
    $("#drawerBackdrop").addEventListener("click", closeDrawer);

    $("#teamWall").addEventListener("click", (e) => {
      const tile = e.target.closest(".team-tile");
      if (tile && tile.dataset.team) openReveal(tile.dataset.team, tile);
    });
    $("#reveal").addEventListener("click", (e) => {
      if (e.target.closest("[data-close-reveal]")) {
        e.preventDefault();
        closeReveal();
      }
    });
    $("#revealPrev").addEventListener("click", () => stepReveal(-1));
    $("#revealNext").addEventListener("click", () => stepReveal(1));
    $$("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.dataset.view));
    });

    $$(".tab").forEach((btn) => btn.addEventListener("click", () => activateTab(btn.dataset.tab)));

    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-action='open-setup']")) {
        e.preventDefault();
        openSetup();
      }
    });

    document.addEventListener("keydown", (e) => {
      const revealOpen = !$("#reveal").hidden;
      if (revealOpen) {
        if (e.key === "Escape") { e.preventDefault(); closeReveal(); return; }
        if (e.key === "ArrowRight") { e.preventDefault(); stepReveal(1); return; }
        if (e.key === "ArrowLeft") { e.preventDefault(); stepReveal(-1); return; }
      }
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        closeReveal({ restoreFocus: false });
        setAdminMode(true);
        openDrawer();
      }
      if (e.key === "Escape" && $("#drawer").classList.contains("open")) closeDrawer();
      if (!revealOpen && currentView === "teams"
        && !e.ctrlKey && !e.metaKey && !e.altKey
        && !$("#drawer").classList.contains("open")
        && !(e.target instanceof Element && e.target.closest("input, textarea, select"))
        && /^[1-6]$/.test(e.key)) {
        const rows = leaderboard();
        const team = rows[Number(e.key) - 1];
        if (team) {
          const tile = document.querySelector('.team-tile[data-team="' + team.id + '"]');
          openReveal(team.id, tile);
        }
      }
    });

    window.addEventListener("storage", (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        state = normalizeState(JSON.parse(e.newValue));
        renderAll();
      } catch (err) { /* ignore malformed cross-tab update */ }
    });

    window.addEventListener("pagehide", () => persist());

    const params = new URLSearchParams(location.search);
    if (params.get("admin") === "1") {
      setAdminMode(true);
      openDrawer();
      if (params.get("tab")) activateTab(params.get("tab"));
    }
  }

  /* ---------------- boot ---------------- */

  state = loadState();
  $("#drawer").inert = true;
  $("#drawer").setAttribute("aria-hidden", "true");
  wire();
  setView(location.hash === "#board" ? "board" : "teams", { push: false });
  renderAll();
  tickClock();
  window.addEventListener("lh-texts-changed", () => { try { renderAll(); } catch (err) { /* ignore */ } });
  setInterval(tickClock, 1000);
  setInterval(() => {
    renderStatusStrip();
    renderUpdatedAt();
  }, 30000);
})();
