(() => {
  "use strict";

  const L = window.LH_LIVE;
  const $ = (id) => document.getElementById(id);

  const stage = $("stage");
  const scenes = {
    title: $("sceneTitle"),
    rules: $("sceneRules"),
    round: $("sceneRound"),
    mystery: $("sceneMystery"),
    standings: $("sceneStandings")
  };

  const themeBtn = $("themeBtn");
  const fullscreenBtn = $("fullscreenBtn");
  const beginBtn = $("beginBtn");
  const rulesBtn = $("rulesBtn");
  const rulesBackBtn = $("rulesBackBtn");
  const startFirstBtn = $("startFirstBtn");
  const pdfBtn = $("pdfBtn");
  const roundBody = $("roundBody");
  const mysteryBackBtn = $("mysteryBackBtn");
  const revealAllBtn = $("revealAllBtn");
  const finalBtn = $("finalBtn");
  const backToBoxesBtn = $("backToBoxesBtn");
  const replayBtn = $("replayBtn");

  let data = L.load();
  let view = { scene: "title", round: 0, phase: "intro" };
  let timer = {
    phase: null, round: -1, total: 0, remaining: 0,
    running: false, endsAt: 0, interval: null
  };

  const text = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value === undefined || value === null ? "" : String(value);
  };

  function esc(value) {
    return L.esc(value);
  }

  function formatDuration(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    const minutes = Math.floor(total / 60);
    const secs = total % 60;
    return L.pad2(minutes) + ":" + L.pad2(secs);
  }

  function minutesText(minutes) {
    return formatDuration((Number(minutes) || 0) * 60);
  }

  function impactText(value) {
    const impact = Math.round(Number(value) || 0);
    return (impact > 0 ? "+" : "") + impact + "%";
  }

  function currentRound() {
    return data.rounds[view.round] || data.rounds[0] || null;
  }

  function teamForEstablishment(name) {
    const needle = String(name || "").trim().toLowerCase();
    if (!needle) return null;
    return data.teams.find((team) => String(team.establishment || "").trim().toLowerCase() === needle) || null;
  }

  /* ---------------- theme + chrome ---------------- */

  let lastCommandTs = "";

  function applyAdminControls() {
    const ev = data.event || {};
    const root = document.documentElement;
    root.style.setProperty("--accent", ev.accent || "#f04b23");
    if (ev.paperColor) root.style.setProperty("--paper", ev.paperColor);
    else root.style.removeProperty("--paper");
    if (ev.inkColor) root.style.setProperty("--ink", ev.inkColor);
    else root.style.removeProperty("--ink");
    root.style.fontSize = Math.round((Number(ev.fontScale) || 1) * 100) + "%";

    let styleEl = document.getElementById("lhCustomCss");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "lhCustomCss";
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = ev.customCss || "";

    const idxEl = document.querySelector(".title-index");
    if (idxEl) idxEl.textContent = ev.titleIndex || "01";

    const clockEl = $("clock");
    if (clockEl) clockEl.hidden = ev.showClock === false;
    const footEl = document.querySelector(".stage-foot");
    if (footEl) footEl.hidden = ev.showFooter === false;
    if (fullscreenBtn) fullscreenBtn.hidden = ev.showFullscreenBtn === false;
    if (themeBtn) themeBtn.hidden = ev.showThemeBtn === false;
    if (rulesBtn) rulesBtn.hidden = ev.showRulesButton === false;
    if (pdfBtn) pdfBtn.hidden = ev.showPdfButton === false;
  }

  function handleRemoteCommand(cmd) {
    if (!cmd || !cmd.ts || cmd.ts === lastCommandTs) return;
    lastCommandTs = cmd.ts;
    if (cmd.theme === "light" || cmd.theme === "dark") {
      L.applyTheme(cmd.theme, { persist: true });
      renderThemeButton();
    } else if (cmd.theme === "toggle") {
      L.toggleTheme();
      renderThemeButton();
    }
    if (cmd.scene) {
      showScene(cmd.scene, {
        round: Number.isFinite(Number(cmd.round)) ? Number(cmd.round) : view.round,
        phase: cmd.phase || "intro"
      });
    } else if (cmd.phase && view.scene === "round") {
      setPhase(cmd.phase);
    }
    if (cmd.timer === "start") startTimer();
    else if (cmd.timer === "pause") pauseTimer();
    else if (cmd.timer === "reset") resetTimer();
    else if (cmd.timer === "toggle") toggleTimer();
    if (cmd.action === "revealAll") revealAll();
    if (cmd.action === "replay") {
      data.revealed = {};
      data = L.save(data);
      showScene("title");
    }
    if (cmd.action === "fullscreen") toggleFullscreen();
  }

  function renderThemeButton() {
    const dark = document.documentElement.dataset.theme === "dark";
    const label = themeBtn.querySelector("[data-theme-label]");
    if (label) label.textContent = dark ? data.labels.themeLight : data.labels.themeDark;
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    themeBtn.title = dark ? "Switch to light mode" : "Switch to dark mode";
  }

  function renderMeta() {
    text("metaDate", data.event.date);
    text("metaVenue", data.event.venue);
    text("metaStrap", data.event.strapline);
    text("footLeft", data.event.footerRight);
    text("footRight", data.labels.stageHint);
    document.title = [data.event.fest, data.event.edition].join(" ").trim() + " — " + data.event.auctionLabel;
  }

  function renderFooter() {
    const order = ["title", "rules", ...data.rounds.map((round, index) => "round-" + (index + 1)), "mystery", "standings"];
    let current = 0;
    if (view.scene === "title") current = 0;
    else if (view.scene === "rules") current = 1;
    else if (view.scene === "round") current = 2 + view.round;
    else if (view.scene === "mystery") current = 2 + data.rounds.length;
    else if (view.scene === "standings") current = 3 + data.rounds.length;

    const host = $("stageProgress");
    if (!host) return;
    host.innerHTML = order.map((key, index) => {
      const cls = index < current ? "is-done" : index === current ? "is-active" : "";
      return '<i class="' + cls + '"></i>';
    }).join("");
  }

  /* ---------------- title ---------------- */

  function renderTitle() {
    text("titleKicker", data.event.strapline);
    text("titleName", data.event.fest);
    text("titleEdition", data.event.edition);
    text("titleAuctionLabel", data.event.auctionLabel);
    text("titleTagline", data.event.tagline);

    beginBtn.innerHTML = esc(data.labels.begin) + ' <span class="btn-arrow" aria-hidden="true">→</span>';
    rulesBtn.textContent = data.labels.downloadPdf;

    const facts = $("titleFacts");
    if (facts) {
      facts.innerHTML =
        "<span><b>" + esc(L.fmtNumber(data.teams.length)) + "</b> " + esc(data.labels.teamsWord) + "</span>" +
        "<span><b>" + esc(L.fmtNumber(data.rounds.length)) + "</b> " + esc(data.labels.roundsWord) + "</span>" +
        "<span><b>1</b> " + esc(data.labels.finalReveal) + "</span>";
    }
  }

  /* ---------------- rules ---------------- */

  function renderRules() {
    text("rulesKicker", data.labels.rulesKicker);
    text("rulesTitle", data.rules.title);
    text("rulesIntro", data.rules.intro);
    text("lotsTitle", data.rules.itemTitle);
    text("howTitle", data.rules.generalTitle);
    text("scheduleTitle", data.labels.scheduleTitle);
    text("basePriceLabel", data.labels.basePrice);
    text("pdfHint", data.labels.pdfHint);

    pdfBtn.textContent = data.labels.downloadPdf;
    rulesBackBtn.textContent = data.labels.rulesBack;
    startFirstBtn.textContent = data.labels.startFirstRound;

    const lotList = $("lotList");
    if (lotList) {
      lotList.innerHTML = data.rules.items.map((item, index) =>
        '<li class="lot">' +
          '<span class="lot-index">' + L.pad2(index + 1) + '</span>' +
          '<div class="lot-copy">' +
            '<span class="lot-name">' + esc(item.name) + '</span>' +
            '<span class="lot-rule">' + esc(item.rule) + '</span>' +
          '</div>' +
          '<span class="lot-price">' + esc(L.fmtMoney(item.price, data)) + '</span>' +
        '</li>'
      ).join("");
    }

    const howList = $("howList");
    if (howList) {
      howList.innerHTML = data.rules.general.map((rule) =>
        "<li>" + esc(rule.text) + "</li>"
      ).join("");
    }

    const scheduleList = $("scheduleList");
    if (scheduleList) {
      scheduleList.innerHTML = data.rounds.map((round) =>
        '<div class="schedule-row">' +
          '<span class="schedule-num">' + L.pad2(round.number) + '</span>' +
          '<span class="schedule-name">' + esc(round.title) + '</span>' +
          '<span class="schedule-chip">' + esc(data.labels.buyShort) + ' <b>' + minutesText(round.purchaseMinutes) + '</b></span>' +
          '<span class="schedule-chip">' + esc(data.labels.swapShort) + ' <b>' + minutesText(round.swapMinutes) + '</b></span>' +
        '</div>'
      ).join("");
    }
  }

  /* ---------------- timer ---------------- */

  function isTimerPhase() {
    return view.scene === "round" && (view.phase === "purchase" || view.phase === "swap");
  }

  function secondsForPhase(phase) {
    const round = currentRound();
    if (!round) return 0;
    const minutes = phase === "swap" ? round.swapMinutes : round.purchaseMinutes;
    return Math.max(0, Math.round((Number(minutes) || 0) * 60));
  }

  function stopTimerInterval() {
    if (timer.interval) {
      clearInterval(timer.interval);
      timer.interval = null;
    }
  }

  function initTimer(phase) {
    stopTimerInterval();
    const total = secondsForPhase(phase);
    timer = {
      phase,
      round: view.round,
      total,
      remaining: total,
      running: false,
      endsAt: 0,
      interval: null
    };
  }

  function ensureTimer() {
    if (timer.phase !== view.phase || timer.round !== view.round) {
      initTimer(view.phase);
    }
  }

  function updateTimerUI() {
    const digits = $("timerDigits");
    if (!digits) return;
    digits.textContent = formatDuration(timer.remaining);

    const panel = $("timerPanel");
    if (panel) panel.classList.toggle("is-done", timer.remaining <= 0);

    const toggle = document.querySelector("[data-timer-toggle]");
    if (toggle) toggle.textContent = timer.running ? data.labels.pauseTimer : data.labels.startTimer;

    const note = $("timerNote");
    if (note) {
      const round = currentRound();
      note.textContent = timer.remaining <= 0
        ? data.labels.timerDone
        : (round ? data.labels.roundPrefix + " " + L.pad2(round.number) + " · " + round.title : "");
    }
  }

  function tickTimer() {
    if (!timer.running) return;
    const remaining = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
    if (remaining !== timer.remaining) {
      timer.remaining = remaining;
      updateTimerUI();
    }
    if (remaining <= 0) {
      timer.running = false;
      stopTimerInterval();
      updateTimerUI();
      beep();
    }
  }

  function startTimer() {
    if (!isTimerPhase()) return;
    if (timer.remaining <= 0) timer.remaining = timer.total;
    if (timer.remaining <= 0) return;
    timer.running = true;
    timer.endsAt = Date.now() + timer.remaining * 1000;
    stopTimerInterval();
    timer.interval = setInterval(tickTimer, 250);
    updateTimerUI();
  }

  function pauseTimer() {
    if (!timer.running) return;
    timer.remaining = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
    timer.running = false;
    stopTimerInterval();
    updateTimerUI();
  }

  function resetTimer() {
    stopTimerInterval();
    timer.running = false;
    timer.endsAt = 0;
    timer.remaining = timer.total;
    updateTimerUI();
  }

  function toggleTimer() {
    if (timer.running) pauseTimer();
    else startTimer();
  }

  function stopTimerForNavigation() {
    if (timer.running) pauseTimer();
    else stopTimerInterval();
  }

  function beep() {
    if (data.event && data.event.enableBeep === false) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const context = new AudioCtx();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 880;
      gain.gain.value = 0.06;
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.18);
      setTimeout(() => context.close().catch(() => {}), 700);
    } catch (error) { /* audio is optional */ }
  }

  /* ---------------- round ---------------- */

  function timerPanelHtml(round) {
    const isPurchase = view.phase === "purchase";
    const label = isPurchase ? data.labels.purchaseTitle : data.labels.swapTitle;
    const nextAction = isPurchase ? "swap" : "crisis";
    const nextLabel = isPurchase ? data.labels.toSwap : data.labels.toCrisis;
    const purchaseClass = isPurchase ? "is-active" : "is-done";
    const swapClass = isPurchase ? "" : "is-active";

    return (
      '<div class="phase-track">' +
        '<span class="' + purchaseClass + '">' + esc(data.labels.purchaseTitle) + '</span>' +
        '<span class="phase-sep">→</span>' +
        '<span class="' + swapClass + '">' + esc(data.labels.swapTitle) + '</span>' +
        '<span class="phase-sep">→</span>' +
        '<span>' + esc(data.labels.crisisTitle) + '</span>' +
      '</div>' +
      '<div class="timer-panel" id="timerPanel">' +
        '<p class="timer-label">' + esc(label) + '</p>' +
        '<span class="timer-digits" id="timerDigits">' + formatDuration(timer.remaining) + '</span>' +
        '<p class="timer-note" id="timerNote"></p>' +
        '<div class="timer-controls">' +
          '<button class="stage-btn primary" type="button" data-timer-toggle>' + esc(data.labels.startTimer) + '</button>' +
          '<button class="stage-btn ghost" type="button" data-timer-reset>' + esc(data.labels.resetTimer) + '</button>' +
        '</div>' +
        '<div class="scene-actions">' +
          '<button class="stage-btn ghost" type="button" data-round-action="back">' + esc(data.labels.previous) + '</button>' +
          '<div class="scene-actions-right">' +
            '<button class="stage-btn primary" type="button" data-round-action="' + nextAction + '">' +
              esc(nextLabel) + ' <span class="btn-arrow" aria-hidden="true">→</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function introHtml(round) {
    return (
      '<div class="round-intro">' +
        '<div class="round-intro-copy">' +
          '<p class="round-description">' + esc(round.description) + '</p>' +
          '<div class="scene-actions">' +
            '<button class="stage-btn ghost" type="button" data-round-action="back">' + esc(data.labels.previous) + '</button>' +
            '<div class="scene-actions-right">' +
              '<button class="stage-btn primary" type="button" data-round-action="purchase">' +
                esc(data.labels.startPurchase) + ' <span class="btn-arrow" aria-hidden="true">→</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="run-order">' +
          '<div class="run-step"><span>01</span><b>' + esc(data.labels.purchaseTitle) + '</b><span class="run-time">' + minutesText(round.purchaseMinutes) + '</span></div>' +
          '<div class="run-step"><span>02</span><b>' + esc(data.labels.swapTitle) + '</b><span class="run-time">' + minutesText(round.swapMinutes) + '</span></div>' +
          '<div class="run-step"><span>03</span><b>' + esc(data.labels.crisisTitle) + '</b><span class="run-time">' + esc(data.labels.impactLabel) + '</span></div>' +
        '</div>' +
      '</div>'
    );
  }

  function crisisHtml(round) {
    const cards = round.crises.map((crisis, index) => {
      const kind = crisis.kind === "hike" ? "hike" : "crisis";
      const team = teamForEstablishment(crisis.establishment);
      return (
        '<article class="crisis-card ' + (kind === "hike" ? "is-hike" : "is-crisis") + '" style="--i:' + index + '">' +
          '<span class="crisis-kind">' + esc(kind === "hike" ? data.labels.hikeLabel : data.labels.crisisCardLabel) + '</span>' +
          '<span class="crisis-impact">' + esc(impactText(crisis.impact)) + '</span>' +
          '<h3 class="crisis-title">' + esc(crisis.title) + '</h3>' +
          '<span class="crisis-establishment">' +
            esc(crisis.establishment || "—") + (team ? " · " + esc(team.name) : "") +
          '</span>' +
        '</article>'
      );
    }).join("");

    const isLast = view.round >= data.rounds.length - 1;
    return (
      '<div class="crisis-layout">' +
        '<p class="crisis-note">' + esc(round.crisisIntro) + '</p>' +
        '<div class="crisis-grid">' + cards + '</div>' +
        '<div class="scene-actions">' +
          '<button class="stage-btn ghost" type="button" data-round-action="back">' + esc(data.labels.previous) + '</button>' +
          '<div class="scene-actions-right">' +
            '<button class="stage-btn primary" type="button" data-round-action="next">' +
              esc(isLast ? data.labels.openMystery : data.labels.nextRound) + ' <span class="btn-arrow" aria-hidden="true">→</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderRound() {
    const round = currentRound();
    if (!round) return;

    text("roundNumber", L.pad2(round.number));
    text("roundOf", data.labels.roundPrefix + " " + L.pad2(round.number) + " " + data.labels.roundOf + " " + L.pad2(data.rounds.length));
    text("roundKicker", round.kicker);
    text("roundTitle", round.title);

    const progress = $("roundProgress");
    if (progress) {
      progress.innerHTML = data.rounds.map((item, index) => {
        const cls = index < view.round ? "is-done" : index === view.round ? "is-active" : "";
        return '<i class="' + cls + '"></i>';
      }).join("");
    }

    if (view.phase === "purchase" || view.phase === "swap") {
      ensureTimer();
      roundBody.innerHTML = timerPanelHtml(round);
      updateTimerUI();
    } else {
      stopTimerForNavigation();
      roundBody.innerHTML = view.phase === "crisis" ? crisisHtml(round) : introHtml(round);
    }
  }

  /* ---------------- mystery ---------------- */

  function boxCardHtml(team, index) {
    const box = L.boxForTeam(data, team.id);
    const revealed = Boolean(box && data.revealed[team.id]);
    const finalAsset = box && revealed ? L.applyBoxEffect(team.asset, box) : team.asset;
    const classes = ["box-card"];
    if (box) classes.push(box.kind === "crisis" ? "is-crisis" : "is-hike");
    if (revealed) classes.push("is-revealed");
    if (!box) classes.push("no-box");

    const boxNumber = box ? data.labels.boxLabel + " " + box.number : data.labels.noBox;
    const action = box ? (revealed ? data.labels.opened : data.labels.reveal) : data.labels.noBox;
    const aria = box
      ? (revealed ? "Box " + box.number + " for " + team.name + ", opened" : "Reveal Box " + box.number + " for " + team.name)
      : "No box assigned to " + team.name;

    return (
      '<button class="' + classes.join(" ") + '" type="button" data-reveal-team="' + esc(team.id) + '"' +
        ' style="--team-color:' + esc(team.color) + ';--i:' + index + '"' +
        ' aria-label="' + esc(aria) + '"' + (revealed || !box ? " disabled" : "") + '>' +
        '<div class="box-top">' +
          '<span class="box-team">' + esc(team.name) + '</span>' +
          '<span class="box-number">' + esc(boxNumber) + '</span>' +
        '</div>' +
        '<div class="box-seal">' +
          '<span class="box-seal-number">' + esc(box ? box.number : "—") + '</span>' +
          '<span class="box-seal-label">' + esc(box ? data.labels.sealed : data.labels.noBox) + '</span>' +
        '</div>' +
        '<div class="box-reveal">' +
          '<span class="box-effect">' + esc(box ? L.boxEffectLabel(box) : "—") + '</span>' +
          '<span class="box-title">' + esc(box ? box.title : data.labels.noBox) + '</span>' +
          '<span class="box-note">' + esc(box ? box.note : "") + '</span>' +
          '<div class="box-values">' +
            '<span><em>' + esc(data.labels.currentAsset) + '</em><b>' + esc(L.fmtMoney(team.asset, data)) + '</b></span>' +
            '<span><em>' + esc(data.labels.finalAsset) + '</em><b>' + esc(L.fmtMoney(finalAsset, data)) + '</b></span>' +
          '</div>' +
        '</div>' +
        '<span class="box-action">' + esc(action) + '</span>' +
      '</button>'
    );
  }

  function renderMystery() {
    text("mysteryKicker", data.labels.mysteryKicker);
    text("mysteryTitle", data.labels.mysteryTitle);
    text("mysteryIntro", data.labels.mysteryIntro);
    text("mysteryNote", data.labels.oneBox);

    const lastRound = data.rounds[data.rounds.length - 1];
    mysteryBackBtn.textContent = lastRound
      ? data.labels.backToRound + " " + L.pad2(lastRound.number)
      : data.labels.previous;

    revealAllBtn.textContent = data.labels.revealAll;
    finalBtn.textContent = data.labels.finalStandings;

    const teamsWithBoxes = data.teams.filter((team) => Boolean(L.boxForTeam(data, team.id)));
    const open = teamsWithBoxes.filter((team) => data.revealed[team.id]).length;
    const allOpen = L.allBoxesRevealed(data);

    const note = $("mysteryNote");
    if (note) note.textContent = data.labels.oneBox + " · " + L.pad2(open) + " / " + L.pad2(teamsWithBoxes.length);

    const status = $("mysteryStatus");
    if (status) status.textContent = allOpen ? data.labels.allRevealed : data.labels.finalLocked;

    const canFinish = data.event.requireAllBoxes === false || allOpen;
    revealAllBtn.disabled = allOpen || teamsWithBoxes.length === 0;
    finalBtn.disabled = !canFinish;
    finalBtn.title = canFinish ? "" : data.labels.finalLocked;

    const grid = $("boxGrid");
    if (grid) {
      grid.innerHTML = data.teams.map(boxCardHtml).join("");
    }
  }

  /* ---------------- final standings ---------------- */

  function renderStandings() {
    const event = data.event;
    text("standingsKicker", data.labels.standingsKicker);
    text("boardIndex", event.boardIndex);
    text("boardTitle", event.boardTitle);
    text("boardNote", event.boardNote);
    text("liveLabel", event.liveLabel);
    text("standingsFoot", event.footerNote);

    backToBoxesBtn.textContent = data.labels.backToBoxes;
    backToBoxesBtn.hidden = data.event.showMysteryScene === false;
    replayBtn.textContent = data.labels.replay;

    const updated = $("updatedLabel");
    if (updated) {
      updated.hidden = !event.showUpdated;
      updated.textContent = event.updatedLabel + " " + (L.fmtUpdated(data.updatedAt) || "—");
    }

    const board = $("standingsBoard");
    if (board) {
      board.classList.toggle("hide-movement", !event.showMovement);
      board.classList.toggle("hide-establishment", !event.showEstablishment);
      board.classList.toggle("hide-notes", !event.showNotes);
      board.classList.toggle("hide-updated", !event.showUpdated);
    }

    const ranking = L.finalRanking(data);
    const list = $("leaderboard");
    if (!list) return;

    if (!ranking.length) {
      list.innerHTML = '<li class="board-empty"><p>' + esc(event.emptyText) + '</p></li>';
      return;
    }

    list.innerHTML = ranking.map((team, index) => {
      const isLeader = team.rank === 1;
      const move = L.movement(team, team.rank);
      const label = isLeader ? event.leaderLabel : event.rankLabel;
      const note = team.note ? '<span class="team-note">' + esc(team.note) + '</span>' : "";
      return (
        '<li class="board-row' + (isLeader ? " is-leader" : "") + '"' +
          ' data-rank="' + L.pad2(team.rank) + '"' +
          ' style="--team-color:' + esc(team.color) + ';--i:' + index + '">' +
          '<span class="rank-block">' +
            '<span class="row-label">' + esc(label) + '</span>' +
            '<span class="rank-number">' + L.pad2(team.rank) + '</span>' +
          '</span>' +
          '<span class="team-block">' +
            '<span class="team-topline">' +
              '<span class="team-dot" aria-hidden="true"></span>' +
              '<span class="team-name">' + esc(team.name) + '</span>' +
              '<span class="team-code">' + esc(team.short) + '</span>' +
            '</span>' +
            note +
          '</span>' +
          '<span class="establishment-block">' +
            '<span class="row-label">' + esc(event.establishmentLabel) + '</span>' +
            '<span class="establishment">' + esc(team.establishment || "—") + '</span>' +
          '</span>' +
          '<span class="movement-block">' +
            '<span class="movement ' + move.direction + '" title="Previous rank ' + esc(team.prevRank || "—") + '">' + move.label + '</span>' +
          '</span>' +
          '<span class="asset-block">' +
            '<span class="row-label">' + esc(event.assetLabel) + '</span>' +
            '<strong class="asset-value">' + esc(L.fmtMoney(team.asset, data)) + '</strong>' +
          '</span>' +
        '</li>'
      );
    }).join("");
  }

  /* ---------------- scene machine ---------------- */

  function renderScene() {
    if (view.scene === "title") renderTitle();
    else if (view.scene === "rules") renderRules();
    else if (view.scene === "round") renderRound();
    else if (view.scene === "mystery") renderMystery();
    else if (view.scene === "standings") renderStandings();
  }

  function renderAll() {
    applyAdminControls();
    renderMeta();
    renderThemeButton();
    renderScene();
    renderFooter();
  }

  function hashFor() {
    if (view.scene === "title") return "title";
    if (view.scene === "rules") return "rules";
    if (view.scene === "mystery") return "mystery";
    if (view.scene === "standings") return "standings";
    if (view.scene === "round") {
      const base = "round-" + (view.round + 1);
      return view.phase === "intro" ? base : base + "-" + view.phase;
    }
    return "title";
  }

  function parseHash() {
    const raw = location.hash.replace(/^#/, "").trim();
    if (!raw || raw === "title") return { scene: "title", round: 0, phase: "intro" };
    if (raw === "rules") return { scene: "rules", round: 0, phase: "intro" };
    if (raw === "mystery") return { scene: "mystery", round: 0, phase: "intro" };
    if (raw === "standings") return { scene: "standings", round: 0, phase: "intro" };

    const match = raw.match(/^round-(\d+)(?:-(intro|purchase|swap|crisis))?$/);
    if (!match) return { scene: "title", round: 0, phase: "intro" };

    const round = Math.min(Math.max(parseInt(match[1], 10) - 1, 0), Math.max(0, data.rounds.length - 1));
    const phase = match[2] === "purchase" || match[2] === "swap" || match[2] === "crisis" ? match[2] : "intro";
    return { scene: "round", round, phase };
  }

  function showScene(scene, options = {}) {
    const target = scenes[scene];
    if (!target) return;

    const nextPhase = options.phase || "intro";
    const nextRound = Number.isFinite(options.round) ? options.round : 0;
    const keepTimer = scene === "round" && (nextPhase === "purchase" || nextPhase === "swap");

    if (!keepTimer) stopTimerForNavigation();

    view = { scene, round: nextRound, phase: nextPhase };

    Object.keys(scenes).forEach((key) => {
      const el = scenes[key];
      const active = key === scene;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
    });
    stage.dataset.scene = scene;

    if (options.resetScroll !== false) target.scrollTop = 0;
    if (options.updateHash !== false) {
      const hash = "#" + hashFor();
      if (location.hash !== hash) history.replaceState(null, "", hash);
    }

    renderAll();
  }

  function setPhase(phase) {
    if (view.scene !== "round") return;
    if (phase === view.phase) return;
    stopTimerForNavigation();
    if (phase === "purchase" || phase === "swap") initTimer(phase);
    showScene("round", { round: view.round, phase, resetScroll: false });
  }

  function startRound(index) {
    stopTimerForNavigation();
    showScene("round", { round: Math.max(0, index), phase: "intro" });
  }

  function nextRound() {
    stopTimerForNavigation();
    if (view.round < data.rounds.length - 1) {
      showScene("round", { round: view.round + 1, phase: "intro" });
    } else {
      showScene(data.event.showMysteryScene === false ? "standings" : "mystery");
    }
  }

  function backFromRound() {
    if (view.phase === "intro") {
      if (view.round === 0) showScene(data.event.showRulesScene === false ? "title" : "rules");
      else showScene("round", { round: view.round - 1, phase: "crisis" });
      return;
    }
    if (view.phase === "purchase") {
      showScene("round", { round: view.round, phase: "intro" });
      return;
    }
    if (view.phase === "swap") {
      initTimer("purchase");
      showScene("round", { round: view.round, phase: "purchase", resetScroll: false });
      return;
    }
    if (view.phase === "crisis") {
      initTimer("swap");
      showScene("round", { round: view.round, phase: "swap", resetScroll: false });
    }
  }

  function revealTeam(teamId) {
    const box = L.boxForTeam(data, teamId);
    if (!box || data.revealed[teamId]) return;
    data.revealed[teamId] = true;
    data = L.save(data);
    renderMystery();
  }

  function revealAll() {
    let changed = false;
    data.teams.forEach((team) => {
      if (L.boxForTeam(data, team.id) && !data.revealed[team.id]) {
        data.revealed[team.id] = true;
        changed = true;
      }
    });
    if (!changed) return;
    data = L.save(data);
    renderMystery();
  }

  function replay() {
    const proceed = window.confirm("Replay the auction from the top? This clears every opened box.");
    if (!proceed) return;
    data.revealed = {};
    data = L.save(data);
    showScene("title");
  }

  /* ---------------- rules PDF ---------------- */

  function buildRulesDocument() {
    const event = data.event;
    const rules = data.rules;
    const labels = data.labels;
    const accent = event.accent;

    const lots = rules.items.map((item) =>
      '<tr>' +
        '<td class="lot"><strong>' + esc(item.name) + '</strong><span>' + esc(item.rule) + '</span></td>' +
        '<td class="price">' + esc(L.fmtMoney(item.price, data)) + '</td>' +
      '</tr>'
    ).join("");

    const how = rules.general.map((rule) => "<li>" + esc(rule.text) + "</li>").join("");

    const schedule = data.rounds.map((round) =>
      '<tr>' +
        '<td class="num">' + L.pad2(round.number) + '</td>' +
        '<td><strong>' + esc(round.title) + '</strong></td>' +
        '<td>' + esc(labels.buyShort) + ' ' + minutesText(round.purchaseMinutes) + '</td>' +
        '<td>' + esc(labels.swapShort) + ' ' + minutesText(round.swapMinutes) + '</td>' +
      '</tr>'
    ).join("");

    return (
      '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
      '<title>' + esc(rules.pdfTitle) + '</title>' +
      '<style>' +
        '@page { size: A4; margin: 16mm 15mm 18mm; }' +
        '* { box-sizing: border-box; }' +
        'body { margin: 0; color: #14110d; background: #fff; font-family: "Segoe UI", Arial, sans-serif; font-size: 10pt; line-height: 1.5; }' +
        '.mast { border-top: 6pt solid ' + accent + '; padding-top: 12pt; margin-bottom: 16pt; }' +
        '.kicker { font-family: "Courier New", monospace; font-size: 8pt; letter-spacing: .12em; text-transform: uppercase; color: #6d6559; }' +
        'h1 { margin: 8pt 0 4pt; font-family: "Arial Black", Arial, sans-serif; font-size: 28pt; line-height: .95; text-transform: uppercase; letter-spacing: -.01em; }' +
        '.meta { font-family: "Courier New", monospace; font-size: 8pt; letter-spacing: .08em; text-transform: uppercase; color: #6d6559; }' +
        '.intro { font-size: 10.5pt; color: #3d372f; margin: 0 0 18pt; }' +
        'h2 { margin: 18pt 0 7pt; font-family: "Arial Black", Arial, sans-serif; font-size: 12pt; text-transform: uppercase; border-bottom: 1.5pt solid #14110d; padding-bottom: 4pt; }' +
        'table { width: 100%; border-collapse: collapse; }' +
        'th { text-align: left; font-family: "Courier New", monospace; font-size: 7.5pt; letter-spacing: .08em; text-transform: uppercase; color: #6d6559; border-bottom: 1pt solid #14110d; padding: 4pt 6pt 4pt 0; }' +
        'td { vertical-align: top; border-bottom: .5pt solid #d9d2c3; padding: 7pt 6pt 7pt 0; }' +
        'td.lot strong { display: block; font-size: 10pt; }' +
        'td.lot span { display: block; font-size: 8.5pt; color: #6d6559; line-height: 1.35; }' +
        'td.price { white-space: nowrap; font-family: "Courier New", monospace; font-size: 9pt; text-align: right; }' +
        'ol { margin: 0; padding-left: 16pt; }' +
        'ol li { margin-bottom: 5pt; }' +
        'table.schedule td { font-size: 9pt; }' +
        'table.schedule td.num { font-family: "Courier New", monospace; color: ' + accent + '; width: 28pt; }' +
        'footer { margin-top: 24pt; padding-top: 8pt; border-top: 1pt solid #14110d; font-family: "Courier New", monospace; font-size: 7.5pt; letter-spacing: .05em; text-transform: uppercase; color: #6d6559; }' +
        'footer p { margin: 0 0 3pt; }' +
        '@media print { h2 { break-after: avoid; } tr { break-inside: avoid; } }' +
      '</style></head><body>' +
      '<header class="mast">' +
        '<div class="kicker">' + esc(event.fest) + ' ' + esc(event.edition) + ' · ' + esc(event.auctionLabel) + '</div>' +
        '<h1>' + esc(rules.pdfTitle) + '</h1>' +
        '<div class="meta">' + esc(event.date) + ' · ' + esc(event.venue) + '</div>' +
      '</header>' +
      '<p class="intro">' + esc(rules.intro) + '</p>' +
      '<section><h2>' + esc(rules.itemTitle) + '</h2>' +
        '<table><thead><tr><th>' + esc(labels.lotColumn) + '</th><th style="text-align:right">' + esc(labels.basePrice) + '</th></tr></thead>' +
        '<tbody>' + lots + '</tbody></table>' +
      '</section>' +
      '<section><h2>' + esc(rules.generalTitle) + '</h2><ol>' + how + '</ol></section>' +
      '<section><h2>' + esc(labels.scheduleTitle) + '</h2>' +
        '<table class="schedule"><thead><tr><th colspan="2">' + esc(labels.roundPrefix) + '</th><th>' + esc(labels.buyShort) + '</th><th>' + esc(labels.swapShort) + '</th></tr></thead>' +
        '<tbody>' + schedule + '</tbody></table>' +
      '</section>' +
      '<footer><p>' + esc(rules.pdfNote) + '</p><p>' + esc(event.footerNote) + '</p></footer>' +
      '</body></html>'
    );
  }

  function printRules() {
    const html = buildRulesDocument();
    let frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;";
    frame.onload = () => {
      const win = frame.contentWindow;
      const cleanup = () => {
        if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
        frame = null;
      };
      try {
        win.addEventListener("afterprint", () => setTimeout(cleanup, 80), { once: true });
        win.focus();
        win.print();
        setTimeout(cleanup, 300000);
      } catch (error) {
        cleanup();
        const popup = window.open("", "_blank");
        if (popup) {
          popup.document.open();
          popup.document.write(html);
          popup.document.close();
          popup.focus();
          popup.print();
        }
      }
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  }

  /* ---------------- keyboard ---------------- */

  function currentPrimary() {
    if (view.scene === "title") return beginBtn;
    if (view.scene === "rules") return startFirstBtn;
    if (view.scene === "mystery") return finalBtn.disabled ? null : finalBtn;
    if (view.scene === "round") {
      const action = view.phase === "intro" ? "purchase"
        : view.phase === "purchase" ? "swap"
        : view.phase === "swap" ? "crisis"
        : "next";
      return roundBody.querySelector('[data-round-action="' + action + '"]');
    }
    return null;
  }

  function currentBack() {
    if (view.scene === "rules") return rulesBackBtn;
    if (view.scene === "mystery") return mysteryBackBtn;
    if (view.scene === "standings") return backToBoxesBtn;
    if (view.scene === "round") return roundBody.querySelector('[data-round-action="back"]');
    return null;
  }

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    const typing = target && (target.matches("input, textarea, select") || target.isContentEditable);
    if (typing) return;

    if (event.key === "ArrowRight") {
      const primary = currentPrimary();
      if (primary && !primary.disabled) {
        event.preventDefault();
        primary.click();
      }
      return;
    }

    if (event.key === "ArrowLeft") {
      const back = currentBack();
      if (back) {
        event.preventDefault();
        back.click();
      }
      return;
    }

    if (event.code === "Space" || event.key === " ") {
      if (!isTimerPhase()) return;
      if (target && target.closest("button, a, input, textarea, select")) return;
      event.preventDefault();
      toggleTimer();
      return;
    }

    if (event.key === "r" || event.key === "R") {
      if (!isTimerPhase()) return;
      event.preventDefault();
      resetTimer();
      return;
    }

    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      toggleFullscreen();
    }
  });

  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        const request = document.documentElement.requestFullscreen();
        if (request && request.catch) request.catch(() => {});
      } else {
        const exit = document.exitFullscreen();
        if (exit && exit.catch) exit.catch(() => {});
      }
    } catch (error) { /* fullscreen is optional */ }
  }

  /* ---------------- events ---------------- */

  beginBtn.addEventListener("click", () => {
    if (data.event.showRulesScene !== false) showScene("rules");
    else if (data.rounds.length > 0) startRound(0);
    else showScene(data.event.showMysteryScene === false ? "standings" : "mystery");
  });
  rulesBtn.addEventListener("click", printRules);
  rulesBackBtn.addEventListener("click", () => showScene("title"));
  startFirstBtn.addEventListener("click", () => startRound(0));
  pdfBtn.addEventListener("click", printRules);

  roundBody.addEventListener("click", (event) => {
    const timerToggle = event.target.closest("[data-timer-toggle]");
    if (timerToggle) {
      toggleTimer();
      return;
    }
    const timerReset = event.target.closest("[data-timer-reset]");
    if (timerReset) {
      resetTimer();
      return;
    }
    const action = event.target.closest("[data-round-action]");
    if (!action) return;
    switch (action.dataset.roundAction) {
      case "purchase": setPhase("purchase"); break;
      case "swap": setPhase("swap"); break;
      case "crisis": setPhase("crisis"); break;
      case "next": nextRound(); break;
      case "back": backFromRound(); break;
      default: break;
    }
  });

  $("boxGrid").addEventListener("click", (event) => {
    const card = event.target.closest("[data-reveal-team]");
    if (!card || card.disabled) return;
    revealTeam(card.dataset.revealTeam);
  });

  revealAllBtn.addEventListener("click", revealAll);
  finalBtn.addEventListener("click", () => {
    if (data.event.requireAllBoxes !== false && !L.allBoxesRevealed(data)) return;
    showScene("standings");
  });
  mysteryBackBtn.addEventListener("click", () => {
    const last = data.rounds.length - 1;
    if (last >= 0) showScene("round", { round: last, phase: "crisis", resetScroll: false });
    else showScene("round", { round: 0, phase: "intro" });
  });
  backToBoxesBtn.addEventListener("click", () => showScene("mystery"));
  replayBtn.addEventListener("click", replay);

  themeBtn.addEventListener("click", () => {
    L.toggleTheme();
    renderThemeButton();
  });
  fullscreenBtn.addEventListener("click", toggleFullscreen);

  window.addEventListener("storage", (event) => {
    if (event.key === L.STORAGE_KEY) {
      const next = L.load();
      if (next.updatedAt === data.updatedAt) return;
      data = next;
      renderAll();
    } else if (event.key === L.THEME_KEY) {
      L.applyTheme(event.newValue === "dark" ? "dark" : "light");
      renderThemeButton();
    } else if (event.key === L.COMMAND_KEY && event.newValue) {
      try { handleRemoteCommand(JSON.parse(event.newValue)); } catch (err) {}
    }
  });

  window.addEventListener("hashchange", () => {
    const next = parseHash();
    showScene(next.scene, { round: next.round, phase: next.phase, updateHash: false });
  });

  window.addEventListener("pagehide", () => {
    stopTimerInterval();
  });

  /* ---------------- clock + boot ---------------- */

  function tickClock() {
    text("clock", L.fmtClock());
  }

  L.applyTheme(L.themeFor(data));
  renderThemeButton();
  renderMeta();

  const initial = parseHash();
  showScene(initial.scene, { round: initial.round, phase: initial.phase, updateHash: false });

  tickClock();
  setInterval(tickClock, 1000);

  setInterval(() => {
    const next = L.load();
    if (next.updatedAt !== data.updatedAt) {
      data = next;
      renderAll();
    }
    const cmd = L.readCommand && L.readCommand();
    if (cmd && cmd.ts !== lastCommandTs) handleRemoteCommand(cmd);
  }, 1500);
})();
