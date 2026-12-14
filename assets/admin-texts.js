/* La Heista control room — "Text" tab.
   Lists every editable word on the scoreboard page (found by reading its data-t tags)
   and saves overrides through LH_TEXTS. Stage-page words live under Show. */
(function () {
  "use strict";
  const T = window.LH_TEXTS;
  const host = document.getElementById("textEditorHost");
  if (!T || !host) return;

  const searchEl = document.getElementById("textSearch");
  const statusEl = document.getElementById("textStatus");
  let items = [];
  let overrides = T.load();
  let saveTimer = null;

  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function flash(message) {
    if (!statusEl) return;
    statusEl.textContent = message;
    clearTimeout(flash.t);
    flash.t = setTimeout(() => { statusEl.textContent = ""; }, 2200);
  }

  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      flash(T.save(overrides) ? "Saved — open pages update live." : "Could not save in this browser.");
    }, 250);
  }

  async function discover() {
    const found = [];
    let failed = false;
    try {
      const res = await fetch("scoreboard/index.html", { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const doc = new DOMParser().parseFromString(await res.text(), "text/html");
      doc.querySelectorAll("[data-t]").forEach((el) => {
        found.push({
          key: el.dataset.t,
          group: "Scoreboard · " + (el.dataset.tg || "Other"),
          label: el.dataset.tl || el.dataset.t,
          def: el.textContent.replace(/\s+/g, " ").trim(),
          ev: el.dataset.ev || ""
        });
      });
    } catch (error) {
      failed = true;
    }
    T.EXTRA.forEach((x) => found.push({ key: x.key, group: x.group, label: x.label, def: x.def, ev: "" }));
    items = found;
    render(failed);
  }

  function render(failed) {
    const groups = [];
    const index = {};
    items.forEach((item) => {
      if (!(item.group in index)) { index[item.group] = groups.length; groups.push({ name: item.group, rows: [] }); }
      groups[index[item.group]].rows.push(item);
    });

    let html = failed
      ? '<p class="admin-help">Could not read the scoreboard page here (this happens when the control room is opened as a file). Open it from the website address and this list fills in. Only the always-available words are shown.</p>'
      : "";

    html += groups.map((g) =>
      '<details class="advanced text-group" open data-group>' +
        "<summary>" + esc(g.name) + " <span class=\"text-count\">" + g.rows.length + "</span></summary>" +
        '<div class="label-editors">' +
        g.rows.map((r) => {
          const value = Object.prototype.hasOwnProperty.call(overrides, r.key) ? overrides[r.key] : "";
          const ph = r.ev ? r.def + " — follows Show › " + r.label + " unless set here" : r.def;
          const long = r.def.length > 60;
          const field = long
            ? '<textarea rows="2" data-text-key="' + esc(r.key) + '" placeholder="' + esc(ph) + '">' + esc(value) + "</textarea>"
            : '<input data-text-key="' + esc(r.key) + '" value="' + esc(value) + '" placeholder="' + esc(ph) + '">';
          return '<div class="field text-row" data-search="' + esc((r.label + " " + r.def + " " + r.key).toLowerCase()) + '">' +
            "<label>" + esc(r.label) + "</label>" + field + "</div>";
        }).join("") +
        "</div></details>"
    ).join("");

    host.innerHTML = html || '<p class="admin-help">Nothing to edit yet.</p>';
    applyFilter();
  }

  function applyFilter() {
    const q = (searchEl && searchEl.value || "").trim().toLowerCase();
    host.querySelectorAll(".text-row").forEach((row) => { row.hidden = q !== "" && row.dataset.search.indexOf(q) === -1; });
    host.querySelectorAll("[data-group]").forEach((g) => {
      const any = g.querySelector(".text-row:not([hidden])");
      g.hidden = !any;
      if (q !== "" && any) g.open = true;
    });
  }

  host.addEventListener("input", (event) => {
    const el = event.target.closest("[data-text-key]");
    if (!el) return;
    const key = el.dataset.textKey;
    if (el.value.trim() === "") delete overrides[key]; else overrides[key] = el.value;
    persist();
  });

  if (searchEl) searchEl.addEventListener("input", applyFilter);

  document.getElementById("textResetAll").addEventListener("click", () => {
    if (!Object.keys(overrides).length) { flash("Nothing to reset."); return; }
    if (!window.confirm("Reset every edited word back to its default?")) return;
    overrides = {};
    T.save(overrides);
    host.querySelectorAll("[data-text-key]").forEach((el) => { el.value = ""; });
    flash("All words reset.");
  });

  document.getElementById("textDownload").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(overrides, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "la-heista-text.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  const importFile = document.getElementById("textImportFile");
  document.getElementById("textImport").addEventListener("click", () => importFile.click());
  importFile.addEventListener("change", () => {
    const file = importFile.files[0];
    importFile.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad shape");
        overrides = {};
        Object.keys(parsed).forEach((k) => { if (String(parsed[k]).trim() !== "") overrides[k] = String(parsed[k]); });
        T.save(overrides);
        render(false);
        discover();
        flash("Text imported.");
      } catch (error) {
        flash("That file isn't a valid text backup.");
      }
    };
    reader.readAsText(file);
  });

  window.addEventListener("storage", (e) => {
    if (e.key === T.KEY) { overrides = T.load(); }
  });

  discover();
})();
