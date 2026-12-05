// Founder Focus — popup UI.

const api = typeof browser !== "undefined" ? browser : chrome;

const $ = (id) => document.getElementById(id);

function send(msg) {
  return new Promise((resolve) => api.runtime.sendMessage(msg, resolve));
}

function fmtTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

async function render() {
  const res = await send({ type: "getSummary" });
  if (!res || !res.settings) {
    $("budgetLine").textContent = "reload the extension";
    return;
  }
  const { settings, state, focus, remaining } = res;

  const pill = $("focusPill");
  pill.textContent = focus ? "FOCUS WINDOW ACTIVE" : "outside focus window";
  pill.className = "pill" + (focus ? " on" : "");
  $("budgetLine").textContent = `${remaining} min of scroll left`;

  $("enabled").checked = !!settings.enabled;
  $("alwaysFeeds").checked = !!settings.alwaysBlockFeeds;
  $("hardMode").checked = !!settings.hardMode;
  $("budget").value = settings.dailyBudgetMinutes;

  // Policy-enforced settings are shown but not editable.
  const locked = new Set(settings._locked || []);
  const lockMap = {
    enabled: "enabled",
    alwaysBlockFeeds: "alwaysFeeds",
    hardMode: "hardMode",
    dailyBudgetMinutes: "budget",
    focusWindows: "windows"
  };
  for (const [key, elId] of Object.entries(lockMap)) {
    if (locked.has(key)) document.getElementById(elId).disabled = true;
  }
  const note = $("managedNote");
  if (note) {
    if (locked.has("hardMode")) {
      note.textContent = "Hard mode is enforced by policy and cannot be turned off here.";
      note.style.display = "block";
    } else {
      note.textContent = locked.size ? `Managed by policy: ${[...locked].join(", ")}` : "";
      note.style.display = locked.size ? "block" : "none";
    }
  }

  const used = state.minutesUsed || 0;
  const pct = Math.min(100, Math.round((used / Math.max(1, settings.dailyBudgetMinutes)) * 100));
  $("budgetBar").style.width = pct + "%";
  $("usedLabel").textContent = `${used.toFixed(0)} / ${settings.dailyBudgetMinutes} min`;
  $("blockedLabel").textContent = String(state.blockedCount || 0);

  const wrap = $("windows");
  wrap.innerHTML = "";
  (settings.focusWindows || []).forEach((w, i) => {
    const input = document.createElement("input");
    input.type = "text";
    input.value = w;
    input.dataset.index = String(i);
    wrap.appendChild(input);
  });

  const log = $("log");
  log.innerHTML = "";
  const entries = (state.log || []).slice().reverse().slice(0, 20);
  $("logCount").textContent = String((state.log || []).length);
  if (!entries.length) {
    log.innerHTML = '<div style="color:#6f6a62">No overrides yet.</div>';
  }
  for (const e of entries) {
    const div = document.createElement("div");
    div.textContent = `${fmtTime(e.at)} · ${e.surface} · "${e.reason}"`;
    log.appendChild(div);
  }
}

function currentWindows() {
  return [...document.querySelectorAll("#windows input")]
    .map((i) => i.value.trim())
    .filter((v) => /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(v));
}

$("save").addEventListener("click", async () => {
  const res = await send({ type: "getSummary" });
  const settings = {
    ...res.settings,
    enabled: $("enabled").checked,
    alwaysBlockFeeds: $("alwaysFeeds").checked,
    hardMode: $("hardMode").checked,
    dailyBudgetMinutes: Number($("budget").value) || 0,
    focusWindows: currentWindows()
  };
  await send({ type: "saveSettings", settings });
  $("saveMsg").textContent = "Saved.";
  setTimeout(() => ($("saveMsg").textContent = ""), 1500);
  render();
});

$("reset").addEventListener("click", async () => {
  await send({ type: "resetToday" });
  render();
});

$("enabled").addEventListener("change", async () => {
  const res = await send({ type: "getSummary" });
  await send({ type: "saveSettings", settings: { ...res.settings, enabled: $("enabled").checked } });
  render();
});

render();
