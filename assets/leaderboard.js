(() => {
  "use strict";

  const L = window.LH_LIVE;
  const boardPage = document.getElementById("boardPage");
  const list = document.getElementById("leaderboard");
  const themeBtn = document.getElementById("themeBtn");
  const clockEl = document.getElementById("clock");
  let data = L.load();

  const text = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value == null ? "" : String(value);
  };

  function renderThemeButton() {
    const dark = document.documentElement.dataset.theme === "dark";
    const label = themeBtn.querySelector("[data-theme-label]");
    if (label) label.textContent = dark ? "Light" : "Dark";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    themeBtn.title = dark ? "Switch to light mode" : "Switch to dark mode";
  }

  function renderRows() {
    const ranking = L.ranking(data);
    if (!ranking.length) {
      list.innerHTML =
        '<li class="board-empty">' +
          '<b>No teams on the board</b>' +
          '<p>' + L.esc(data.event.emptyText) + '</p>' +
        '</li>';
      return;
    }

    list.innerHTML = ranking.map((team, index) => {
      const move = L.movement(team, team.rank);
      const leader = team.rank === 1;
      const label = leader ? data.event.leaderLabel : data.event.rankLabel;
      const note = data.event.showNotes && team.note
        ? '<span class="team-note">' + L.esc(team.note) + '</span>'
        : "";
      const establishment = team.establishment || "—";
      return (
        '<li class="board-row' + (leader ? " is-leader" : "") + '"' +
          ' data-rank="' + L.esc(String(team.rank).padStart(2, "0")) + '"' +
          ' style="--team-color:' + L.esc(team.color) + ';--i:' + index + '">' +
          '<span class="rank-block">' +
            '<span class="row-label">' + L.esc(label) + '</span>' +
            '<span class="rank-number">' + String(team.rank).padStart(2, "0") + '</span>' +
          '</span>' +
          '<span class="team-block">' +
            '<span class="team-topline">' +
              '<span class="team-dot" aria-hidden="true"></span>' +
              '<span class="team-name">' + L.esc(team.name) + '</span>' +
              '<span class="team-code">' + L.esc(team.short) + '</span>' +
            '</span>' +
            note +
          '</span>' +
          '<span class="establishment-block">' +
            '<span class="row-label">' + L.esc(data.event.establishmentLabel) + '</span>' +
            '<span class="establishment">' + L.esc(establishment) + '</span>' +
          '</span>' +
          '<span class="movement-block">' +
            '<span class="movement ' + move.direction + '" title="Previous rank ' + (team.prevRank || "—") + '">' + move.label + '</span>' +
          '</span>' +
          '<span class="asset-block">' +
            '<span class="row-label">' + L.esc(data.event.assetLabel) + '</span>' +
            '<strong class="asset-value">' + L.fmtMoney(team.asset, data) + '</strong>' +
          '</span>' +
        '</li>'
      );
    }).join("");
  }

  function render() {
    data = L.load();
    const event = data.event;

    L.applyTheme(L.themeFor(data));
    renderThemeButton();

    document.documentElement.style.setProperty("--accent", event.accent);
    document.title = (event.fest + " " + event.edition + " — " + event.boardTitle).trim();

    text("metaDate", event.date);
    text("metaVenue", event.venue);
    text("metaStrap", event.strapline);
    text("brandName", event.fest);
    text("brandEdition", event.edition);
    text("tagline", event.tagline);
    text("liveLabel", event.liveLabel);
    text("boardIndex", event.boardIndex);
    text("boardTitle", event.boardTitle);
    text("boardNote", event.boardNote);
    text("footerNote", event.footerNote);
    text("footerRight", event.footerRight);

    const updated = document.getElementById("updatedLabel");
    if (updated) {
      updated.hidden = !event.showUpdated;
      updated.textContent = event.showUpdated
        ? (event.updatedLabel + " " + (L.fmtUpdated(data.updatedAt) || "—"))
        : "";
    }

    boardPage.classList.toggle("hide-movement", !event.showMovement);
    boardPage.classList.toggle("hide-establishment", !event.showEstablishment);
    boardPage.classList.toggle("hide-notes", !event.showNotes);
    boardPage.classList.toggle("hide-updated", !event.showUpdated);

    renderRows();
  }

  function tickClock() {
    if (clockEl) clockEl.textContent = L.fmtClock();
  }

  themeBtn.addEventListener("click", () => {
    L.toggleTheme();
    renderThemeButton();
  });

  window.addEventListener("storage", (event) => {
    if (event.key === L.STORAGE_KEY) render();
    if (event.key === L.THEME_KEY) {
      L.applyTheme(event.newValue === "dark" ? "dark" : "light");
      renderThemeButton();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) render();
  });

  tickClock();
  setInterval(tickClock, 1000);
  setInterval(() => {
    const stored = L.load();
    if (stored.updatedAt !== data.updatedAt) render();
  }, 2000);

  render();
})();
