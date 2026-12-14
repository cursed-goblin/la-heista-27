/* La Heista Control Room — OpenRouter AI Editor */
(() => {
  "use strict";

  const L = window.LH_LIVE;
  const DEFAULT_API_KEY = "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";
  const KEY_STORE = "laheista_openrouter_key";
  const MODEL_STORE = "laheista_openrouter_model";

  const $ = (id) => document.getElementById(id);
  const undoStack = [];
  const history = [];

  function getApiKey() {
    return (localStorage.getItem(KEY_STORE) || DEFAULT_API_KEY).trim();
  }

  function getModel() {
    const custom = $("aiCustomModel") && $("aiCustomModel").value.trim();
    if (custom) return custom;
    return ($("aiModelSelect") && $("aiModelSelect").value) || localStorage.getItem(MODEL_STORE) || "openrouter/auto";
  }

  function deepMerge(target, patch) {
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) return patch;
    const out = Array.isArray(target) ? [...target] : { ...(target || {}) };
    Object.keys(patch).forEach((k) => {
      const val = patch[k];
      if (val && typeof val === "object" && !Array.isArray(val) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], val);
      } else {
        out[k] = val;
      }
    });
    return out;
  }

  function extractJson(text) {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : text.trim();
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("AI response was not valid JSON.");
    return JSON.parse(candidate.slice(start, end + 1));
  }

  function appendMsg(role, text, { changes = [], undoIndex = -1 } = {}) {
    const host = $("aiMessages");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "ai-msg " + role;
    el.textContent = text;

    if (changes.length || undoIndex >= 0) {
      const meta = document.createElement("div");
      meta.className = "ai-msg-meta";
      if (changes.length) {
        const badge = document.createElement("span");
        badge.className = "ai-badge";
        badge.textContent = "Edited: " + changes.join(", ");
        meta.appendChild(badge);
      }
      if (undoIndex >= 0) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn small";
        btn.textContent = "↩ Undo";
        btn.addEventListener("click", () => {
          const snap = undoStack[undoIndex];
          if (!snap) return;
          L.save(snap);
          if (window.LH_ADMIN_REFRESH) window.LH_ADMIN_REFRESH();
          btn.disabled = true;
          btn.textContent = "Undone";
        });
        meta.appendChild(btn);
      }
      el.appendChild(meta);
    }

    host.appendChild(el);
    host.scrollTop = host.scrollHeight;
  }

  async function sendPrompt(promptText) {
    const text = String(promptText || "").trim();
    if (!text) return;

    const apiKey = ($("aiApiKey") && $("aiApiKey").value.trim()) || getApiKey();
    if (!apiKey) {
      appendMsg("bot", "Please enter an OpenRouter API key in AI Settings first.");
      return;
    }

    appendMsg("user", text);
    const input = $("aiInput");
    if (input) input.value = "";
    const sendBtn = $("aiSendBtn");
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = "…"; }

    const currentData = L.load();
    const systemPrompt = [
      "You are the live AI Control Room assistant for the 'La Heista' Asset Auction admin page.",
      "You have full authority to edit ANYTHING in the show state (event, labels, rules, rounds, boxes, boxAssignments, revealed, teams) and send live commands to the projector stage.",
      "ALWAYS respond with ONLY a single valid JSON object (no text outside JSON) using this exact schema:",
      "{",
      '  "reply": "Short, direct confirmation of what you changed (or answer to the admin)",',
      '  "patch": { ...optional partial object deep-merged into the show data... },',
      '  "replaceKeys": ["optional", "top-level keys to replace completely instead of merging, e.g. teams, rounds, boxes, rules, revealed, boxAssignments"],',
      '  "applyCrisesForRoundId": "optional: round id (e.g. r1) to apply that round\'s crises/hikes to matching teams\' assets",',
      '  "shuffleBoxes": false,',
      '  "theme": "optional: light or dark",',
      '  "stageCommand": { "scene": "optional: title|rules|round|mystery|standings", "round": 0, "phase": "intro|purchase|swap|crisis", "timer": "start|pause|reset", "action": "revealAll|replay" }',
      "}",
      "Important rules:",
      "- When adding, removing, or reordering array items (teams, rounds, boxes, rules.items, rules.general), provide the full updated array in patch and include its top-level key in replaceKeys.",
      "- Preserve existing id fields for items that were not deleted.",
      "- Event toggles you can control inside patch.event: fest, edition, auctionLabel, titleIndex, date, venue, strapline, tagline, currency, accent, paperColor, inkColor, fontScale (0.75-1.4), customCss, theme ('light'|'dark'), sortMode ('auto'|'manual'), showMovement, showEstablishment, showNotes, showUpdated, showRulesScene, showRulesButton, showPdfButton, showMysteryScene, requireAllBoxes, enableBeep, showClock, showFooter, showFullscreenBtn, showThemeBtn.",
      "- Current show JSON:\n" + JSON.stringify(currentData)
    ].join("\n");

    history.push({ role: "user", content: text });
    const recentHistory = history.slice(-6);

    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + apiKey,
          "HTTP-Referer": location.href,
          "X-Title": "La Heista Control Room"
        },
        body: JSON.stringify({
          model: getModel(),
          temperature: 0.2,
          messages: [{ role: "system", content: systemPrompt }, ...recentHistory]
        })
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error((payload.error && payload.error.message) || ("HTTP " + response.status));
      }

      const rawContent = payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
      if (!rawContent) throw new Error("Empty response from OpenRouter.");

      const result = extractJson(rawContent);
      history.push({ role: "assistant", content: result.reply || "Done." });

      const changedKeys = [];
      let nextData = L.clone(currentData);
      let mutated = false;

      if (result.patch && typeof result.patch === "object" && Object.keys(result.patch).length) {
        const replaceSet = new Set(Array.isArray(result.replaceKeys) ? result.replaceKeys : []);
        Object.keys(result.patch).forEach((key) => {
          changedKeys.push(key);
          if (replaceSet.has(key) || Array.isArray(result.patch[key])) {
            nextData[key] = result.patch[key];
          } else {
            nextData[key] = deepMerge(nextData[key], result.patch[key]);
          }
        });
        mutated = true;
      }

      if (result.applyCrisesForRoundId && L.applyCrisesForRound) {
        const res = L.applyCrisesForRound(nextData, result.applyCrisesForRoundId);
        nextData = res.data;
        changedKeys.push("crises(" + res.appliedCount + ")");
        mutated = true;
      }

      if (result.shuffleBoxes && L.shuffleBoxAssignments) {
        nextData = L.shuffleBoxAssignments(nextData);
        changedKeys.push("boxAssignments");
        mutated = true;
      }

      let undoIdx = -1;
      if (mutated) {
        undoIdx = undoStack.push(L.clone(currentData)) - 1;
        L.save(nextData);
        if (window.LH_ADMIN_REFRESH) window.LH_ADMIN_REFRESH();
      }

      if (result.theme === "light" || result.theme === "dark") {
        L.applyTheme(result.theme, { persist: true });
        changedKeys.push("theme");
      }

      if (result.stageCommand && typeof result.stageCommand === "object" && L.sendCommand) {
        L.sendCommand(result.stageCommand);
        changedKeys.push("projector");
      }

      appendMsg("bot", result.reply || "Updated.", { changes: changedKeys, undoIndex: undoIdx });
    } catch (err) {
      appendMsg("bot", "Error: " + (err.message || err));
    } finally {
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = "Send"; }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const keyInput = $("aiApiKey");
    if (keyInput) {
      keyInput.value = getApiKey();
      keyInput.addEventListener("change", () => localStorage.setItem(KEY_STORE, keyInput.value.trim()));
    }
    const modelSel = $("aiModelSelect");
    if (modelSel) {
      modelSel.value = localStorage.getItem(MODEL_STORE) || "openrouter/auto";
      modelSel.addEventListener("change", () => localStorage.setItem(MODEL_STORE, modelSel.value));
    }
    const sendBtn = $("aiSendBtn");
    const input = $("aiInput");
    if (sendBtn && input) {
      sendBtn.addEventListener("click", () => sendPrompt(input.value));
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          sendPrompt(input.value);
        }
      });
    }
    document.querySelectorAll("[data-ai-chip]").forEach((chip) => {
      chip.addEventListener("click", () => sendPrompt(chip.dataset.aiChip));
    });
    const clearBtn = $("aiClearBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        history.length = 0;
        if ($("aiMessages")) $("aiMessages").innerHTML = "";
        appendMsg("bot", "Chat cleared. Tell me anything to edit on the board, rounds, teams, boxes, rules, styles, or projector.");
      });
    }
    appendMsg("bot", "Ready. Tell me what to edit — teams, assets, rounds, crises, mystery boxes, rules, colors, toggles, or projector scene.");
  });
})();
