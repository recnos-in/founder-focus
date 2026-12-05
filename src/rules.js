// Founder Focus — shared defaults and rules.
// Rules are derived from a personal watch-history analysis: feed surfaces were
// 91% "doomscroll_feed" and 0.08 average depth; long-form learning and AI/build
// content scored 1.0+ depth. So: block the feeds, allow the libraries.

export const DEFAULT_SETTINGS = {
  enabled: true,

  // Local-time windows where blocking is enforced, "HH:MM-HH:MM".
  // 12:00-14:00 is the densest scroll block in the history (34% of visits).
  // 15:30-18:00 is the end-of-workday spike.
  focusWindows: ["12:00-14:00", "15:30-18:00"],

  // Minutes of allowed scroll per day. History showed 19-56 opens in a single
  // hour on peak days; 15 minutes is roughly a quarter of the worst hour.
  dailyBudgetMinutes: 15,

  // Always blocked, even outside focus windows (feed surfaces only).
  alwaysBlockFeeds: true,

  // Let the user bypass with a 60-second typed reason.
  allowOverride: true,
  overrideCooldownMinutes: 30,

  // Hard mode: no override button at all, and the worker rejects override
  // requests even if one reaches it. Use when the friction screen's escape
  // hatch is itself the loophole.
  hardMode: false,

  // Hard block list checked before anything else.
  blockHosts: [],
  allowHosts: []
};

// Feed / scroll surfaces. `path` is tested against location.pathname + search.
export const SURFACE_RULES = [
  {
    id: "ig-reels",
    host: /(^|\.)instagram\.com$/,
    path: /^\/(reels|reel|explore|p\/[^/]+\/comments)\b/,
    label: "Instagram Reels / Explore"
  },
  {
    id: "ig-home",
    host: /(^|\.)instagram\.com$/,
    path: /^\/$/,
    label: "Instagram home feed"
  },
  {
    id: "yt-shorts",
    host: /(^|\.)(m\.)?youtube\.com$/,
    path: /^\/shorts\//,
    label: "YouTube Shorts"
  },
  {
    id: "yt-home",
    host: /(^|\.)(m\.)?youtube\.com$/,
    path: /^\/?(\?.*)?$/,
    label: "YouTube home feed"
  },
  {
    id: "yt-feed",
    host: /(^|\.)(m\.)?youtube\.com$/,
    path: /^\/(feed\/trending|feed\/explore|feed\/subscriptions|results)\b/,
    label: "YouTube browse/feed"
  },
  {
    id: "fb-feed",
    host: /(^|\.)facebook\.com$/,
    path: /^\/($|reel|watch|videos)/,
    label: "Facebook feed/video"
  },
  {
    id: "x-home",
    host: /(^|\.)(x|twitter)\.com$/,
    path: /^\/(home|explore|i\/trending)\b/,
    label: "X / Twitter feed"
  },
  {
    id: "reddit-home",
    host: /(^|\.)reddit\.com$/,
    path: /^\/($|r\/popular|r\/all)/,
    label: "Reddit feed"
  }
];

// Deliberately never blocked: long-form video and search, because the history
// shows that's where the deep, useful consumption happens.
export const ALWAYS_ALLOWED = [
  { host: /(^|\.)(m\.)?youtube\.com$/, path: /^\/watch\b/ }
];

export function parseWindow(str) {
  const [start, end] = str.split("-").map((s) => s.trim());
  const toMin = (t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  return { start: toMin(start), end: toMin(end) };
}

export function minutesNow(d = new Date()) {
  return d.getHours() * 60 + d.getMinutes();
}

export function inFocusWindow(settings, d = new Date()) {
  const now = minutesNow(d);
  return (settings.focusWindows || []).some((w) => {
    const { start, end } = parseWindow(w);
    return start <= end ? now >= start && now < end : now >= start || now < end;
  });
}

export function matchSurface(urlStr) {
  let u;
  try {
    u = new URL(urlStr);
  } catch {
    return null;
  }
  const target = u.pathname + u.search;
  for (const rule of ALWAYS_ALLOWED) {
    if (rule.host.test(u.hostname) && rule.path.test(u.pathname)) return null;
  }
  for (const rule of SURFACE_RULES) {
    if (rule.host.test(u.hostname) && rule.path.test(target)) return rule;
  }
  return null;
}

export function decide(settings, urlStr, state, d = new Date()) {
  if (!settings.enabled) return { block: false, reason: "disabled" };

  let host = "";
  try {
    host = new URL(urlStr).hostname;
  } catch {
    return { block: false, reason: "bad-url" };
  }
  if ((settings.allowHosts || []).some((h) => host.endsWith(h))) return { block: false, reason: "allowlist" };
  if ((settings.blockHosts || []).some((h) => host.endsWith(h))) return { block: true, reason: "blocklist", label: host };

  const surface = matchSurface(urlStr);
  if (!surface) return { block: false, reason: "not-a-feed" };

  const focus = inFocusWindow(settings, d);
  const today = d.toISOString().slice(0, 10);
  const used = state.day === today ? state.minutesUsed : 0;
  const overBudget = used >= (settings.dailyBudgetMinutes || 0);

  if (settings.hardMode) {
    // Hard mode = no bypass at all. It does NOT change when a feed is blocked;
    // it only removes the override, so any stored override window is ignored.
  } else if (state.overrideUntil && d.getTime() < state.overrideUntil) {
    return { block: false, reason: "override" };
  }
  if (settings.alwaysBlockFeeds && !focus) {
    return { block: true, reason: "feed-always", label: surface.label, surface: surface.id };
  }
  if (focus) return { block: true, reason: "focus-window", label: surface.label, surface: surface.id };
  if (overBudget) return { block: true, reason: "budget", label: surface.label, surface: surface.id };

  return { block: false, reason: "within-budget", label: surface.label, remaining: settings.dailyBudgetMinutes - used };
}

// Whether the friction screen may offer an override button at all.
export function overrideAllowed(settings) {
  return !!settings.allowOverride && !settings.hardMode;
}

// Layer order, lowest to highest: defaults < user popup settings < enterprise policy.
// A setting named in managed.lockedSettings is enforced and cannot be changed in
// the popup. Returns the effective settings plus the list of locked keys.
export function mergeManaged(userSettings, managed) {
  const m = managed || {};
  const locked = new Set(Array.isArray(m.lockedSettings) ? m.lockedSettings : []);
  const effective = { ...DEFAULT_SETTINGS, ...(userSettings || {}) };

  for (const key of Object.keys(m)) {
    if (key === "lockedSettings") continue;
    if (!(key in DEFAULT_SETTINGS)) continue;
    // Locked settings are enforced; unlocked managed values act as defaults
    // only when the user has not chosen a value themselves.
    if (locked.has(key)) effective[key] = m[key];
    else if (userSettings == null || !(key in userSettings)) effective[key] = m[key];
  }

  // Hard mode is a hard constraint: once policy locks it on, nothing re-enables
  // the override, regardless of what the user stored.
  if (effective.hardMode === true) effective.allowOverride = false;

  return { ...effective, _locked: [...locked] };
}
