// Founder Focus — service worker.
// Owns persisted state, budget accounting and the override log.
// NOTE: imported as a module worker; manifest service_worker type is set below.

import { DEFAULT_SETTINGS, decide, inFocusWindow, overrideAllowed, mergeManaged } from "./rules.js";

const STORAGE_KEY = "founderFocusState";
const SETTINGS_KEY = "founderFocusSettings";

async function getManaged() {
  try {
    const got = await chrome.storage.managed.get(null);
    return got || {};
  } catch {
    return {}; // no managed storage available, or no policy deployed
  }
}

async function getUserSettings() {
  const got = await chrome.storage.local.get(SETTINGS_KEY);
  return got[SETTINGS_KEY] || {};
}

async function getSettings() {
  const [user, managed] = await Promise.all([getUserSettings(), getManaged()]);
  return mergeManaged(user, managed);
}

async function getLockedKeys() {
  const managed = await getManaged();
  return Array.isArray(managed.lockedSettings) ? managed.lockedSettings : [];
}

async function getState() {
  const got = await chrome.storage.local.get(STORAGE_KEY);
  const today = new Date().toISOString().slice(0, 10);
  const s = got[STORAGE_KEY] || {};
  return {
    day: s.day || today,
    minutesUsed: s.day === today ? s.minutesUsed || 0 : 0,
    blockedCount: s.day === today ? s.blockedCount || 0 : 0,
    blockedToday: s.day === today ? s.blockedToday || {} : {},
    overrideUntil: s.overrideUntil || 0,
    log: s.log || []
  };
}

async function setState(state) {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}

async function rollDay(state) {
  const today = new Date().toISOString().slice(0, 10);
  if (state.day !== today) {
    state.day = today;
    state.minutesUsed = 0;
    state.blockedCount = 0;
    state.blockedToday = {};
  }
  return state;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    const settings = await getSettings();
    let state = await rollDay(await getState());

    if (msg.type === "decide") {
      const decision = decide(settings, msg.url, state);
      if (decision.block) {
        state.blockedCount += 1;
        const key = decision.surface || "unknown";
        state.blockedToday[key] = (state.blockedToday[key] || 0) + 1;
        await setState(state);
      }
      sendResponse({
        ...decision,
        windows: settings.focusWindows,
        remaining: Math.max(0, (settings.dailyBudgetMinutes || 0) - state.minutesUsed),
        blockedCount: state.blockedCount,
        overrideAllowed: overrideAllowed(settings)
      });
      return;
    }

    if (msg.type === "tick") {
      state.minutesUsed += (msg.ms || 0) / 60000;
      await setState(state);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === "override") {
      // Hard mode is enforced here too, not just by hiding the button: a
      // content script or crafted message can't unlock the feed.
      if (!overrideAllowed(settings)) {
        sendResponse({ ok: false, error: "override-disabled" });
        return;
      }
      const minutes = settings.overrideCooldownMinutes || 30;
      state.overrideUntil = Date.now() + 15 * 60 * 1000; // 15 min of access
      state.log.push({
        at: new Date().toISOString(),
        reason: String(msg.reason || "").slice(0, 200),
        surface: msg.surface || "unknown",
        minutes
      });
      state.log = state.log.slice(-500);
      await setState(state);
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === "getSummary") {
      const focus = inFocusWindow(settings);
      sendResponse({
        settings,
        state,
        focus,
        remaining: Math.max(0, (settings.dailyBudgetMinutes || 0) - state.minutesUsed)
      });
      return;
    }

    if (msg.type === "saveSettings") {
      // Only persist keys policy has not locked, so the popup can never
      // overwrite an enforced value.
      const incoming = msg.settings || {};
      const locked = new Set(await getLockedKeys());
      const clean = {};
      for (const [k, v] of Object.entries(incoming)) {
        if (!locked.has(k)) clean[k] = v;
      }
      const user = await getUserSettings();
      await chrome.storage.local.set({ [SETTINGS_KEY]: { ...user, ...clean } });
      sendResponse({ ok: true, ignored: [...locked] });
      return;
    }

    if (msg.type === "resetToday") {
      state.minutesUsed = 0;
      state.blockedCount = 0;
      state.blockedToday = {};
      await setState(state);
      sendResponse({ ok: true });
      return;
    }

    sendResponse({ error: "unknown message" });
  })();
  return true; // async response
});

// Apply policy changes without a browser restart.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "managed") return;
  // No state to rebuild here: every decide() call re-reads managed settings.
  // This hook exists so a future cached layer can be invalidated.
});
chrome.alarms.create("daily-reset", { when: nextMidnight(), periodInMinutes: 60 * 24 });
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== "daily-reset") return;
  const state = await rollDay(await getState());
  await setState(state);
});

function nextMidnight() {
  const d = new Date();
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}
