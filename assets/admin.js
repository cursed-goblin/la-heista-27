(() => {
  "use strict";

  const L = window.LH_LIVE;
  const $ = (id) => document.getElementById(id);
  const esc = L.esc;
  const pad2 = L.pad2;

  const form = $("eventForm");
  const quickTeamHost = $("quickTeamControls");
  const quickRoundHost = $("quickRoundTriggers");
  const remoteRoundsHost = $("remoteRoundButtons");
  const teamHost = $("teamEditors");
  const ruleItemsHost = $("ruleItemsEditor");
  const generalRulesHost = $("generalRulesEditor");
  const roundHost = $("roundEditors");
  const boxHost = $("boxEditors");
  const assignmentHost = $("boxAssignments");
  const labelHost = $("labelEditors");
  const establishmentList = $("establishmentNames");
  const jsonBox = $("jsonBox");
  const saveStatus = $("saveStatus");
  const previewStamp = $("previewStamp");
  const previewFrame = $("previewFrame");
  const previewScene = $("previewScene");
  const themeBtn = $("themeBtn");
  const toastEl = $("toast");
  const eventName = $("adminEventName");

  const LABEL_NAMES = {
    begin: "Enter button",
    rulesKicker: "Rules kicker",
    rulesBack: "Rules back button",
    downloadPdf: "PDF button",
    pdfHint: "PDF hint",
    startFirstRound: "Start first round",
    startPurchase: "Start purchase button",
    roundPrefix: "Round word",
    roundOf: "Of word",
    purchaseTitle: "Purchase window",
    swapTitle: "Swap window",
    crisisTitle: "Crisis",
    startTimer: "Start timer button",
    pauseTimer: "Pause timer button",
    resetTimer: "Reset timer button",
    toSwap: "Open swap button",
    toCrisis: "Reveal crisis button",
    nextRound: "Next round button",
    openMystery: "Open boxes button",
    previous: "Back button",
    backToRound: "Back to round button",
    mysteryKicker: "Mystery kicker",
    mysteryTitle: "Mystery title",
    mysteryIntro: "Mystery intro",
    sealed: "Sealed label",
    opened: "Opened label",
    reveal: "Reveal label",
    revealAll: "Reveal all button",
    finalStandings: "Final standings button",
    finalLocked: "Locked board note",
    allRevealed: "All revealed note",
    currentAsset: "Current asset label",
    finalAsset: "Final asset label",
    noBox: "No box label",
    boxLabel: "Box word",
    standingsKicker: "Final board kicker",
    scheduleTitle: "Schedule heading",
    basePrice: "Base price label",
    buyShort: "Buy short label",
    swapShort: "Swap short label",
    timerDone: "Timer finished text",
    stageHint: "Footer keyboard hint",
    themeLight: "Light theme label",
    themeDark: "Dark theme label",
    replay: "Replay button",
    backToBoxes: "Back to boxes button",
    impactLabel: "Impact label",
    teamLabel: "Team label",
    oneBox: "One box note",
    teamsWord: "Teams word",
    roundsWord: "Rounds word",
    finalReveal: "Final reveal phrase",
    hikeLabel: "Hike card label",
    crisisCardLabel: "Crisis card label",
    lotColumn: "Lot column heading"
  };

  let data = L.load();
  let saveTimer = null;
  let toastTimer = null;
  let lastCrisisSnapshot = null;

  const uid = (prefix) => prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function humanize(key) {
    return key
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (char) => char.toUpperCase());
  }

  function toast(message, isError = false) {
    toastEl.textContent = message;
    toastEl.classList.toggle("error", isError);
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2800);
  }

  function setStatus(message, warn = false) {
    if (!saveStatus) return;
    saveStatus.textContent = message;
    saveStatus.classList.toggle("warn", !!warn);
  }

  function themeLabel() {
    const dark = document.documentElement.dataset.theme === "dark";
    const label = themeBtn.querySelector("[data-theme-label]");
    if (label) label.textContent = dark ? data.labels.themeLight : data.labels.themeDark;
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }

  function applyAccent() {
    document.documentElement.style.setProperty("--accent", data.event.accent || "#f04b23");
  }

  function previewTime() {
    return L.fmtUpdated(data.updatedAt) || "just now";
  }

  function updatePreviewStamp() {
    if (previewStamp) previewStamp.textContent = "Updated " + previewTime();
  }

  function syncIdentity() {
    eventName.textContent = (data.event.fest + " " + data.event.edition).trim();
    document.title = "Control Room — " + eventName.textContent;
  }

  /* ---------------- live phone ops ---------------- */

  function renderLiveControls() {
    if (remoteRoundsHost) {
      remoteRoundsHost.innerHTML = data.rounds.map((r, idx) =>
        '<button class="btn" type="button" data-remote-scene="round" data-remote-round="' + idx + '">' +
          'R' + pad2(r.number) + ' · ' + esc(r.title) +
        '</button>'
      ).join("");
    }

    if (quickRoundHost) {
      quickRoundHost.innerHTML = data.rounds.length
        ? data.rounds.map((r) => {
            const summary = (r.crises || []).map((c) =>
              (c.establishment || "—") + " " + (c.impact > 0 ? "+" : "") + c.impact + "%"
            ).join(" · ") || "No cards";
            return (
              '<div class="quick-crisis-row">' +
                '<div class="quick-crisis-info">' +
                  '<b>R' + pad2(r.number) + ' · ' + esc(r.title) + '</b>' +
                  '<span>' + esc(summary) + '</span>' +
                '</div>' +
                '<button class="btn primary small" type="button" data-apply-round-crises="' + esc(r.id) + '">Apply</button>' +
              '</div>'
            );
          }).join("")
        : '<p class="admin-help">No rounds configured yet.</p>';

      const undoCrisisBtn = $("undoCrisisBtn");
      if (undoCrisisBtn) undoCrisisBtn.hidden = !lastCrisisSnapshot;
    }

    if (quickTeamHost) {
      const lotNames = data.rules.items.map((item) => item.name).filter(Boolean);
      quickTeamHost.innerHTML = data.teams.length
        ? data.teams.map((team, idx) => {
            const opts = ['<option value="">— No establishment —</option>']
              .concat(
                Array.from(new Set([...lotNames, team.establishment].filter(Boolean))).map((name) =>
                  '<option value="' + esc(name) + '"' + (team.establishment === name ? " selected" : "") + '>' + esc(name) + '</option>'
                )
              ).join("");
            return (
              '<div class="quick-team-row" data-quick-team="' + esc(team.id) + '">' +
                '<div class="quick-team-top">' +
                  '<div class="quick-team-id">' +
                    '<span class="quick-dot" style="background:' + esc(team.color) + '"></span>' +
                    '<b>' + pad2(idx + 1) + '. ' + esc(team.name) + '</b>' +
                  '</div>' +
                  '<span class="quick-team-val" data-quick-val>' + esc(L.fmtMoney(team.asset, data)) + '</span>' +
                '</div>' +
                '<div class="quick-delta-bar">' +
                  '<button class="btn danger" type="button" data-delta="-100000">−1L</button>' +
                  '<button class="btn danger" type="button" data-delta="-50000">−50K</button>' +
                  '<button class="btn" type="button" data-delta="50000">+50K</button>' +
                  '<button class="btn primary" type="button" data-delta="100000">+1L</button>' +
                '</div>' +
                '<div class="quick-delta-bar" style="grid-template-columns: 1fr 1fr 1.6fr;">' +
                  '<button class="btn danger" type="button" data-pct="-10">−10%</button>' +
                  '<button class="btn" type="button" data-pct="10">+10%</button>' +
                  '<select data-quick-est aria-label="Establishment for ' + esc(team.name) + '">' + opts + '</select>' +
                '</div>' +
              '</div>'
            );
          }).join("")
        : '<p class="admin-help">No teams yet. Add teams in the Teams tab.</p>';
    }

    if (previewScene) {
      const prevVal = previewScene.value;
      const opts = [
        '<option value="title">Title</option>',
        '<option value="rules">Rules</option>'
      ];
      data.rounds.forEach((r, idx) => {
        const n = idx + 1;
        opts.push('<option value="round-' + n + '">Round ' + pad2(n) + ' · Intro</option>');
        opts.push('<option value="round-' + n + '-purchase">Round ' + pad2(n) + ' · Buy timer</option>');
        opts.push('<option value="round-' + n + '-swap">Round ' + pad2(n) + ' · Swap timer</option>');
        opts.push('<option value="round-' + n + '-crisis">Round ' + pad2(n) + ' · Crisis</option>');
      });
      opts.push('<option value="mystery">Mystery boxes</option>');
      opts.push('<option value="standings">Final board</option>');
      previewScene.innerHTML = opts.join("");
      if (prevVal && previewScene.querySelector('option[value="' + prevVal + '"]')) {
        previewScene.value = prevVal;
      }
    }
  }

  /* ---------------- event + labels ---------------- */

  function renderEvent() {
    form.querySelectorAll("[data-event]").forEach((field) => {
      const key = field.dataset.event;
      if (field.type === "checkbox") field.checked = Boolean(data.event[key]);
      else field.value = data.event[key] == null ? "" : data.event[key];
    });
    const scaleOut = $("fontScaleVal");
    if (scaleOut) scaleOut.textContent = Math.round((Number(data.event.fontScale) || 1) * 100) + "%";
    syncIdentity();
    applyAccent();
  }

  function renderLabels() {
    labelHost.innerHTML = Object.keys(data.labels).map((key) => {
      const name = LABEL_NAMES[key] || humanize(key);
      return (
        '<div class="field">' +
          '<label for="label-' + esc(key) + '">' + esc(name) + '</label>' +
          '<input id="label-' + esc(key) + '" data-label-field="' + esc(key) + '" value="' + esc(data.labels[key]) + '">' +
        '</div>'
      );
    }).join("");
  }

  function renderEstablishmentList() {
    establishmentList.innerHTML = data.rules.items.map((item) =>
      '<option value="' + esc(item.name) + '"></option>'
    ).join("");
  }

  /* ---------------- rules ---------------- */

  function ruleItemHtml(item, index) {
    return (
      '<article class="sub-editor" data-lot-id="' + esc(item.id) + '">' +
        '<div class="sub-editor-head">' +
          '<span class="sub-index">' + pad2(index + 1) + '</span>' +
          '<span class="sub-title" data-lot-title>' + esc(item.name) + '</span>' +
          '<button class="btn small danger" type="button" data-delete-lot>Remove</button>' +
        '</div>' +
        '<div class="sub-grid lot-editor-grid">' +
          '<div class="field"><label>Lot name</label>' +
            '<input data-lot-field="name" value="' + esc(item.name) + '" placeholder="Hospital"></div>' +
          '<div class="field"><label>Base price</label>' +
            '<input data-lot-field="price" type="number" min="0" step="1000" value="' + esc(item.price) + '"></div>' +
        '</div>' +
        '<div class="field"><label>Rule</label>' +
          '<textarea data-lot-field="rule" rows="2" placeholder="What this lot does in the room.">' + esc(item.rule) + '</textarea></div>' +
      '</article>'
    );
  }

  function renderRules() {
    $("eRulesTitle").value = data.rules.title;
    $("eRulesIntro").value = data.rules.intro;
    $("eRulesItemTitle").value = data.rules.itemTitle;
    $("eRulesGeneralTitle").value = data.rules.generalTitle;
    $("ePdfTitle").value = data.rules.pdfTitle;
    $("ePdfNote").value = data.rules.pdfNote;

    ruleItemsHost.innerHTML = data.rules.items.length
      ? data.rules.items.map(ruleItemHtml).join("")
      : '<p class="admin-help">No lots yet. Add the first one below.</p>';

    generalRulesHost.innerHTML = data.rules.general.length
      ? data.rules.general.map((rule, index) =>
          '<article class="sub-editor sub-editor-row" data-rule-id="' + esc(rule.id) + '">' +
            '<span class="sub-index">' + pad2(index + 1) + '</span>' +
            '<div class="field"><input data-rule-field="text" value="' + esc(rule.text) + '" placeholder="Room rule"></div>' +
            '<button class="btn small danger" type="button" data-delete-rule>Remove</button>' +
          '</article>'
        ).join("")
      : '<p class="admin-help">No room rules yet. Add the first one below.</p>';

    renderEstablishmentList();
  }

  /* ---------------- rounds ---------------- */

  function crisisEditorHtml(crisis) {
    return (
      '<article class="crisis-editor" data-crisis-id="' + esc(crisis.id) + '">' +
        '<div class="field"><label>Type</label><select data-crisis-field="kind">' +
          '<option value="crisis"' + (crisis.kind === "crisis" ? " selected" : "") + '>Crisis</option>' +
          '<option value="hike"' + (crisis.kind === "hike" ? " selected" : "") + '>Hike</option>' +
        '</select></div>' +
        '<div class="field"><label>Establishment</label>' +
          '<input data-crisis-field="establishment" list="establishmentNames" value="' + esc(crisis.establishment) + '" placeholder="Hospital"></div>' +
        '<div class="field"><label>Card title</label>' +
          '<input data-crisis-field="title" value="' + esc(crisis.title) + '" placeholder="Medical Supply Shortage"></div>' +
        '<div class="field"><label>Impact %</label>' +
          '<input data-crisis-field="impact" type="number" step="5" value="' + esc(crisis.impact) + '"></div>' +
        '<button class="btn small danger" type="button" data-delete-crisis aria-label="Remove crisis">Remove card</button>' +
      '</article>'
    );
  }

  function roundEditorHtml(round, index) {
    return (
      '<article class="sub-editor" data-round-id="' + esc(round.id) + '">' +
        '<div class="sub-editor-head">' +
          '<span class="sub-index">R' + pad2(index + 1) + '</span>' +
          '<span class="sub-title" data-round-title>' + esc(round.title) + '</span>' +
          '<div class="head-actions">' +
            '<button class="btn small" type="button" data-move-round="-1" aria-label="Move round up"' + (index === 0 ? " disabled" : "") + '>↑</button>' +
            '<button class="btn small" type="button" data-move-round="1" aria-label="Move round down"' + (index === data.rounds.length - 1 ? " disabled" : "") + '>↓</button>' +
            '<button class="btn small danger" type="button" data-delete-round>Remove</button>' +
          '</div>' +
        '</div>' +
        '<div class="sub-grid round-editor-grid">' +
          '<div class="field"><label>Kicker</label>' +
            '<input data-round-field="kicker" value="' + esc(round.kicker) + '" placeholder="The opening bid"></div>' +
          '<div class="field"><label>Round title</label>' +
            '<input data-round-field="title" value="' + esc(round.title) + '" placeholder="The Buy"></div>' +
          '<div class="field"><label>Buy min</label>' +
            '<input data-round-field="purchaseMinutes" type="number" min="0" max="180" step="1" value="' + esc(round.purchaseMinutes) + '"></div>' +
          '<div class="field"><label>Swap min</label>' +
            '<input data-round-field="swapMinutes" type="number" min="0" max="180" step="1" value="' + esc(round.swapMinutes) + '"></div>' +
        '</div>' +
        '<div class="field"><label>Round description</label>' +
          '<textarea data-round-field="description" rows="2">' + esc(round.description) + '</textarea></div>' +
        '<div class="field"><label>Crisis screen intro</label>' +
          '<textarea data-round-field="crisisIntro" rows="2">' + esc(round.crisisIntro) + '</textarea></div>' +
        '<div class="sub-section-head">' +
          '<span>Crisis / hike cards</span>' +
          '<div style="display:flex;gap:6px;">' +
            '<button class="btn small primary" type="button" data-apply-round-crises="' + esc(round.id) + '">Apply to teams</button>' +
            '<button class="btn small" type="button" data-add-crisis>+ Add card</button>' +
          '</div>' +
        '</div>' +
        '<div class="crisis-list">' + round.crises.map(crisisEditorHtml).join("") + '</div>' +
      '</article>'
    );
  }

  function renderRounds() {
    roundHost.innerHTML = data.rounds.length
      ? data.rounds.map(roundEditorHtml).join("")
      : '<p class="admin-help">No rounds yet. Tap + Add round below.</p>';
  }

  /* ---------------- boxes ---------------- */

  function boxEditorHtml(box) {
    return (
      '<article class="sub-editor" data-box-id="' + esc(box.id) + '">' +
        '<div class="sub-editor-head">' +
          '<span class="sub-index">Box</span>' +
          '<span class="sub-title" data-box-title>Box ' + esc(box.number) + ' · ' + esc(box.title) + '</span>' +
          '<button class="btn small danger" type="button" data-delete-box>Remove</button>' +
        '</div>' +
        '<div class="sub-grid box-editor-grid">' +
          '<div class="field"><label>No.</label>' +
            '<input data-box-field="number" value="' + esc(box.number) + '" placeholder="01"></div>' +
          '<div class="field"><label>Box title</label>' +
            '<input data-box-field="title" value="' + esc(box.title) + '" placeholder="Lucky Bonus"></div>' +
          '<div class="field"><label>Type</label><select data-box-field="kind">' +
            '<option value="hike"' + (box.kind === "hike" ? " selected" : "") + '>Hike</option>' +
            '<option value="crisis"' + (box.kind === "crisis" ? " selected" : "") + '>Crisis</option>' +
          '</select></div>' +
          '<div class="field"><label>Impact %</label>' +
            '<input data-box-field="impact" type="number" step="5" value="' + esc(box.impact) + '"></div>' +
          '<div class="field"><label>Multiplier</label>' +
            '<input data-box-field="factor" type="number" min="0.1" step="0.1" value="' + esc(box.factor == null ? "" : box.factor) + '" placeholder="none"></div>' +
        '</div>' +
        '<div class="field"><label>Reveal note</label>' +
          '<textarea data-box-field="note" rows="2">' + esc(box.note) + '</textarea></div>' +
      '</article>'
    );
  }

  function renderBoxes() {
    boxHost.innerHTML = data.boxes.length
      ? data.boxes.map(boxEditorHtml).join("")
      : '<p class="admin-help">No mystery boxes yet. Add one per team.</p>';
    renderAssignments();
  }

  function renderAssignments() {
    if (!data.teams.length) {
      assignmentHost.innerHTML = '<p class="admin-help">Add teams first, then assign a box to each one.</p>';
      return;
    }

    assignmentHost.innerHTML = data.teams.map((team) => {
      const assigned = data.boxAssignments[team.id] || "";
      const box = L.boxForTeam(data, team.id);
      const opened = Boolean(box && data.revealed[team.id]);
      const options = data.boxes.map((item) =>
        '<option value="' + esc(item.id) + '"' + (item.id === assigned ? " selected" : "") + '>Box ' +
          esc(item.number) + ' · ' + esc(item.title) + '</option>'
      ).join("");

      return (
        '<div class="assignment-row" data-assign-team="' + esc(team.id) + '">' +
          '<span class="assignment-name"><b data-assign-name>' + esc(team.name) + '</b><em>' + esc(team.short) + '</em></span>' +
          '<select data-assign-box aria-label="Box for ' + esc(team.name) + '"' + (data.boxes.length ? "" : " disabled") + '>' +
            (data.boxes.length ? options : '<option>No boxes</option>') +
          '</select>' +
          '<label class="checkline assignment-check"><input type="checkbox" data-assign-reveal' +
            (opened ? " checked" : "") + (box ? "" : " disabled") + '> Opened</label>' +
        '</div>'
      );
    }).join("");
  }

  /* ---------------- teams ---------------- */

  function teamEditorHtml(team, index) {
    const value = (key) => esc(team[key] == null ? "" : team[key]);
    return (
      '<article class="team-editor" data-team-id="' + esc(team.id) + '">' +
        '<div class="team-editor-head">' +
          '<span class="team-editor-index">' + pad2(index + 1) + '</span>' +
          '<span class="team-editor-name">' + esc(team.name) + '</span>' +
          '<div class="head-actions">' +
            '<button class="btn small" type="button" data-move-team="-1" aria-label="Move team up"' + (index === 0 ? " disabled" : "") + '>↑</button>' +
            '<button class="btn small" type="button" data-move-team="1" aria-label="Move team down"' + (index === data.teams.length - 1 ? " disabled" : "") + '>↓</button>' +
            '<button class="btn small danger" type="button" data-delete-team>Remove</button>' +
          '</div>' +
        '</div>' +
        '<div class="team-editor-grid">' +
          '<div class="field"><label>Team name</label>' +
            '<input data-team-field="name" value="' + value("name") + '" placeholder="Team name"></div>' +
          '<div class="field"><label>Code</label>' +
            '<input data-team-field="short" maxlength="4" value="' + value("short") + '" placeholder="T01"></div>' +
          '<div class="field"><label>Colour</label>' +
            '<input data-team-field="color" type="color" value="' + esc(team.color) + '"></div>' +
        '</div>' +
        '<div class="team-editor-grid three">' +
          '<div class="field"><label>Establishment</label>' +
            '<input data-team-field="establishment" list="establishmentNames" value="' + value("establishment") + '" placeholder="Hospital"></div>' +
          '<div class="field"><label>Current asset</label>' +
            '<input data-team-field="asset" type="number" min="0" step="1000" value="' + value("asset") + '"></div>' +
          '<div class="field"><label>Prev. rank</label>' +
            '<input data-team-field="prevRank" type="number" min="1" step="1" value="' + value("prevRank") + '" placeholder="—"></div>' +
        '</div>' +
        '<div class="field" style="margin-top:8px;">' +
          '<label>Round note <em>optional</em></label>' +
          '<input data-team-field="note" value="' + value("note") + '" placeholder="R3 · New Medical Technology +15%">' +
        '</div>' +
      '</article>'
    );
  }

  function renderTeams() {
    if (!data.teams.length) {
      teamHost.innerHTML = '<p class="admin-help">No teams yet. Add the first one below.</p>';
      return;
    }
    teamHost.innerHTML = data.teams.map(teamEditorHtml).join("");
  }

  /* ---------------- helpers ---------------- */

  function refreshJson() {
    if (jsonBox) jsonBox.value = JSON.stringify(data, null, 2);
  }

  function isJsonOpen() {
    const details = jsonBox && jsonBox.closest("details");
    return Boolean(details && details.open);
  }

  function sizePreview() {
    if (!previewFrame || !previewFrame.parentElement) return;
    const shell = previewFrame.parentElement;
    if (!shell.clientWidth) return;
    const scale = Math.max(.1, shell.clientWidth / 1280);
    previewFrame.style.setProperty("--preview-scale", String(scale));
    previewFrame.style.transform = "scale(" + scale + ")";
  }

  function renderAll() {
    renderLiveControls();
    renderEvent();
    renderRules();
    renderRounds();
    renderBoxes();
    renderTeams();
    renderLabels();
    updatePreviewStamp();
    themeLabel();
    refreshJson();
    sizePreview();
  }

  function markSaved() {
    const time = previewTime();
    setStatus("Saved at " + time + ".", false);
    updatePreviewStamp();
  }

  function saveNow({ quiet = false } = {}) {
    clearTimeout(saveTimer);
    saveTimer = null;
    data = L.save(data);
    markSaved();
    renderEstablishmentList();
    if (!isJsonOpen()) refreshJson();
    if (!quiet) toast("Show saved.");
  }

  function scheduleSave() {
    setStatus("Saving…", false);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveNow({ quiet: true }), 450);
  }

  function focusLast(host) {
    requestAnimationFrame(() => {
      const cards = host.querySelectorAll(".sub-editor, .team-editor");
      const last = cards[cards.length - 1];
      const input = last && last.querySelector("input, textarea");
      if (input) {
        input.focus();
        if (input.select) input.select();
      }
    });
  }

  /* ---------------- field input ---------------- */

  function onEventField(field) {
    const key = field.dataset.event;
    if (field.type === "checkbox") data.event[key] = field.checked;
    else if (key === "fontScale") {
      data.event[key] = Number(field.value) || 1;
      const scaleOut = $("fontScaleVal");
      if (scaleOut) scaleOut.textContent = Math.round(data.event[key] * 100) + "%";
    } else data.event[key] = field.value;

    if (key === "accent") applyAccent();
    if (key === "theme") {
      L.applyTheme(data.event.theme, { persist: true });
      themeLabel();
    }
    if (key === "fest" || key === "edition") syncIdentity();
    scheduleSave();
  }

  function onLotInput(input) {
    const card = input.closest("[data-lot-id]");
    const item = card && data.rules.items.find((entry) => entry.id === card.dataset.lotId);
    if (!item) return;
    const field = input.dataset.lotField;

    if (field === "price") item.price = Math.max(0, Math.round(Number(input.value) || 0));
    else if (field === "name") {
      item.name = input.value;
      const title = card.querySelector("[data-lot-title]");
      if (title) title.textContent = input.value.trim() || "Unnamed lot";
      renderEstablishmentList();
    } else item.rule = input.value;
    scheduleSave();
  }

  function onRuleInput(input) {
    const card = input.closest("[data-rule-id]");
    const rule = card && data.rules.general.find((entry) => entry.id === card.dataset.ruleId);
    if (!rule) return;
    rule.text = input.value;
    scheduleSave();
  }

  function onRoundInput(input) {
    const card = input.closest("[data-round-id]");
    const round = card && data.rounds.find((entry) => entry.id === card.dataset.roundId);
    if (!round) return;
    const field = input.dataset.roundField;

    if (field === "purchaseMinutes") round.purchaseMinutes = Math.max(0, Math.round(Number(input.value) || 0));
    else if (field === "swapMinutes") round.swapMinutes = Math.max(0, Math.round(Number(input.value) || 0));
    else round[field] = input.value;

    if (field === "title") {
      const title = card.querySelector("[data-round-title]");
      if (title) title.textContent = input.value.trim() || "Untitled round";
    }
    scheduleSave();
  }

  function onCrisisInput(input) {
    const card = input.closest("[data-crisis-id]");
    const round = card && data.rounds.find((entry) =>
      entry.crises.some((crisis) => crisis.id === card.dataset.crisisId)
    );
    const crisis = round && round.crises.find((entry) => entry.id === card.dataset.crisisId);
    if (!crisis) return;
    const field = input.dataset.crisisField;

    if (field === "impact") crisis.impact = Math.max(-100, Math.min(500, Math.round(Number(input.value) || 0)));
    else crisis[field] = input.value;
    scheduleSave();
  }

  function onBoxInput(input) {
    const card = input.closest("[data-box-id]");
    const box = card && data.boxes.find((entry) => entry.id === card.dataset.boxId);
    if (!box) return;
    const field = input.dataset.boxField;

    if (field === "impact") box.impact = Math.max(-100, Math.min(1000, Math.round(Number(input.value) || 0)));
    else if (field === "factor") {
      const raw = input.value.trim();
      const factor = Number(raw);
      box.factor = raw === "" || !Number.isFinite(factor) || factor <= 0 ? null : factor;
    } else box[field] = input.value;

    if (field === "number" || field === "title") {
      const title = card.querySelector("[data-box-title]");
      if (title) title.textContent = "Box " + (box.number || "—") + " · " + (box.title || "Untitled box");
      renderAssignments();
    }
    scheduleSave();
  }

  function onTeamInput(input) {
    const card = input.closest("[data-team-id]");
    const team = card && data.teams.find((entry) => entry.id === card.dataset.teamId);
    if (!team) return;
    const field = input.dataset.teamField;

    if (field === "asset") team.asset = Math.max(0, Math.round(Number(input.value) || 0));
    else if (field === "prevRank") team.prevRank = input.value === "" ? null : Math.max(1, Math.round(Number(input.value) || 0));
    else if (field === "short") {
      team.short = input.value.toUpperCase().slice(0, 4);
      if (input.value !== team.short) input.value = team.short;
    } else if (field === "color") team.color = input.value;
    else team[field] = input.value;

    if (field === "name") {
      const heading = card.querySelector(".team-editor-name");
      if (heading) heading.textContent = input.value.trim() || "Unnamed team";
      const row = assignmentHost.querySelector('[data-assign-team="' + team.id + '"] [data-assign-name]');
      if (row) row.textContent = input.value.trim() || "Unnamed team";
    }
    renderLiveControls();
    scheduleSave();
  }

  function onLabelInput(input) {
    data.labels[input.dataset.labelField] = input.value;
    if (input.dataset.labelField === "themeLight" || input.dataset.labelField === "themeDark") themeLabel();
    scheduleSave();
  }

  function onInput(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const eventField = target.closest("[data-event]");
    if (eventField) { onEventField(eventField); return; }

    const rulesField = target.closest("[data-rules]");
    if (rulesField) {
      data.rules[rulesField.dataset.rules] = rulesField.value;
      scheduleSave();
      return;
    }

    const labelField = target.closest("[data-label-field]");
    if (labelField) { onLabelInput(labelField); return; }

    const lotField = target.closest("[data-lot-field]");
    if (lotField) { onLotInput(lotField); return; }

    const ruleField = target.closest("[data-rule-field]");
    if (ruleField) { onRuleInput(ruleField); return; }

    const roundField = target.closest("[data-round-field]");
    if (roundField) { onRoundInput(roundField); return; }

    const crisisField = target.closest("[data-crisis-field]");
    if (crisisField) { onCrisisInput(crisisField); return; }

    const boxField = target.closest("[data-box-field]");
    if (boxField) { onBoxInput(boxField); return; }

    const teamField = target.closest("[data-team-field]");
    if (teamField) { onTeamInput(teamField); return; }

    const assignBox = target.closest("[data-assign-box]");
    if (assignBox) {
      const row = assignBox.closest("[data-assign-team]");
      if (row) {
        data.boxAssignments[row.dataset.assignTeam] = assignBox.value;
        scheduleSave();
      }
      return;
    }

    const assignReveal = target.closest("[data-assign-reveal]");
    if (assignReveal) {
      const row = assignReveal.closest("[data-assign-team]");
      if (row) {
        if (assignReveal.checked) data.revealed[row.dataset.assignTeam] = true;
        else delete data.revealed[row.dataset.assignTeam];
        scheduleSave();
      }
    }
  }

  /* ---------------- structural actions ---------------- */

  function addRuleItem() {
    data.rules.items.push({ id: uid("lot"), name: "New lot", price: 1000000, rule: "" });
    renderRules();
    renderLiveControls();
    saveNow({ quiet: true });
    focusLast(ruleItemsHost);
    toast("Lot added.");
  }

  function deleteRuleItem(id) {
    const item = data.rules.items.find((entry) => entry.id === id);
    if (!item) return;
    if (!confirm("Remove the lot “" + item.name + "”?")) return;
    data.rules.items = data.rules.items.filter((entry) => entry.id !== id);
    renderRules();
    renderLiveControls();
    saveNow({ quiet: true });
    toast("Lot removed.");
  }

  function addGeneralRule() {
    data.rules.general.push({ id: uid("rule"), text: "New room rule." });
    renderRules();
    saveNow({ quiet: true });
    focusLast(generalRulesHost);
    toast("Room rule added.");
  }

  function deleteGeneralRule(id) {
    const rule = data.rules.general.find((entry) => entry.id === id);
    if (!rule) return;
    if (!confirm("Remove this room rule?\n\n" + rule.text)) return;
    data.rules.general = data.rules.general.filter((entry) => entry.id !== id);
    renderRules();
    saveNow({ quiet: true });
    toast("Room rule removed.");
  }

  function addRound() {
    const n = data.rounds.length + 1;
    data.rounds.push({
      id: uid("r"),
      number: n,
      kicker: "Round " + pad2(n),
      title: "Round " + pad2(n),
      description: "Purchase window, swap window, then the round crisis.",
      purchaseMinutes: 4,
      swapMinutes: 2,
      crisisIntro: "The market reacts.",
      crises: []
    });
    saveNow({ quiet: true });
    renderRounds();
    renderLiveControls();
    focusLast(roundHost);
    toast("Round " + pad2(n) + " added.");
  }

  function deleteRound(id) {
    const round = data.rounds.find((entry) => entry.id === id);
    if (!round) return;
    if (!confirm("Remove Round " + pad2(round.number) + " · " + round.title + "?")) return;
    data.rounds = data.rounds.filter((entry) => entry.id !== id);
    saveNow({ quiet: true });
    renderRounds();
    renderLiveControls();
    toast("Round removed.");
  }

  function moveRound(id, dir) {
    const idx = data.rounds.findIndex((entry) => entry.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= data.rounds.length) return;
    const [item] = data.rounds.splice(idx, 1);
    data.rounds.splice(target, 0, item);
    saveNow({ quiet: true });
    renderRounds();
    renderLiveControls();
    toast("Round order updated.");
  }

  function addCrisis(roundId) {
    const round = data.rounds.find((entry) => entry.id === roundId);
    if (!round) return;
    round.crises.push({ id: uid("crisis"), establishment: "", title: "New card", impact: -10, kind: "crisis" });
    renderRounds();
    renderLiveControls();
    saveNow({ quiet: true });
    toast("Card added.");
  }

  function deleteCrisis(roundId, crisisId) {
    const round = data.rounds.find((entry) => entry.id === roundId);
    if (!round) return;
    const crisis = round.crises.find((entry) => entry.id === crisisId);
    if (!crisis) return;
    if (!confirm("Remove the card “" + crisis.title + "”?")) return;
    round.crises = round.crises.filter((entry) => entry.id !== crisisId);
    renderRounds();
    renderLiveControls();
    saveNow({ quiet: true });
    toast("Card removed.");
  }

  function applyCrises(roundId) {
    const round = data.rounds.find((entry) => entry.id === roundId);
    if (!round) return;
    const snap = L.clone(data);
    const res = L.applyCrisesForRound(data, roundId);
    if (!res.appliedCount) {
      toast("No teams own those establishments yet.", true);
      return;
    }
    lastCrisisSnapshot = snap;
    data = res.data;
    saveNow({ quiet: true });
    renderAll();
    toast("Applied R" + pad2(round.number) + " to " + res.details.join(", "));
  }

  function undoCrises() {
    if (!lastCrisisSnapshot) return;
    data = lastCrisisSnapshot;
    lastCrisisSnapshot = null;
    saveNow({ quiet: true });
    renderAll();
    toast("Undid last round crisis application.");
  }

  function addBox() {
    const number = pad2(data.boxes.length + 1);
    data.boxes.push({
      id: uid("box"),
      number,
      title: "Mystery Box " + number,
      impact: 10,
      factor: null,
      kind: "hike",
      note: ""
    });
    renderBoxes();
    saveNow({ quiet: true });
    const cards = boxHost.querySelectorAll("[data-box-id]");
    const last = cards[cards.length - 1];
    const input = last && last.querySelector('[data-box-field="title"]');
    if (input) { input.focus(); input.select(); }
    toast("Box added.");
  }

  function deleteBox(id) {
    const box = data.boxes.find((entry) => entry.id === id);
    if (!box) return;
    if (!confirm("Remove Box " + box.number + " · " + box.title + "?")) return;
    data.boxes = data.boxes.filter((entry) => entry.id !== id);
    saveNow({ quiet: true });
    renderBoxes();
    toast("Box removed.");
  }

  function shuffleBoxes() {
    if (!data.teams.length || !data.boxes.length) {
      toast("Add teams and boxes first.", true);
      return;
    }
    data = L.shuffleBoxAssignments(data);
    saveNow({ quiet: true });
    renderAssignments();
    toast("Mystery boxes shuffled across teams.");
  }

  function addTeam() {
    const index = data.teams.length;
    const id = uid("t");
    const name = "Team " + pad2(index + 1);
    const used = new Set(Object.keys(data.boxAssignments).map((teamId) => data.boxAssignments[teamId]));
    const freeBox = data.boxes.find((box) => !used.has(box.id)) || data.boxes[index] || null;

    data.teams.push({
      id,
      name,
      short: L.initials(name).slice(0, 4),
      establishment: "",
      asset: 1000000,
      prevRank: null,
      color: L.PALETTE[index % L.PALETTE.length],
      note: ""
    });
    if (freeBox) data.boxAssignments[id] = freeBox.id;

    saveNow({ quiet: true });
    renderTeams();
    renderAssignments();
    renderLiveControls();
    focusLast(teamHost);
    toast("Team added.");
  }

  function deleteTeam(id) {
    const team = data.teams.find((entry) => entry.id === id);
    if (!team) return;
    if (!confirm("Remove " + team.name + " from the show?")) return;
    data.teams = data.teams.filter((entry) => entry.id !== id);
    saveNow({ quiet: true });
    renderTeams();
    renderAssignments();
    renderLiveControls();
    toast("Team removed.");
  }

  function moveTeam(id, dir) {
    const idx = data.teams.findIndex((entry) => entry.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= data.teams.length) return;
    const [item] = data.teams.splice(idx, 1);
    data.teams.splice(target, 0, item);
    saveNow({ quiet: true });
    renderTeams();
    renderAssignments();
    renderLiveControls();
    toast("Team order updated.");
  }

  function syncPreviousRanks() {
    if (!confirm("Set every team’s previous rank to its current rank? This clears all movement arrows.")) return;
    L.ranking(data).forEach((team) => {
      const match = data.teams.find((entry) => entry.id === team.id);
      if (match) match.prevRank = team.rank;
    });
    renderTeams();
    saveNow({ quiet: true });
    toast("Movement reset to flat.");
  }

  function clearReveals() {
    if (!Object.keys(data.revealed).length) {
      toast("No boxes are open.");
      return;
    }
    if (!confirm("Seal every opened box again?")) return;
    data.revealed = {};
    saveNow({ quiet: true });
    renderAssignments();
    toast("All boxes sealed again.");
  }

  /* ---------------- data tools ---------------- */

  function download(filename, content) {
    const blob = new Blob([content], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }

  function exportJson() {
    download("la-heista-show.json", JSON.stringify(data, null, 2));
    toast("Show JSON downloaded.");
  }

  function importJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || (!parsed.event && !Array.isArray(parsed.teams))) throw new Error("bad show shape");
        data = L.normalize(parsed);
        L.applyTheme(data.event.theme, { persist: true });
        renderAll();
        saveNow({ quiet: true });
        themeLabel();
        toast("Show imported.");
      } catch (error) {
        toast("That file is not a valid show backup.", true);
      }
    };
    reader.readAsText(file);
  }

  function applyJson() {
    try {
      const parsed = JSON.parse(jsonBox.value);
      if (!parsed || (!parsed.event && !Array.isArray(parsed.teams))) throw new Error("bad show shape");
      data = L.normalize(parsed);
      L.applyTheme(data.event.theme, { persist: true });
      renderAll();
      saveNow({ quiet: true });
      themeLabel();
      toast("Raw JSON applied.");
    } catch (error) {
      toast("Could not parse that JSON. Nothing changed.", true);
      jsonBox.focus();
    }
  }

  function resetBoard() {
    if (!confirm("Reset the whole show to the sample? Every edit and every opened box will be cleared.")) return;
    data = L.reset();
    L.applyTheme(data.event.theme, { persist: true });
    renderAll();
    saveNow({ quiet: true });
    themeLabel();
    toast("Sample show restored.");
  }

  /* ---------------- events ---------------- */

  form.addEventListener("input", onInput);

  form.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    if (button.matches("[data-delete-lot]")) {
      const card = button.closest("[data-lot-id]");
      if (card) deleteRuleItem(card.dataset.lotId);
      return;
    }
    if (button.matches("[data-delete-rule]")) {
      const card = button.closest("[data-rule-id]");
      if (card) deleteGeneralRule(card.dataset.ruleId);
      return;
    }
    if (button.matches("[data-move-round]")) {
      const card = button.closest("[data-round-id]");
      if (card) moveRound(card.dataset.roundId, Number(button.dataset.moveRound));
      return;
    }
    if (button.matches("[data-delete-round]")) {
      const card = button.closest("[data-round-id]");
      if (card) deleteRound(card.dataset.roundId);
      return;
    }
    if (button.matches("[data-add-crisis]")) {
      const card = button.closest("[data-round-id]");
      if (card) addCrisis(card.dataset.roundId);
      return;
    }
    if (button.matches("[data-delete-crisis]")) {
      const card = button.closest("[data-round-id]");
      const crisis = button.closest("[data-crisis-id]");
      if (card && crisis) deleteCrisis(card.dataset.roundId, crisis.dataset.crisisId);
      return;
    }
    if (button.matches("[data-apply-round-crises]")) {
      applyCrises(button.dataset.applyRoundCrises);
      return;
    }
    if (button.matches("[data-delete-box]")) {
      const card = button.closest("[data-box-id]");
      if (card) deleteBox(card.dataset.boxId);
      return;
    }
    if (button.matches("[data-move-team]")) {
      const card = button.closest("[data-team-id]");
      if (card) moveTeam(card.dataset.teamId, Number(button.dataset.moveTeam));
      return;
    }
    if (button.matches("[data-delete-team]")) {
      const card = button.closest("[data-team-id]");
      if (card) deleteTeam(card.dataset.teamId);
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveNow();
  });

  // Live tab quick controls
  document.addEventListener("click", (event) => {
    const remoteSceneBtn = event.target.closest("[data-remote-scene]");
    if (remoteSceneBtn) {
      const cmd = { scene: remoteSceneBtn.dataset.remoteScene };
      if (remoteSceneBtn.dataset.remoteRound !== undefined) cmd.round = Number(remoteSceneBtn.dataset.remoteRound);
      if (remoteSceneBtn.dataset.remotePhase) cmd.phase = remoteSceneBtn.dataset.remotePhase;
      L.sendCommand(cmd);
      if (previewFrame) previewFrame.src = "index.html?preview=" + Date.now() + "#" + cmd.scene + (cmd.round !== undefined ? "-" + (cmd.round + 1) : "");
      toast("Projector → " + remoteSceneBtn.textContent.trim());
      return;
    }

    const remotePhaseBtn = event.target.closest("[data-remote-phase-only]");
    if (remotePhaseBtn) {
      L.sendCommand({ phase: remotePhaseBtn.dataset.remotePhaseOnly });
      toast("Phase → " + remotePhaseBtn.textContent.trim());
      return;
    }

    const remoteTimerBtn = event.target.closest("[data-remote-timer]");
    if (remoteTimerBtn) {
      L.sendCommand({ timer: remoteTimerBtn.dataset.remoteTimer });
      toast("Timer: " + remoteTimerBtn.dataset.remoteTimer);
      return;
    }

    const remoteActionBtn = event.target.closest("[data-remote-action]");
    if (remoteActionBtn) {
      const act = remoteActionBtn.dataset.remoteAction;
      if (act === "replay") {
        data.revealed = {};
        saveNow({ quiet: true });
        renderAssignments();
      } else if (act === "revealAll") {
        data.teams.forEach((t) => { if (L.boxForTeam(data, t.id)) data.revealed[t.id] = true; });
        saveNow({ quiet: true });
        renderAssignments();
      }
      L.sendCommand({ action: act });
      toast("Sent: " + remoteActionBtn.textContent.trim());
      return;
    }

    const deltaBtn = event.target.closest("[data-delta]");
    if (deltaBtn) {
      const row = deltaBtn.closest("[data-quick-team]");
      const team = row && data.teams.find((t) => t.id === row.dataset.quickTeam);
      if (!team) return;
      const delta = Number(deltaBtn.dataset.delta) || 0;
      team.asset = Math.max(0, Math.round(team.asset + delta));
      saveNow({ quiet: true });
      renderTeams();
      renderLiveControls();
      toast(team.name + " → " + L.fmtMoney(team.asset, data));
      return;
    }

    const pctBtn = event.target.closest("[data-pct]");
    if (pctBtn) {
      const row = pctBtn.closest("[data-quick-team]");
      const team = row && data.teams.find((t) => t.id === row.dataset.quickTeam);
      if (!team) return;
      const pct = Number(pctBtn.dataset.pct) || 0;
      team.asset = Math.max(0, Math.round(team.asset * (1 + pct / 100)));
      saveNow({ quiet: true });
      renderTeams();
      renderLiveControls();
      toast(team.name + " (" + (pct > 0 ? "+" : "") + pct + "%) → " + L.fmtMoney(team.asset, data));
      return;
    }

    const applyCrisisBtn = event.target.closest("[data-apply-round-crises]");
    if (applyCrisisBtn && !applyCrisisBtn.closest("#eventForm")) {
      applyCrises(applyCrisisBtn.dataset.applyRoundCrises);
      return;
    }
  });

  document.addEventListener("change", (event) => {
    const sel = event.target.closest("[data-quick-est]");
    if (!sel) return;
    const row = sel.closest("[data-quick-team]");
    const team = row && data.teams.find((t) => t.id === row.dataset.quickTeam);
    if (!team) return;
    team.establishment = sel.value;
    saveNow({ quiet: true });
    renderTeams();
    toast(team.name + " → " + (team.establishment || "No establishment"));
  });

  if ($("undoCrisisBtn")) $("undoCrisisBtn").addEventListener("click", undoCrises);
  if ($("clearPaperBtn")) $("clearPaperBtn").addEventListener("click", () => {
    data.event.paperColor = "";
    saveNow({ quiet: true });
    renderEvent();
    toast("Paper colour reset.");
  });
  if ($("clearInkBtn")) $("clearInkBtn").addEventListener("click", () => {
    data.event.inkColor = "";
    saveNow({ quiet: true });
    renderEvent();
    toast("Ink colour reset.");
  });

  $("addRuleItemBtn").addEventListener("click", addRuleItem);
  $("addGeneralRuleBtn").addEventListener("click", addGeneralRule);
  if ($("addRoundBtn")) $("addRoundBtn").addEventListener("click", addRound);
  $("addBoxBtn").addEventListener("click", addBox);
  if ($("shuffleBoxesBtn")) $("shuffleBoxesBtn").addEventListener("click", shuffleBoxes);
  $("addTeamBtn").addEventListener("click", addTeam);
  $("sortPrevBtn").addEventListener("click", syncPreviousRanks);
  $("clearRevealsBtn").addEventListener("click", clearReveals);
  $("exportBtn").addEventListener("click", exportJson);
  $("importBtn").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", (event) => {
    importJson(event.target.files[0]);
    event.target.value = "";
  });
  $("resetBtn").addEventListener("click", resetBoard);
  $("refreshJsonBtn").addEventListener("click", () => {
    refreshJson();
    toast("JSON refreshed from the form.");
  });
  $("applyJsonBtn").addEventListener("click", applyJson);

  themeBtn.addEventListener("click", () => {
    const next = L.toggleTheme();
    themeLabel();
    L.sendCommand({ theme: next });
  });

  if (previewScene) {
    previewScene.addEventListener("change", () => {
      previewFrame.src = "index.html?preview=" + Date.now() + "#" + previewScene.value;
    });
  }

  // Preview bottom sheet open/close
  const previewSheet = $("previewSheet");
  const openPreview = () => {
    if (!previewSheet) return;
    previewSheet.hidden = false;
    requestAnimationFrame(sizePreview);
  };
  const closePreview = () => {
    if (!previewSheet) return;
    previewSheet.hidden = true;
  };
  if ($("openPreviewBtn")) $("openPreviewBtn").addEventListener("click", openPreview);
  if ($("openPreviewBtn2")) $("openPreviewBtn2").addEventListener("click", openPreview);
  if ($("closePreviewBtn")) $("closePreviewBtn").addEventListener("click", closePreview);
  if (previewSheet) {
    previewSheet.addEventListener("click", (e) => {
      if (e.target === previewSheet) closePreview();
    });
  }

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      saveNow();
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === L.THEME_KEY) {
      L.applyTheme(event.newValue === "dark" ? "dark" : "light");
      themeLabel();
      return;
    }
    if (event.key !== L.STORAGE_KEY) return;

    const fresh = L.load();
    if (fresh.updatedAt === data.updatedAt) return;

    data = fresh;
    renderAll();
  });

  window.addEventListener("pagehide", () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
      L.save(data);
    }
  });

  window.addEventListener("resize", sizePreview);
  if (window.ResizeObserver && previewFrame && previewFrame.parentElement) {
    new ResizeObserver(sizePreview).observe(previewFrame.parentElement);
  }

  // Global hook for the OpenRouter AI chatbot
  window.LH_ADMIN_REFRESH = () => {
    data = L.load();
    renderAll();
  };

  /* ---------------- boot ---------------- */

  L.applyTheme(L.themeFor(data));
  renderAll();
  setStatus(data.updatedAt ? "Loaded saved show." : "Ready. Changes save automatically.");
})();
