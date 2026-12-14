/* La Heista — editable site text. Shared by the stage page and the scoreboard.
   Any element with data-t="key" can be overridden from the control room's "Text" tab.
   Overrides live in localStorage under KEY and apply live across open tabs. */
window.LH_TEXTS = (() => {
  "use strict";

  const KEY = "laheista_texts_v1";
  const STAGE_KEY = "laheista_live_board_v2";

  /* Strings that are written by JavaScript (not present in the HTML), so the
     control room can still list them. { key, label, def, group } */
  const EXTRA = [
    { key: "sb.applied", group: "Scoreboard · round states", label: "State: applied", def: "Applied" },
    { key: "sb.upNext", group: "Scoreboard · round states", label: "State: up next", def: "Up next" },
    { key: "sb.queued", group: "Scoreboard · round states", label: "State: queued", def: "Queued" }
  ];

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
      return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    } catch (error) { return {}; }
  }

  function save(map) {
    try { localStorage.setItem(KEY, JSON.stringify(map)); return true; } catch (error) { return false; }
  }

  function stageEvent() {
    try {
      const data = JSON.parse(localStorage.getItem(STAGE_KEY) || "null");
      return data && data.event && typeof data.event === "object" ? data.event : null;
    } catch (error) { return null; }
  }

  /* Text for a JS-written string: override if set, otherwise the fallback. */
  function get(key, fallback) {
    const map = load();
    return Object.prototype.hasOwnProperty.call(map, key) && String(map[key]) !== "" ? String(map[key]) : fallback;
  }

  function apply(root) {
    const map = load();
    const event = stageEvent();
    (root || document).querySelectorAll("[data-t]").forEach((el) => {
      if (!("tDefault" in el.dataset)) el.dataset.tDefault = el.textContent;
      const key = el.dataset.t;
      let value = el.dataset.tDefault;
      if (Object.prototype.hasOwnProperty.call(map, key) && String(map[key]) !== "") {
        value = String(map[key]);
      } else if (el.dataset.ev && event && typeof event[el.dataset.ev] === "string" && event[el.dataset.ev].trim() !== "") {
        value = event[el.dataset.ev];
      }
      if (el.textContent !== value) el.textContent = value;
    });
  }

  function boot() {
    apply();
    window.addEventListener("storage", (e) => {
      if (e.key === KEY || e.key === STAGE_KEY) {
        apply();
        window.dispatchEvent(new CustomEvent("lh-texts-changed"));
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  return { KEY, EXTRA, load, save, get, apply };
})();
