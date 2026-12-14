/* La Heista live board + auction stage — shared data and helpers. No dependencies. */
window.LH_LIVE = (() => {
  "use strict";

  const VERSION = 2;
  const STORAGE_KEY = "laheista_live_board_v2";
  const THEME_KEY = "laheista_live_theme";
  const COMMAND_KEY = "laheista_live_command_v1";
  const PALETTE = [
    "#e2606b", "#e0a458", "#7fb069", "#6fa8dc", "#b39ddb",
    "#f4d35e", "#9db4c0", "#d98ba0", "#8ecae6", "#ffb703"
  ];

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const str = (value, fallback = "") => (value === undefined || value === null ? fallback : String(value));
  const esc = (value) => str(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  const isHex = (value) => /^#[0-9a-f]{6}$/i.test(str(value));
  const pad2 = (value) => String(value).padStart(2, "0");
  const uid = (prefix) => prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const array = (value) => (Array.isArray(value) ? value : []);
  const bool = (value, fallback = true) => (value === undefined || value === null ? fallback : value !== false);
  const num = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };
  const clampNum = (value, min, max, fallback) => Math.min(max, Math.max(min, num(value, fallback)));

  function initials(name) {
    const words = str(name).trim().split(/\s+/).filter(Boolean);
    if (!words.length) return "TEAM";
    if (words.length > 1) {
      const letters = words.map((word) => word[0]).join("").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
      if (letters) return letters.slice(0, 4);
    }
    return Array.from(words[0]).slice(0, 3).join("").toUpperCase();
  }

  const seed = {
    version: VERSION,
    updatedAt: "",
    event: {
      fest: "La Heista",
      edition: "'27",
      auctionLabel: "Asset Auction",
      date: "25 JAN 2027",
      venue: "THRISSUR · KERALA",
      strapline: "MANAGEMENT FEST / ASSET AUCTION",
      tagline: "Six teams. Three rounds. One final reveal.",
      boardIndex: "01",
      boardTitle: "Final Standings",
      boardNote: "After Round 03 and the mystery boxes",
      liveLabel: "Live",
      leaderLabel: "Leader",
      rankLabel: "Rank",
      assetLabel: "Asset",
      establishmentLabel: "Establishment",
      updatedLabel: "Updated",
      footerNote: "Highest asset at the final bell takes La Heista ’27.",
      footerRight: "Live asset ledger",
      emptyText: "The board is blank. Add teams in the control room.",
      currency: "₹",
      accent: "#f04b23",
      theme: "light",
      titleIndex: "01",
      paperColor: "",
      inkColor: "",
      fontScale: 1,
      customCss: "",
      sortMode: "auto",
      showMovement: true,
      showEstablishment: true,
      showNotes: true,
      showUpdated: true,
      showRulesScene: true,
      showRulesButton: true,
      showPdfButton: true,
      showMysteryScene: true,
      requireAllBoxes: true,
      enableBeep: true,
      showClock: true,
      showFooter: true,
      showFullscreenBtn: true,
      showThemeBtn: true
    },

    labels: {
      begin: "Enter the auction",
      rulesKicker: "Before the first bid",
      rulesBack: "Back to the top",
      downloadPdf: "Save rules as PDF",
      pdfHint: "Opens the print dialog — choose “Save as PDF”.",
      startFirstRound: "Start Round 01",
      startPurchase: "Start purchase window",
      roundPrefix: "Round",
      roundOf: "of",
      purchaseTitle: "Purchase window",
      swapTitle: "Swap window",
      crisisTitle: "Crisis",
      startTimer: "Start timer",
      pauseTimer: "Pause",
      resetTimer: "Reset",
      toSwap: "Open swap window",
      toCrisis: "Reveal the crisis",
      nextRound: "Next round",
      openMystery: "Open the boxes",
      previous: "Back",
      backToRound: "Back to Round",
      mysteryKicker: "After Round 03",
      mysteryTitle: "Mystery boxes",
      mysteryIntro: "One sealed box per team. Open every box, then the final board is unlocked.",
      sealed: "Sealed",
      opened: "Opened",
      reveal: "Reveal",
      revealAll: "Reveal all",
      finalStandings: "Final standings",
      finalLocked: "Reveal every box to unlock the final board.",
      allRevealed: "All boxes open — box effects are applied to the final values.",
      currentAsset: "Current asset",
      finalAsset: "Final asset",
      noBox: "No box assigned",
      boxLabel: "Box",
      standingsKicker: "The room settles",
      scheduleTitle: "Round schedule",
      basePrice: "Base price",
      buyShort: "Buy",
      swapShort: "Swap",
      timerDone: "Time.",
      stageHint: "← → to move · Space starts or pauses a timer · F for fullscreen",
      themeLight: "Light",
      themeDark: "Dark",
      replay: "Replay",
      backToBoxes: "Back to boxes",
      impactLabel: "Impact",
      teamLabel: "Team",
      oneBox: "One box per team",
      teamsWord: "teams",
      roundsWord: "rounds",
      finalReveal: "final reveal",
      hikeLabel: "Hike",
      crisisCardLabel: "Crisis",
      lotColumn: "Lot"
    },

    rules: {
      title: "Rules of the room",
      intro: "Six teams enter with ₹10,00,000 and one establishment. Three rounds. Each round has a purchase window, a swap window, and one crisis. The board compounds after every reveal.",
      itemTitle: "The lots",
      items: [
        { id: "lot-01", name: "Hospital", price: 1000000, rule: "High stability. Medical crises hit hard, but new technology can lift it." },
        { id: "lot-02", name: "Air Force", price: 1000000, rule: "Defence contracts move the value. A new contract is a double-digit lift." },
        { id: "lot-03", name: "Police Station", price: 1000000, rule: "Security is the asset. System failures cut value; government grants restore it." },
        { id: "lot-04", name: "Hotel & Restaurant", price: 1000000, rule: "Tourism moves the room. A development boom is the biggest single lift." },
        { id: "lot-05", name: "Garage", price: 1000000, rule: "Equipment-heavy. Breakdowns hurt; partnerships bring the value back." },
        { id: "lot-06", name: "Open Lot", price: 1000000, rule: "Unassigned. The moderator assigns this establishment before the first bid." }
      ],
      generalTitle: "How the room runs",
      general: [
        { id: "rule-01", text: "Purchase window — acquire an establishment at the listed price. All purchases are final." },
        { id: "rule-02", text: "Swap window — negotiate a direct swap between teams. Both teams must agree; the moderator records it." },
        { id: "rule-03", text: "Crisis — one card per round. Apply the percentage to the named establishment's current asset value." },
        { id: "rule-04", text: "Mystery box — one sealed box per team, opened after Round 03. Apply its effect to the final asset value." },
        { id: "rule-05", text: "The highest asset value at the final bell wins La Heista ’27." }
      ],
      pdfTitle: "La Heista ’27 — Auction Rules",
      pdfNote: "Issued by the auction control room. All values in Indian rupees."
    },

    rounds: [
      {
        id: "r1", number: 1, kicker: "The opening bid", title: "The Buy",
        description: "The first window. Buy your position before the room knows what it is worth. When the gavel falls, the swap window opens.",
        purchaseMinutes: 5, swapMinutes: 3,
        crisisIntro: "The first crisis lands. Two establishments are repriced before the next round.",
        crises: [
          { id: "c1-1", establishment: "Hospital", title: "Medical Supply Shortage", impact: -15, kind: "crisis" },
          { id: "c1-2", establishment: "Air Force", title: "New Defence Contract", impact: 10, kind: "hike" }
        ]
      },
      {
        id: "r2", number: 2, kicker: "The squeeze", title: "The Re-Buy",
        description: "The board has moved. Re-buy, renegotiate, and cover your exposure before the second crisis lands.",
        purchaseMinutes: 4, swapMinutes: 3,
        crisisIntro: "The market turns. Security and tourism take opposite directions.",
        crises: [
          { id: "c2-1", establishment: "Police Station", title: "Security System Failure", impact: -15, kind: "crisis" },
          { id: "c2-2", establishment: "Hotel & Restaurant", title: "Tourism Development", impact: 20, kind: "hike" }
        ]
      },
      {
        id: "r3", number: 3, kicker: "The last hand", title: "The Sell",
        description: "One final purchase window. One final swap. Then the crisis decides who enters the boxes with the lead.",
        purchaseMinutes: 3, swapMinutes: 2,
        crisisIntro: "The last crisis. After this, there are no more windows — only the boxes.",
        crises: [
          { id: "c3-1", establishment: "Garage", title: "Major Equipment Breakdown", impact: -20, kind: "crisis" },
          { id: "c3-2", establishment: "Hospital", title: "New Medical Technology", impact: 15, kind: "hike" }
        ]
      }
    ],

    boxes: [
      { id: "b1", number: "01", title: "Lucky Bonus", impact: 25, factor: null, kind: "hike", note: "A late windfall lifts the final asset value." },
      { id: "b2", number: "02", title: "Financial Crisis", impact: -20, factor: null, kind: "crisis", note: "A shortfall cuts the final asset value." },
      { id: "b3", number: "03", title: "Golden Opportunity", impact: 30, factor: null, kind: "hike", note: "The best-case box. A thirty percent lift." },
      { id: "b4", number: "04", title: "Emergency Repair", impact: -15, factor: null, kind: "crisis", note: "A necessary repair takes fifteen percent." },
      { id: "b5", number: "05", title: "Double Asset Value", impact: 0, factor: 2, kind: "hike", note: "The entire asset value doubles." },
      { id: "b6", number: "06", title: "Asset Value Cut", impact: 0, factor: 0.5, kind: "crisis", note: "The entire asset value is cut in half." }
    ],
    boxAssignments: { "t-01": "b1", "t-02": "b3", "t-03": "b2", "t-04": "b5", "t-05": "b4", "t-06": "b6" },
    revealed: {},

    teams: [
      { id: "t-01", name: "Team Ace",   short: "ACE", establishment: "Hotel & Restaurant", asset: 1200000, prevRank: 1, color: "#6fa8dc", note: "R3 · Tourism Development +20%" },
      { id: "t-02", name: "Team Blaze", short: "BLZ", establishment: "Air Force",           asset: 1100000, prevRank: 2, color: "#e0a458", note: "R1 · New Defence Contract +10%" },
      { id: "t-03", name: "Team Storm", short: "STM", establishment: "",                    asset: 1000000, prevRank: 3, color: "#9db4c0", note: "No establishment assigned" },
      { id: "t-04", name: "Team Alpha", short: "ALP", establishment: "Hospital",            asset: 977500,  prevRank: 4, color: "#e2606b", note: "R3 · New Medical Technology +15%" },
      { id: "t-05", name: "Team Nova",  short: "NOV", establishment: "Police Station",      asset: 850000,  prevRank: 5, color: "#7fb069", note: "R2 · Security System Failure −15%" },
      { id: "t-06", name: "Team Spark", short: "SPK", establishment: "Garage",              asset: 800000,  prevRank: 6, color: "#f4d35e", note: "R3 · Major Equipment Breakdown −20%" }
    ]
  };

  function normalizeLabels(raw, base) {
    const source = raw && typeof raw === "object" ? raw : {};
    const labels = {};
    Object.keys(base).forEach((key) => {
      labels[key] = str(source[key], base[key]);
    });
    return labels;
  }

  function normalizeRules(raw, base) {
    const source = raw && typeof raw === "object" ? raw : {};
    const itemSource = Array.isArray(source.items) ? source.items : base.items;
    const generalSource = Array.isArray(source.general) ? source.general : base.general;

    const items = itemSource.map((item, index) => {
      const entry = item && typeof item === "object" ? item : {};
      return {
        id: str(entry.id).trim() || uid("lot"),
        name: str(entry.name, "Lot " + pad2(index + 1)).trim() || "Unnamed lot",
        price: Math.max(0, Math.round(num(entry.price, 0))),
        rule: str(entry.rule)
      };
    });

    const general = generalSource.map((rule, index) => {
      const entry = rule && typeof rule === "object" ? rule : { text: rule };
      return {
        id: str(entry.id).trim() || uid("rule"),
        text: str(entry.text)
      };
    });

    return {
      title: str(source.title, base.title),
      intro: str(source.intro, base.intro),
      itemTitle: str(source.itemTitle, base.itemTitle),
      items,
      generalTitle: str(source.generalTitle, base.generalTitle),
      general,
      pdfTitle: str(source.pdfTitle, base.pdfTitle),
      pdfNote: str(source.pdfNote, base.pdfNote)
    };
  }

  function normalizeRounds(raw, base) {
    const source = Array.isArray(raw) ? raw : base;
    return source.map((item, index) => {
      const entry = item && typeof item === "object" ? item : {};
      const fallback = base[index] || {
        id: uid("r"),
        kicker: "Round " + pad2(index + 1),
        title: "Round " + pad2(index + 1),
        description: "",
        purchaseMinutes: 4,
        swapMinutes: 2,
        crisisIntro: "",
        crises: []
      };
      const crisisSource = Array.isArray(entry.crises) ? entry.crises : fallback.crises;
      const crises = crisisSource.map((crisis, crisisIndex) => {
        const card = crisis && typeof crisis === "object" ? crisis : {};
        return {
          id: str(card.id).trim() || uid("crisis"),
          establishment: str(card.establishment),
          title: str(card.title, "Crisis " + (crisisIndex + 1)).trim() || "Untitled crisis",
          impact: clampNum(card.impact, -100, 500, 0),
          kind: card.kind === "hike" ? "hike" : "crisis"
        };
      });
      return {
        id: str(entry.id).trim() || fallback.id || uid("r"),
        number: index + 1,
        kicker: str(entry.kicker, fallback.kicker),
        title: str(entry.title, fallback.title),
        description: str(entry.description, fallback.description),
        purchaseMinutes: Math.round(clampNum(entry.purchaseMinutes, 0, 180, fallback.purchaseMinutes)),
        swapMinutes: Math.round(clampNum(entry.swapMinutes, 0, 180, fallback.swapMinutes)),
        crisisIntro: str(entry.crisisIntro, fallback.crisisIntro),
        crises
      };
    });
  }

  function normalizeBoxes(raw, base) {
    const source = Array.isArray(raw) ? raw : base;
    return source.map((box, index) => {
      const entry = box && typeof box === "object" ? box : {};
      const factorValue = Number(entry.factor);
      const factor = entry.factor !== "" && entry.factor !== null && entry.factor !== undefined &&
        Number.isFinite(factorValue) && factorValue > 0 ? factorValue : null;
      return {
        id: str(entry.id).trim() || uid("box"),
        number: str(entry.number, pad2(index + 1)).trim() || pad2(index + 1),
        title: str(entry.title, "Mystery Box").trim() || "Mystery Box",
        impact: clampNum(entry.impact, -100, 1000, 0),
        factor,
        kind: entry.kind === "crisis" ? "crisis" : "hike",
        note: str(entry.note)
      };
    });
  }

  function normalize(input) {
    const source = input && typeof input === "object" ? input : {};
    const rawEvent = source.event && typeof source.event === "object" ? source.event : {};
    const base = seed.event;

    const event = {
      fest: str(rawEvent.fest, base.fest),
      edition: str(rawEvent.edition, base.edition),
      auctionLabel: str(rawEvent.auctionLabel, base.auctionLabel),
      date: str(rawEvent.date, base.date),
      venue: str(rawEvent.venue, base.venue),
      strapline: str(rawEvent.strapline, base.strapline),
      tagline: str(rawEvent.tagline, base.tagline),
      boardIndex: str(rawEvent.boardIndex, base.boardIndex),
      boardTitle: str(rawEvent.boardTitle, base.boardTitle),
      boardNote: str(rawEvent.boardNote, base.boardNote),
      liveLabel: str(rawEvent.liveLabel, base.liveLabel),
      leaderLabel: str(rawEvent.leaderLabel, base.leaderLabel),
      rankLabel: str(rawEvent.rankLabel, base.rankLabel),
      assetLabel: str(rawEvent.assetLabel, base.assetLabel),
      establishmentLabel: str(rawEvent.establishmentLabel, base.establishmentLabel),
      updatedLabel: str(rawEvent.updatedLabel, base.updatedLabel),
      footerNote: str(rawEvent.footerNote, base.footerNote),
      footerRight: str(rawEvent.footerRight, base.footerRight),
      emptyText: str(rawEvent.emptyText, base.emptyText),
      currency: (str(rawEvent.currency, base.currency).trim() || "₹").slice(0, 4),
      accent: isHex(rawEvent.accent) ? rawEvent.accent : base.accent,
      theme: rawEvent.theme === "dark" ? "dark" : "light",
      titleIndex: str(rawEvent.titleIndex, base.titleIndex),
      paperColor: isHex(rawEvent.paperColor) ? rawEvent.paperColor : "",
      inkColor: isHex(rawEvent.inkColor) ? rawEvent.inkColor : "",
      fontScale: clampNum(rawEvent.fontScale, 0.75, 1.4, 1),
      customCss: str(rawEvent.customCss, ""),
      sortMode: rawEvent.sortMode === "manual" ? "manual" : "auto",
      showMovement: bool(rawEvent.showMovement, base.showMovement),
      showEstablishment: bool(rawEvent.showEstablishment, base.showEstablishment),
      showNotes: bool(rawEvent.showNotes, base.showNotes),
      showUpdated: bool(rawEvent.showUpdated, base.showUpdated),
      showRulesScene: bool(rawEvent.showRulesScene, base.showRulesScene),
      showRulesButton: bool(rawEvent.showRulesButton, base.showRulesButton),
      showPdfButton: bool(rawEvent.showPdfButton, base.showPdfButton),
      showMysteryScene: bool(rawEvent.showMysteryScene, base.showMysteryScene),
      requireAllBoxes: bool(rawEvent.requireAllBoxes, base.requireAllBoxes),
      enableBeep: bool(rawEvent.enableBeep, base.enableBeep),
      showClock: bool(rawEvent.showClock, base.showClock),
      showFooter: bool(rawEvent.showFooter, base.showFooter),
      showFullscreenBtn: bool(rawEvent.showFullscreenBtn, base.showFullscreenBtn),
      showThemeBtn: bool(rawEvent.showThemeBtn, base.showThemeBtn)
    };

    const usedIds = new Set();
    const teams = (Array.isArray(source.teams) ? source.teams : seed.teams).map((team, index) => {
      const raw = team && typeof team === "object" ? team : {};
      let id = str(raw.id).trim() || uid("t");
      while (usedIds.has(id)) id = uid("t");
      usedIds.add(id);
      const previous = Math.round(Number(raw.prevRank));
      return {
        id,
        name: str(raw.name, "Team " + pad2(index + 1)).trim() || "Unnamed team",
        short: (str(raw.short, initials(raw.name)).trim().toUpperCase() || initials(raw.name)).slice(0, 4),
        establishment: str(raw.establishment).trim(),
        asset: Math.max(0, Math.round(Number(raw.asset) || 0)),
        prevRank: Number.isFinite(previous) && previous > 0 ? previous : null,
        color: isHex(raw.color) ? raw.color : PALETTE[index % PALETTE.length],
        note: str(raw.note).trim()
      };
    });

    const rules = normalizeRules(source.rules, seed.rules);
    const rounds = normalizeRounds(source.rounds, seed.rounds);
    const boxes = normalizeBoxes(source.boxes, seed.boxes);
    const labels = normalizeLabels(source.labels, seed.labels);

    const boxIds = new Set(boxes.map((box) => box.id));
    const teamIds = new Set(teams.map((team) => team.id));
    const rawAssignments = source.boxAssignments && typeof source.boxAssignments === "object" ? source.boxAssignments : seed.boxAssignments;
    const boxAssignments = {};
    teams.forEach((team, index) => {
      const requested = str(rawAssignments[team.id]).trim();
      if (boxIds.has(requested)) boxAssignments[team.id] = requested;
      else if (boxes[index]) boxAssignments[team.id] = boxes[index].id;
    });

    const rawRevealed = source.revealed && typeof source.revealed === "object" ? source.revealed : {};
    const revealed = {};
    teams.forEach((team) => {
      if (rawRevealed[team.id] === true && boxAssignments[team.id]) revealed[team.id] = true;
    });

    return {
      version: VERSION,
      updatedAt: str(source.updatedAt, ""),
      event,
      labels,
      rules,
      rounds,
      boxes,
      boxAssignments,
      revealed,
      teams
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.event) return normalize(parsed);
      }
    } catch (error) { /* storage can be blocked */ }
    return normalize(seed);
  }

  function save(data) {
    const next = normalize(data);
    next.updatedAt = new Date().toISOString();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch (error) { /* ignore */ }
    return next;
  }

  function reset() {
    return normalize(seed);
  }

  function sortedTeams(teams) {
    return [...teams].sort((a, b) => b.asset - a.asset || a.name.localeCompare(b.name));
  }

  function ranking(data) {
    return sortedTeams(data.teams).map((team, index) => ({ ...team, rank: index + 1 }));
  }

  function boxForTeam(data, teamId) {
    const boxId = data.boxAssignments && data.boxAssignments[teamId];
    if (!boxId) return null;
    return data.boxes.find((box) => box.id === boxId) || null;
  }

  function applyBoxEffect(asset, box) {
    const value = Math.max(0, Number(asset) || 0);
    if (!box) return value;
    if (box.factor) return Math.max(0, Math.round(value * box.factor));
    return Math.max(0, Math.round(value * (1 + (Number(box.impact) || 0) / 100)));
  }

  function boxEffectLabel(box) {
    if (!box) return "—";
    if (box.factor) {
      if (box.factor >= 1) return "×" + String(box.factor).replace(/\.0+$/, "");
      return "÷" + String(1 / box.factor).replace(/\.0+$/, "");
    }
    const impact = Math.round(Number(box.impact) || 0);
    return (impact > 0 ? "+" : "") + impact + "%";
  }

  function finalTeams(data) {
    return data.teams.map((team) => {
      const box = boxForTeam(data, team.id);
      const isRevealed = Boolean(box && data.revealed[team.id]);
      return {
        ...team,
        baseAsset: team.asset,
        box,
        boxRevealed: isRevealed,
        asset: isRevealed ? applyBoxEffect(team.asset, box) : team.asset
      };
    });
  }

  function finalRanking(data) {
    const list = finalTeams(data);
    const ordered = data && data.event && data.event.sortMode === "manual" ? list : sortedTeams(list);
    return ordered.map((team, index) => ({ ...team, rank: index + 1 }));
  }

  function applyCrisesForRound(data, roundId) {
    const next = clone(data);
    const round = next.rounds.find((r) => r.id === roundId);
    if (!round) return { data: next, appliedCount: 0, details: [] };
    let appliedCount = 0;
    const details = [];
    const rTag = "R" + pad2(round.number);
    (round.crises || []).forEach((crisis) => {
      const targetEst = str(crisis.establishment).trim().toLowerCase();
      if (!targetEst) return;
      const pct = Number(crisis.impact) || 0;
      next.teams.forEach((team) => {
        if (str(team.establishment).trim().toLowerCase() === targetEst) {
          const before = Number(team.asset) || 0;
          const after = Math.max(0, Math.round(before * (1 + pct / 100)));
          team.asset = after;
          const sign = pct > 0 ? "+" : "";
          team.note = rTag + " · " + crisis.title + " (" + sign + pct + "%)";
          appliedCount++;
          details.push(team.name + " (" + sign + pct + "%)");
        }
      });
    });
    return { data: next, appliedCount, details };
  }

  function shuffleBoxAssignments(data) {
    const next = clone(data);
    if (!next.boxes.length || !next.teams.length) return next;
    const pool = [];
    while (pool.length < next.teams.length) {
      const batch = next.boxes.map((b) => b.id);
      for (let i = batch.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [batch[i], batch[j]] = [batch[j], batch[i]];
      }
      pool.push(...batch);
    }
    next.boxAssignments = {};
    next.teams.forEach((team, idx) => {
      next.boxAssignments[team.id] = pool[idx];
    });
    return next;
  }

  function sendCommand(cmd) {
    const payload = { ...(cmd || {}), ts: Date.now() + "-" + Math.random().toString(36).slice(2, 6) };
    try { localStorage.setItem(COMMAND_KEY, JSON.stringify(payload)); } catch (error) { /* ignore */ }
    return payload;
  }

  function readCommand() {
    try {
      const raw = localStorage.getItem(COMMAND_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) { return null; }
  }

  function allBoxesRevealed(data) {
    const teamsWithBoxes = data.teams.filter((team) => Boolean(boxForTeam(data, team.id)));
    if (!teamsWithBoxes.length) return true;
    return teamsWithBoxes.every((team) => data.revealed[team.id] === true);
  }

  function moneyPrefix(data) {
    const currency = data.event.currency || "₹";
    return /[A-Za-z]$/.test(currency) ? currency + " " : currency;
  }

  function fmtNumber(value) {
    return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(Number(value) || 0));
  }

  function fmtMoney(value, data) {
    return moneyPrefix(data) + fmtNumber(value);
  }

  function fmtShort(value, data) {
    const amount = Math.round(Number(value) || 0);
    const abs = Math.abs(amount);
    const trim = (number) => number.toFixed(2).replace(/\.?0+$/, "");
    if (abs >= 10000000) return moneyPrefix(data) + trim(amount / 10000000) + " Cr";
    if (abs >= 100000) return moneyPrefix(data) + trim(amount / 100000) + " L";
    return moneyPrefix(data) + fmtNumber(amount);
  }

  function movement(team, rank) {
    if (!team.prevRank || team.prevRank === rank) return { direction: "flat", label: "—", value: 0 };
    if (team.prevRank > rank) {
      return { direction: "up", label: "▲ " + (team.prevRank - rank), value: team.prevRank - rank };
    }
    return { direction: "down", label: "▼ " + (rank - team.prevRank), value: rank - team.prevRank };
  }

  function fmtClock(date = new Date()) {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata"
    }).format(date).replace(/\s/g, " ").toUpperCase();
  }

  function fmtUpdated(iso) {
    const timestamp = Date.parse(iso);
    if (!Number.isFinite(timestamp)) return "";
    return new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata"
    }).format(new Date(timestamp)).replace(/\s/g, " ").toUpperCase();
  }

  function themeFor(data) {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch (error) { /* ignore */ }
    return data && data.event && data.event.theme === "dark" ? "dark" : "light";
  }

  function applyTheme(mode, { persist = false } = {}) {
    const next = mode === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "dark" ? "#11100d" : "#ece7db");
    if (persist) {
      try { localStorage.setItem(THEME_KEY, next); } catch (error) { /* ignore */ }
    }
    return next;
  }

  function toggleTheme() {
    return applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark", { persist: true });
  }

  return {
    VERSION,
    STORAGE_KEY,
    THEME_KEY,
    COMMAND_KEY,
    PALETTE,
    uid,
    seed,
    clone,
    esc,
    initials,
    normalize,
    load,
    save,
    reset,
    ranking,
    boxForTeam,
    applyBoxEffect,
    boxEffectLabel,
    finalTeams,
    finalRanking,
    allBoxesRevealed,
    fmtNumber,
    fmtMoney,
    fmtShort,
    movement,
    fmtClock,
    fmtUpdated,
    themeFor,
    applyTheme,
    toggleTheme,
    applyCrisesForRound,
    shuffleBoxAssignments,
    sendCommand,
    readCommand,
    pad2
  };
})();
